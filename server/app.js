import http from "node:http";
import fs from "node:fs";
import { createReadStream } from "node:fs";
import path from "node:path";
import { Database } from "./db.js";
import { QuestionGenerator } from "./generation.js";
import { GradingService } from "./grading.js";
import { OllamaError, OllamaService } from "./ollama.js";
import { settings as defaultSettings } from "./config.js";
import {
  HttpError,
  pathId,
  validateAttemptCreate,
  validateGenerateRequest,
  validateScoreOverride,
  validateTestCreate,
  ValidationError,
} from "./validation.js";

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
};

function commonHeaders() {
  return {
    "x-content-type-options": "nosniff",
    "referrer-policy": "no-referrer",
    "content-security-policy":
      "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; font-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'",
  };
}

function sendJson(response, status, payload) {
  const body = status === 204 ? "" : JSON.stringify(payload);
  response.writeHead(status, {
    ...commonHeaders(),
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "content-length": Buffer.byteLength(body),
  });
  response.end(body);
}

function assertSameOrigin(request) {
  const fetchSite = String(
    request.headers["sec-fetch-site"] || ""
  ).toLowerCase();
  if (fetchSite === "cross-site")
    throw new HttpError(403, "Origem não permitida.");
  const origin = request.headers.origin;
  if (!origin) return;
  let parsed;
  try {
    parsed = new URL(origin);
  } catch {
    throw new HttpError(403, "Origem inválida.");
  }
  const host = String(request.headers.host || "").toLowerCase();
  if (!host || parsed.host.toLowerCase() !== host)
    throw new HttpError(403, "Origem não permitida.");
}

async function readJson(request) {
  const contentType = String(request.headers["content-type"] || "")
    .split(";")[0]
    .trim()
    .toLowerCase();
  if (contentType !== "application/json") {
    throw new HttpError(415, "Content-Type deve ser application/json.");
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > 2_000_000)
      throw new HttpError(413, "Conteúdo excede o limite de 2 MB.");
    chunks.push(chunk);
  }
  if (!chunks.length) throw new ValidationError("Envie um objeto JSON.");
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new ValidationError("JSON inválido.");
  }
}

async function serveStatic(response, staticDir, pathname, method) {
  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    throw new HttpError(400, "URL inválida.");
  }
  const relative = decoded === "/" ? "index.html" : decoded.replace(/^\/+/, "");
  const filename = path.resolve(staticDir, relative);
  const root = path.resolve(staticDir);
  if (filename !== root && !filename.startsWith(`${root}${path.sep}`))
    throw new HttpError(403, "Acesso negado.");
  let stat;
  try {
    stat = await fs.promises.stat(filename);
  } catch {
    throw new HttpError(404, "Arquivo não encontrado.");
  }
  if (!stat.isFile()) throw new HttpError(404, "Arquivo não encontrado.");
  const ext = path.extname(filename).toLowerCase();
  response.writeHead(200, {
    ...commonHeaders(),
    "content-type": MIME_TYPES[ext] || "application/octet-stream",
    "content-length": stat.size,
    "cache-control": ext === ".html" ? "no-store" : "public, max-age=300",
  });
  if (method === "HEAD") {
    response.end();
    return;
  }
  const stream = createReadStream(filename);
  stream.on("error", (error) => {
    console.error("Static stream error:", error);
    if (!response.headersSent)
      sendJson(response, 500, { detail: "Erro interno inesperado." });
    else response.destroy();
  });
  stream.pipe(response);
}

export function createApplication(options = {}) {
  const settings = options.settings || defaultSettings;
  const database = options.database || new Database(settings.databasePath);
  const ollama = options.ollama || new OllamaService(settings);
  const generator =
    options.generator || new QuestionGenerator(ollama, settings);
  const grader = options.grader || new GradingService(ollama, settings);

  const server = http.createServer(async (request, response) => {
    let pathname = "/";
    const method = request.method || "GET";
    try {
      const url = new URL(request.url, "http://localhost");
      pathname = url.pathname;
      if (["POST", "PATCH", "DELETE", "PUT"].includes(method))
        assertSameOrigin(request);

      if (pathname === "/api/health" && method === "GET") {
        let models = [];
        let available = true;
        try {
          models = await ollama.listModels();
        } catch {
          available = false;
        }
        const llmInstalled =
          available &&
          OllamaService.modelIsInstalled(settings.llmModel, models);
        const embeddingInstalled =
          available &&
          OllamaService.modelIsInstalled(settings.embeddingModel, models);
        return sendJson(response, 200, {
          status:
            available && llmInstalled && embeddingInstalled ? "ok" : "degraded",
          ollama: {
            available,
            models,
            llm_model: settings.llmModel,
            embedding_model: settings.embeddingModel,
            llm_installed: llmInstalled,
            embedding_installed: embeddingInstalled,
          },
        });
      }

      if (pathname === "/api/generate" && method === "POST") {
        const payload = validateGenerateRequest(await readJson(request));
        return sendJson(response, 200, await generator.generate(payload));
      }

      if (pathname === "/api/tests" && method === "POST") {
        const payload = validateTestCreate(await readJson(request));
        return sendJson(response, 201, database.createTest(payload));
      }
      if (pathname === "/api/tests" && method === "GET")
        return sendJson(response, 200, database.listTests());

      const testMatch = pathname.match(/^\/api\/tests\/(\d+)$/);
      if (testMatch) {
        const id = pathId(testMatch[1], "Teste");
        if (method === "GET") {
          const test = database.getTest(id);
          if (!test) throw new HttpError(404, "Teste não encontrado.");
          return sendJson(response, 200, test);
        }
        if (method === "DELETE") {
          if (!database.deleteTest(id))
            throw new HttpError(404, "Teste não encontrado.");
          return sendJson(response, 204, null);
        }
      }

      if (pathname === "/api/attempts" && method === "POST") {
        const payload = validateAttemptCreate(await readJson(request));
        const test = database.getTest(payload.test_id);
        if (!test) throw new HttpError(404, "Teste não encontrado.");
        const answers = new Map(
          payload.answers.map((answer) => [answer.question_id, answer.answer])
        );
        const unknown = [...answers.keys()].filter(
          (id) => !test.questions.some((question) => question.id === id)
        );
        if (unknown.length)
          throw new ValidationError(
            "A tentativa contém questões que não pertencem ao teste."
          );
        const records = [];
        for (const question of test.questions) {
          const answer = answers.get(question.id) || "";
          const result = await grader.grade(question, answer);
          records.push({ question_id: question.id, answer, ...result });
        }
        return sendJson(
          response,
          201,
          database.createAttempt({
            testId: payload.test_id,
            durationSeconds: payload.duration_seconds,
            responses: records,
          })
        );
      }
      if (pathname === "/api/attempts" && method === "GET")
        return sendJson(response, 200, database.listAttempts());

      const attemptMatch = pathname.match(/^\/api\/attempts\/(\d+)$/);
      if (attemptMatch && method === "GET") {
        const attempt = database.getAttempt(
          pathId(attemptMatch[1], "Tentativa")
        );
        if (!attempt) throw new HttpError(404, "Resultado não encontrado.");
        return sendJson(response, 200, attempt);
      }

      const responseMatch = pathname.match(/^\/api\/responses\/(\d+)$/);
      if (responseMatch && method === "PATCH") {
        const { score } = validateScoreOverride(await readJson(request));
        const attemptId = database.overrideResponse(
          pathId(responseMatch[1], "Resposta"),
          score
        );
        if (attemptId === null)
          throw new HttpError(404, "Resposta não encontrada.");
        return sendJson(response, 200, database.getAttempt(attemptId));
      }

      if (pathname.startsWith("/api/"))
        throw new HttpError(404, "Rota de API não encontrada.");
      if (!["GET", "HEAD"].includes(method))
        throw new HttpError(405, "Método não permitido.");
      return await serveStatic(response, settings.staticDir, pathname, method);
    } catch (error) {
      if (error instanceof ValidationError)
        return sendJson(response, 422, { detail: error.message });
      if (error instanceof OllamaError) {
        return sendJson(response, 503, {
          detail: `${error.message} Verifique o Ollama e execute: ollama pull ${settings.llmModel} ; ollama pull ${settings.embeddingModel}`,
        });
      }
      if (error instanceof HttpError) {
        if (
          error.status === 404 &&
          !pathname.startsWith("/api/") &&
          (method === "GET" || method === "HEAD")
        ) {
          try {
            const body = await fs.promises.readFile(
              path.join(settings.staticDir, "404.html")
            );
            response.writeHead(404, {
              ...commonHeaders(),
              "content-type": "text/html; charset=utf-8",
              "cache-control": "no-store",
              "content-length": body.length,
            });
            if (method === "HEAD") response.end();
            else response.end(body);
            return;
          } catch {
            /* Missing page falls through to JSON. */
          }
        }
        return sendJson(response, error.status, { detail: error.message });
      }
      console.error("Unexpected request error:", error);
      return sendJson(response, 500, { detail: "Erro interno inesperado." });
    }
  });

  return { server, database, ollama, generator, grader };
}

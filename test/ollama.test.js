import test from "node:test";
import assert from "node:assert/strict";
import {
  OllamaError,
  OllamaService,
  parseJsonObject,
  readPullStream,
} from "../server/ollama.js";
import { gradingSettings } from "./helpers.js";

function serviceWithRequest(handler) {
  const service = new OllamaService(
    gradingSettings({
      ollamaUrl: "http://ollama.invalid",
      requestTimeoutMs: 1234,
    })
  );
  service.request = handler;
  return service;
}

test("JSON parser accepts strict objects, code fences and surrounding prose", () => {
  assert.deepEqual(parseJsonObject('{"answer": 42}'), { answer: 42 });
  assert.deepEqual(parseJsonObject('```json\n{"ok": true}\n```'), { ok: true });
  assert.deepEqual(parseJsonObject('```\n {"items": [1, 2]} \n```'), {
    items: [1, 2],
  });
  assert.deepEqual(
    parseJsonObject(
      'Aqui está o resultado:\n{"question": "Q"}\nFim da resposta.'
    ),
    { question: "Q" }
  );
});

test("JSON parser rejects arrays, primitives, malformed JSON and missing objects", () => {
  for (const content of [
    "",
    "[]",
    "null",
    "42",
    "texto sem JSON",
    "{inválido}",
  ]) {
    assert.throws(() => parseJsonObject(content), OllamaError);
  }
});

test("model installation checks accept exact names and implicit latest only", () => {
  assert.equal(
    OllamaService.modelIsInstalled("qwen2.5:7b", ["qwen2.5:7b"]),
    true
  );
  assert.equal(
    OllamaService.modelIsInstalled("bge-m3", ["bge-m3:latest"]),
    true
  );
  assert.equal(
    OllamaService.modelIsInstalled("bge-m3", ["bge-m3:other"]),
    false
  );
  assert.equal(
    OllamaService.modelIsInstalled("bge-m3:custom", ["bge-m3:custom:latest"]),
    false
  );
});

test("listModels extracts names and wraps service failures", async () => {
  const calls = [];
  const service = serviceWithRequest(async (path, options) => {
    calls.push({ path, options });
    return {
      models: [
        { name: "qwen2.5:7b" },
        { name: "" },
        {},
        { name: "bge-m3:latest" },
      ],
    };
  });
  assert.deepEqual(await service.listModels(), ["qwen2.5:7b", "bge-m3:latest"]);
  assert.equal(calls[0].path, "/api/tags");
  assert.equal(calls[0].options.timeout, 8000);

  const unavailable = serviceWithRequest(async () => {
    throw new OllamaError("offline");
  });
  await assert.rejects(
    unavailable.listModels(),
    /Ollama não está acessível.*offline/
  );
});

test("chatJson sends the configured request and parses fenced model output", async () => {
  const calls = [];
  const service = new OllamaService(
    gradingSettings({
      ollamaUrl: "http://ollama.invalid",
      requestTimeoutMs: 1234,
      ollamaNumCtx: 8192,
    })
  );
  service.request = async (path, options) => {
    calls.push({ path, options });
    return { message: { content: '```json\n{"valid": true}\n```' } };
  };
  const result = await service.chatJson({
    system: "system prompt",
    user: "user prompt",
    temperature: 0,
    maxTokens: 400,
  });
  assert.deepEqual(result, { valid: true });
  assert.equal(calls[0].path, "/api/chat");
  assert.equal(calls[0].options.method, "POST");
  assert.equal(calls[0].options.body.model, "fake-llm");
  assert.equal(calls[0].options.body.stream, false);
  assert.equal(calls[0].options.body.format, "json");
  assert.equal(calls[0].options.body.think, false);
  assert.deepEqual(calls[0].options.body.messages, [
    { role: "system", content: "system prompt" },
    { role: "user", content: "user prompt" },
  ]);
  assert.deepEqual(calls[0].options.body.options, {
    temperature: 0,
    num_predict: 400,
    num_ctx: 8192,
  });
});

test("chatJson rejects an empty model response", async () => {
  const service = serviceWithRequest(async () => ({
    message: { content: "" },
  }));
  await assert.rejects(
    service.chatJson({ system: "s", user: "u" }),
    /modelo retornou uma resposta vazia/
  );
});

test("embed uses modern embeddings and validates the vector count", async () => {
  const calls = [];
  const service = serviceWithRequest(async (path, options) => {
    calls.push({ path, options });
    return {
      embeddings: [
        [1, 0],
        [0, 1],
      ],
    };
  });
  assert.deepEqual(await service.embed(["first", "second"]), [
    [1, 0],
    [0, 1],
  ]);
  assert.equal(calls[0].path, "/api/embed");
  assert.deepEqual(calls[0].options.body, {
    model: "fake-embed",
    input: ["first", "second"],
  });

  const incomplete = serviceWithRequest(async () => ({ embeddings: [[1, 0]] }));
  await assert.rejects(
    incomplete.embed(["first", "second"]),
    /resposta incompleta/
  );
});

test("embed falls back to the legacy endpoint only after a 404", async () => {
  const calls = [];
  const service = serviceWithRequest(async (path, options) => {
    calls.push({ path, options });
    if (path === "/api/embed") {
      const error = new OllamaError("endpoint ausente");
      error.status = 404;
      throw error;
    }
    return { embedding: [options.body.prompt.length, 1] };
  });
  assert.deepEqual(await service.embed(["a", "bb"]), [
    [1, 1],
    [2, 1],
  ]);
  assert.deepEqual(
    calls.map((call) => call.path),
    ["/api/embed", "/api/embeddings", "/api/embeddings"]
  );
  assert.equal(calls[1].options.body.prompt, "a");
  assert.equal(calls[2].options.body.prompt, "bb");
});

test("embed returns immediately for no texts and propagates non-404 failures", async () => {
  let calls = 0;
  const service = serviceWithRequest(async () => {
    calls += 1;
    const error = new OllamaError("falha interna");
    error.status = 500;
    throw error;
  });
  assert.deepEqual(await service.embed([]), []);
  assert.equal(calls, 0);
  await assert.rejects(service.embed(["text"]), /falha interna/);
  assert.equal(calls, 1);
});

function pullBody(chunks) {
  let index = 0;
  return {
    getReader() {
      return {
        async read() {
          if (index >= chunks.length) return { done: true };
          const value = new TextEncoder().encode(chunks[index]);
          index += 1;
          return { done: false, value };
        },
        releaseLock() {},
      };
    },
  };
}

test("pull reads split progress lines without a request timeout", async () => {
  const events = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, options) => {
    assert.equal(url, "http://ollama.invalid/api/pull");
    assert.equal(options.signal, undefined);
    assert.deepEqual(JSON.parse(options.body), {
      model: "qwen2.5:7b",
      stream: true,
    });
    return {
      ok: true,
      body: pullBody([
        '{"status":"pulling manifest"}\n{"status":"down',
        'loading","digest":"a","total":10,"completed":4}',
      ]),
    };
  };
  try {
    const service = new OllamaService(
      gradingSettings({ ollamaUrl: "http://ollama.invalid" })
    );
    await service.pull("qwen2.5:7b", (event) => events.push(event));
  } finally {
    globalThis.fetch = originalFetch;
  }
  assert.deepEqual(events, [
    { status: "pulling manifest" },
    { status: "downloading", digest: "a", total: 10, completed: 4 },
  ]);
});

test("pull stream rejects a broken progress line", async () => {
  await assert.rejects(
    readPullStream(pullBody(["{"]), () => {}),
    /progresso inválido/
  );
});

export class OllamaError extends Error {}

export async function readPullStream(body, onEvent) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  const emit = (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    let event;
    try {
      event = JSON.parse(trimmed);
    } catch {
      throw new OllamaError("Ollama enviou um progresso inválido.");
    }
    onEvent(event);
  };
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let newline = buffer.indexOf("\n");
      while (newline >= 0) {
        emit(buffer.slice(0, newline));
        buffer = buffer.slice(newline + 1);
        newline = buffer.indexOf("\n");
      }
    }
    buffer += decoder.decode();
    emit(buffer);
  } finally {
    reader.releaseLock?.();
  }
}

export function parseJsonObject(content) {
  let cleaned = String(content || "")
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();
  try {
    const parsed = JSON.parse(cleaned);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed))
      return parsed;
  } catch {
    // Fall through to extracting a surrounding JSON object.
  }
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start >= 0 && end > start) {
    try {
      const parsed = JSON.parse(cleaned.slice(start, end + 1));
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed))
        return parsed;
    } catch {
      // Report one consistent, actionable error below.
    }
  }
  throw new OllamaError("O modelo não retornou um objeto JSON válido.");
}

export class OllamaService {
  constructor(settings) {
    this.settings = settings;
  }

  async request(
    path,
    { method = "GET", body, timeout = this.settings.requestTimeoutMs } = {}
  ) {
    let response;
    try {
      response = await fetch(`${this.settings.ollamaUrl}${path}`, {
        method,
        headers: body ? { "content-type": "application/json" } : undefined,
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(timeout),
      });
    } catch (error) {
      throw new OllamaError(
        `Não foi possível conectar ao Ollama: ${error.message}`
      );
    }
    const text = await response.text();
    let payload = null;
    if (text) {
      try {
        payload = JSON.parse(text);
      } catch {
        payload = text;
      }
    }
    if (!response.ok) {
      const detail =
        typeof payload === "object" && payload?.error
          ? payload.error
          : String(payload).slice(0, 500);
      const error = new OllamaError(
        `Ollama recusou a solicitação (${response.status}): ${detail}`
      );
      error.status = response.status;
      throw error;
    }
    return payload;
  }

  async pull(model, onEvent) {
    let response;
    try {
      // No timeout: a model download can outlast the chat limit, and aborting it looks like a failure.
      response = await fetch(`${this.settings.ollamaUrl}/api/pull`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ model, stream: true }),
      });
    } catch (error) {
      throw new OllamaError(
        `Não foi possível conectar ao Ollama: ${error.message}`
      );
    }
    if (!response.ok) {
      const detail = (await response.text()).slice(0, 500);
      throw new OllamaError(
        `Ollama recusou a solicitação (${response.status}): ${detail}`
      );
    }
    if (!response.body)
      throw new OllamaError("Ollama não enviou o progresso do download.");
    await readPullStream(response.body, onEvent);
  }

  async listModels() {
    try {
      const payload = await this.request("/api/tags", { timeout: 8_000 });
      return (payload?.models || []).map((model) => model.name).filter(Boolean);
    } catch (error) {
      throw new OllamaError(
        `Ollama não está acessível. Inicie-o com 'ollama serve'. ${error.message}`
      );
    }
  }

  static modelIsInstalled(model, installed) {
    return (
      installed.includes(model) ||
      (!model.includes(":") && installed.includes(`${model}:latest`))
    );
  }

  async chatJson({
    system,
    user,
    temperature = 0.1,
    maxTokens = 6_000,
    model = this.settings.llmModel,
  }) {
    const options = { temperature, num_predict: maxTokens };
    if (this.settings.ollamaNumCtx)
      options.num_ctx = this.settings.ollamaNumCtx;
    const payload = await this.request("/api/chat", {
      method: "POST",
      body: {
        model,
        stream: false,
        format: "json",
        think: false,
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
        options,
      },
    });
    const content = payload?.message?.content;
    if (!content)
      throw new OllamaError("O modelo retornou uma resposta vazia.");
    return parseJsonObject(content);
  }

  async embed(texts) {
    if (!texts.length) return [];
    try {
      const payload = await this.request("/api/embed", {
        method: "POST",
        body: { model: this.settings.embeddingModel, input: texts },
      });
      if (
        !Array.isArray(payload?.embeddings) ||
        payload.embeddings.length !== texts.length
      ) {
        throw new OllamaError(
          "O modelo de embeddings retornou uma resposta incompleta."
        );
      }
      return payload.embeddings;
    } catch (error) {
      if (error.status !== 404) throw error;
    }
    const vectors = [];
    for (const text of texts) {
      const payload = await this.request("/api/embeddings", {
        method: "POST",
        body: { model: this.settings.embeddingModel, prompt: text },
      });
      if (!Array.isArray(payload?.embedding))
        throw new OllamaError("Embedding legado inválido.");
      vectors.push(payload.embedding);
    }
    return vectors;
  }
}

import { OllamaError, parseJsonObject } from "./ollama.js";

export const AI_PROVIDERS = [
  "ollama",
  "openai",
  "anthropic",
  "gemini",
  "deepseek",
  "grok",
];

export const DEFAULT_MODELS = {
  ollama: "qwen2.5:7b",
  openai: "gpt-4.1-mini",
  anthropic: "claude-sonnet-4-20250514",
  gemini: "gemini-2.5-flash",
  deepseek: "deepseek-chat",
  grok: "grok-3-mini",
};

const PROVIDER_LABELS = {
  ollama: "Ollama (local)",
  openai: "OpenAI",
  anthropic: "Anthropic",
  gemini: "Google Gemini",
  deepseek: "DeepSeek",
  grok: "xAI (Grok)",
};

export function maskApiKey(value) {
  const key = String(value || "").trim();
  if (!key) return "";
  if (key.length < 6) return "••••";
  return `••••${key.slice(-4)}`;
}

function remoteError(provider, message, status = null) {
  const error = new OllamaError(message);
  error.provider = provider;
  error.remote = true;
  if (status !== null) error.status = status;
  return error;
}

function extractApiErrorDetail(payload, fallback) {
  if (payload && typeof payload === "object") {
    const nested = payload.error?.message || payload.message || payload.error;
    if (typeof nested === "string" && nested.trim())
      return nested.trim().slice(0, 300);
  }
  return String(fallback || "").slice(0, 300);
}

function formatRemoteHttpError(provider, status, payload, rawText) {
  const label = PROVIDER_LABELS[provider] || provider;
  const detail = extractApiErrorDetail(payload, rawText);
  if (status === 401 || status === 403) {
    return remoteError(
      provider,
      `${label}: chave de API inválida ou sem permissão (${status}). ${detail}`.trim(),
      status
    );
  }
  if (status === 429) {
    return remoteError(
      provider,
      `${label}: limite de requisições ou cota excedido (429). ${detail}`.trim(),
      status
    );
  }
  return remoteError(
    provider,
    `${label} recusou a solicitação (${status})${detail ? `: ${detail}` : "."}`,
    status
  );
}

export class AiRouter {
  constructor({
    ollama,
    settings,
    database = null,
    fetchImpl = globalThis.fetch,
  }) {
    this.ollama = ollama;
    this.settings = settings;
    this.database = database;
    this.fetchImpl = fetchImpl;
  }

  savedMap() {
    return this.database?.getAppSettings?.() || {};
  }

  defaultModelFor(provider) {
    if (
      provider === (this.settings.llmProvider || "ollama") &&
      this.settings.llmModel
    ) {
      return this.settings.llmModel;
    }
    return DEFAULT_MODELS[provider] || DEFAULT_MODELS.ollama;
  }

  modelFor(provider, saved = this.savedMap()) {
    const key = `ai_model_${provider}`;
    const stored = String(saved[key] || "").trim();
    return stored || this.defaultModelFor(provider);
  }

  keyInfo(provider, saved = this.savedMap()) {
    if (provider === "ollama") {
      return { value: "", source: "local", hasKey: true, hint: "" };
    }
    const stored = String(saved[`api_key_${provider}`] || "").trim();
    if (stored) {
      return {
        value: stored,
        source: "saved",
        hasKey: true,
        hint: maskApiKey(stored),
      };
    }
    const fromEnv = String(this.settings.llmApiKeys?.[provider] || "").trim();
    if (fromEnv) {
      return {
        value: fromEnv,
        source: "env",
        hasKey: true,
        hint: maskApiKey(fromEnv),
      };
    }
    return { value: "", source: "none", hasKey: false, hint: "" };
  }

  getConfig() {
    const saved = this.savedMap();
    const rawProvider = String(
      saved.ai_provider || this.settings.llmProvider || "ollama"
    )
      .trim()
      .toLowerCase();
    const provider = AI_PROVIDERS.includes(rawProvider)
      ? rawProvider
      : "ollama";
    const model = this.modelFor(provider, saved);
    const key = this.keyInfo(provider, saved);
    return {
      provider,
      model,
      remote: provider !== "ollama",
      apiKey: key.value,
      keySource: key.source,
      hasKey: key.hasKey,
      keyHint: key.hint,
    };
  }

  getPublicSettings() {
    const saved = this.savedMap();
    const active = this.getConfig();
    return {
      provider: active.provider,
      model: active.model,
      remote: active.remote,
      has_key: active.hasKey,
      key_source: active.keySource,
      key_hint: active.keyHint,
      providers: AI_PROVIDERS.map((id) => {
        const key = this.keyInfo(id, saved);
        return {
          id,
          label: PROVIDER_LABELS[id],
          default_model: this.defaultModelFor(id),
          model: this.modelFor(id, saved),
          requires_key: id !== "ollama",
          has_key: key.hasKey,
          key_source: key.source,
          key_hint: key.hint,
        };
      }),
    };
  }

  updateSettings({ provider, model, api_key, clear_api_key }) {
    if (!this.database?.setAppSetting) {
      throw new Error("Persistência de configurações indisponível.");
    }
    this.database.setAppSetting("ai_provider", provider);
    const cleanModel = String(model || "").trim();
    if (cleanModel) {
      this.database.setAppSetting(`ai_model_${provider}`, cleanModel);
    } else {
      this.database.deleteAppSetting(`ai_model_${provider}`);
    }
    if (provider !== "ollama") {
      if (clear_api_key) {
        this.database.deleteAppSetting(`api_key_${provider}`);
      } else if (typeof api_key === "string" && api_key.trim()) {
        this.database.setAppSetting(`api_key_${provider}`, api_key.trim());
      }
    }
    return this.getPublicSettings();
  }

  activeEngine() {
    const { provider, model } = this.getConfig();
    return `${provider}:${model}`;
  }

  isRemote() {
    return this.getConfig().remote;
  }

  listModels() {
    return this.ollama.listModels();
  }

  pull(model, onEvent) {
    return this.ollama.pull(model, onEvent);
  }

  embed(texts) {
    return this.ollama.embed(texts);
  }

  async postJson(provider, url, headers, body) {
    let response;
    try {
      response = await this.fetchImpl(url, {
        method: "POST",
        headers: { "content-type": "application/json", ...headers },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(this.settings.requestTimeoutMs),
      });
    } catch (error) {
      const label = PROVIDER_LABELS[provider] || provider;
      throw remoteError(
        provider,
        `Não foi possível conectar à API da ${label}: ${error.message}`
      );
    }
    const text = await response.text();
    let payload = null;
    if (text) {
      try {
        payload = JSON.parse(text);
      } catch {
        payload = null;
      }
    }
    if (!response.ok) {
      throw formatRemoteHttpError(provider, response.status, payload, text);
    }
    if (!payload || typeof payload !== "object") {
      const label = PROVIDER_LABELS[provider] || provider;
      throw remoteError(provider, `${label} retornou uma resposta inválida.`);
    }
    return payload;
  }

  async chatJson({ system, user, temperature = 0.1, maxTokens = 6_000 }) {
    const config = this.getConfig();
    if (config.provider === "ollama") {
      return this.ollama.chatJson({
        system,
        user,
        temperature,
        maxTokens,
        model: config.model,
      });
    }
    if (!config.apiKey) {
      const label = PROVIDER_LABELS[config.provider] || config.provider;
      throw remoteError(
        config.provider,
        `Configure uma chave de API para ${label} no painel de IA ou via variável de ambiente.`
      );
    }
    if (config.provider === "openai") {
      return this.callChatCompletions(
        "openai",
        "https://api.openai.com/v1/chat/completions",
        config,
        { system, user, temperature, maxTokens },
        "max_completion_tokens"
      );
    }
    if (config.provider === "deepseek") {
      return this.callChatCompletions(
        "deepseek",
        "https://api.deepseek.com/v1/chat/completions",
        config,
        { system, user, temperature, maxTokens }
      );
    }
    if (config.provider === "grok") {
      return this.callChatCompletions(
        "grok",
        "https://api.x.ai/v1/chat/completions",
        config,
        { system, user, temperature, maxTokens }
      );
    }
    if (config.provider === "anthropic") {
      return this.callAnthropic(config, {
        system,
        user,
        temperature,
        maxTokens,
      });
    }
    return this.callGemini(config, { system, user, temperature, maxTokens });
  }

  async callChatCompletions(
    provider,
    url,
    config,
    { system, user, temperature, maxTokens },
    tokenField = "max_tokens"
  ) {
    const label = PROVIDER_LABELS[provider] || provider;
    const body = {
      model: config.model,
      temperature,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
    };
    body[tokenField] = maxTokens;
    const payload = await this.postJson(
      provider,
      url,
      { authorization: `Bearer ${config.apiKey}` },
      body
    );
    const content = payload?.choices?.[0]?.message?.content;
    if (!content) {
      throw remoteError(provider, `${label} retornou uma resposta vazia.`);
    }
    try {
      return parseJsonObject(content);
    } catch (error) {
      throw remoteError(provider, error.message);
    }
  }

  async callAnthropic(config, { system, user, temperature, maxTokens }) {
    const payload = await this.postJson(
      "anthropic",
      "https://api.anthropic.com/v1/messages",
      {
        "x-api-key": config.apiKey,
        "anthropic-version": "2023-06-01",
      },
      {
        model: config.model,
        max_tokens: maxTokens,
        temperature,
        system,
        messages: [{ role: "user", content: user }],
      }
    );
    const content = Array.isArray(payload?.content)
      ? payload.content
          .filter(
            (block) => block?.type === "text" && typeof block.text === "string"
          )
          .map((block) => block.text)
          .join("\n")
      : "";
    if (!content.trim()) {
      throw remoteError("anthropic", "Anthropic retornou uma resposta vazia.");
    }
    try {
      return parseJsonObject(content);
    } catch (error) {
      throw remoteError("anthropic", error.message);
    }
  }

  async callGemini(config, { system, user, temperature, maxTokens }) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(config.model)}:generateContent`;
    const payload = await this.postJson(
      "gemini",
      url,
      { "x-goog-api-key": config.apiKey },
      {
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: "user", parts: [{ text: user }] }],
        generationConfig: {
          temperature,
          maxOutputTokens: maxTokens,
          responseMimeType: "application/json",
        },
      }
    );
    const parts = payload?.candidates?.[0]?.content?.parts;
    const content = Array.isArray(parts)
      ? parts
          .filter((part) => typeof part?.text === "string")
          .map((part) => part.text)
          .join("\n")
      : "";
    if (!content.trim()) {
      throw remoteError("gemini", "Google Gemini retornou uma resposta vazia.");
    }
    try {
      return parseJsonObject(content);
    } catch (error) {
      throw remoteError("gemini", error.message);
    }
  }
}

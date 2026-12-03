import test from "node:test";
import assert from "node:assert/strict";
import { Database } from "../server/db.js";
import { GradingService } from "../server/grading.js";
import { OllamaError } from "../server/ollama.js";
import { AiRouter, maskApiKey } from "../server/providers.js";
import { FakeOllama, gradingSettings, makeQuestion } from "./helpers.js";

function jsonResponse(body, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    async text() {
      return typeof body === "string" ? body : JSON.stringify(body);
    },
  };
}

test("maskApiKey hides secrets and keeps only the tail for non-short keys", () => {
  assert.equal(maskApiKey(""), "");
  assert.equal(maskApiKey("12345"), "••••");
  assert.equal(maskApiKey("sk-test-secret-9876"), "••••9876");
});

test("AiRouter formats requests and parses JSON for OpenAI, Anthropic and Gemini", async () => {
  const database = new Database(":memory:");
  const calls = [];
  const responses = [
    jsonResponse({
      choices: [{ message: { content: '{"provider":"openai"}' } }],
    }),
    jsonResponse({
      content: [
        { type: "text", text: '```json\n{"provider":"anthropic"}\n```' },
      ],
    }),
    jsonResponse({
      candidates: [{ content: { parts: [{ text: '{"provider":"gemini"}' }] } }],
    }),
  ];
  const router = new AiRouter({
    ollama: new FakeOllama(),
    settings: gradingSettings({ requestTimeoutMs: 5_000 }),
    database,
    fetchImpl: async (url, options) => {
      calls.push({ url, options, body: JSON.parse(options.body) });
      return responses.shift();
    },
  });

  router.updateSettings({
    provider: "openai",
    model: "gpt-4.1-mini",
    api_key: "sk-openai-1234",
  });
  const openaiResult = await router.chatJson({
    system: "sys",
    user: "usr",
    temperature: 0.15,
    maxTokens: 900,
  });
  assert.deepEqual(openaiResult, { provider: "openai" });
  assert.equal(calls[0].url, "https://api.openai.com/v1/chat/completions");
  assert.equal(calls[0].options.headers.authorization, "Bearer sk-openai-1234");
  assert.deepEqual(calls[0].body.response_format, { type: "json_object" });
  assert.equal(calls[0].body.model, "gpt-4.1-mini");

  router.updateSettings({
    provider: "anthropic",
    model: "claude-sonnet-4-20250514",
    api_key: "sk-ant-5678",
  });
  const anthropicResult = await router.chatJson({
    system: "sys",
    user: "usr",
    temperature: 0,
    maxTokens: 1200,
  });
  assert.deepEqual(anthropicResult, { provider: "anthropic" });
  assert.equal(calls[1].url, "https://api.anthropic.com/v1/messages");
  assert.equal(calls[1].options.headers["x-api-key"], "sk-ant-5678");
  assert.equal(calls[1].options.headers["anthropic-version"], "2023-06-01");
  assert.equal(calls[1].body.system, "sys");

  router.updateSettings({
    provider: "gemini",
    model: "gemini-2.5-flash",
    api_key: "AIza-gemini-9999",
  });
  const geminiResult = await router.chatJson({
    system: "sys",
    user: "usr",
    temperature: 0.1,
    maxTokens: 800,
  });
  assert.deepEqual(geminiResult, { provider: "gemini" });
  assert.equal(
    calls[2].url,
    "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent"
  );
  assert.ok(!calls[2].url.includes("AIza-gemini-9999"));
  assert.equal(calls[2].options.headers["x-goog-api-key"], "AIza-gemini-9999");
  assert.equal(
    calls[2].body.generationConfig.responseMimeType,
    "application/json"
  );
  database.close();
});

test("AiRouter calls DeepSeek and Grok with OpenAI-compatible chat completions", async () => {
  const database = new Database(":memory:");
  const calls = [];
  const responses = [
    jsonResponse({
      choices: [{ message: { content: '{"provider":"deepseek"}' } }],
    }),
    jsonResponse({
      choices: [{ message: { content: '{"provider":"grok"}' } }],
    }),
  ];
  const router = new AiRouter({
    ollama: new FakeOllama(),
    settings: gradingSettings({ requestTimeoutMs: 5_000 }),
    database,
    fetchImpl: async (url, options) => {
      calls.push({ url, options, body: JSON.parse(options.body) });
      return responses.shift();
    },
  });

  router.updateSettings({
    provider: "deepseek",
    model: "deepseek-chat",
    api_key: "sk-deepseek-5555",
  });
  const deepseekResult = await router.chatJson({
    system: "sys",
    user: "usr",
    temperature: 0.2,
    maxTokens: 500,
  });
  assert.deepEqual(deepseekResult, { provider: "deepseek" });
  assert.equal(calls[0].url, "https://api.deepseek.com/v1/chat/completions");
  assert.equal(
    calls[0].options.headers.authorization,
    "Bearer sk-deepseek-5555"
  );
  assert.equal(calls[0].body.max_tokens, 500);

  router.updateSettings({
    provider: "grok",
    model: "grok-3-mini",
    api_key: "xai-grok-7777",
  });
  const grokResult = await router.chatJson({
    system: "sys",
    user: "usr",
    temperature: 0,
    maxTokens: 600,
  });
  assert.deepEqual(grokResult, { provider: "grok" });
  assert.equal(calls[1].url, "https://api.x.ai/v1/chat/completions");
  assert.equal(calls[1].options.headers.authorization, "Bearer xai-grok-7777");
  database.close();
});

test("AiRouter surfaces actionable auth and rate-limit errors for remote APIs", async () => {
  const database = new Database(":memory:");
  const queue = [
    jsonResponse({ error: { message: "Incorrect API key" } }, 401),
    jsonResponse({ error: { message: "Quota exceeded" } }, 429),
  ];
  const router = new AiRouter({
    ollama: new FakeOllama(),
    settings: gradingSettings({ requestTimeoutMs: 5_000 }),
    database,
    fetchImpl: async () => queue.shift(),
  });
  router.updateSettings({
    provider: "openai",
    model: "gpt-4.1-mini",
    api_key: "sk-bad-key",
  });
  await assert.rejects(
    router.chatJson({ system: "s", user: "u" }),
    (error) =>
      error instanceof OllamaError &&
      error.remote === true &&
      /chave de API inválida/i.test(error.message)
  );
  await assert.rejects(
    router.chatJson({ system: "s", user: "u" }),
    (error) =>
      error instanceof OllamaError &&
      error.status === 429 &&
      /limite de requisições/i.test(error.message)
  );
  database.close();
});

test("short-answer grading falls back to remote LLM judge when local embeddings are offline", async () => {
  const database = new Database(":memory:");
  const ollama = new FakeOllama({
    embedError: new OllamaError("Ollama offline"),
  });
  const router = new AiRouter({
    ollama,
    settings: gradingSettings({ requestTimeoutMs: 5_000 }),
    database,
    fetchImpl: async () =>
      jsonResponse({
        choices: [
          {
            message: {
              content: JSON.stringify({
                equivalent: true,
                confidence: 0.92,
                reason: "Paráfrase correta.",
              }),
            },
          },
        ],
      }),
  });
  router.updateSettings({
    provider: "openai",
    model: "gpt-4.1-mini",
    api_key: "sk-live-test",
  });
  const grader = new GradingService(router, gradingSettings());
  const result = await grader.grade(
    makeQuestion("short_answer", {
      prompt: "O que as plantas liberam na fotossíntese?",
      reference_answer: "Oxigênio",
    }),
    "Gás oxigênio"
  );
  assert.equal(result.score, 1);
  assert.equal(result.needs_review, false);
  assert.equal(result.engine, "llm-judge:openai:gpt-4.1-mini");
  database.close();
});

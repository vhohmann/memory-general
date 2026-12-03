import path from "node:path";
import { fileURLToPath } from "node:url";

const moduleDir = path.dirname(fileURLToPath(import.meta.url));
export const rootDir = path.resolve(moduleDir, "..");

function numberEnv(name, fallback) {
  const raw = process.env[name];
  if (raw === undefined || !String(raw).trim()) return fallback;
  const value = Number(raw);
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

export function loadSettings() {
  const llmProvider = (process.env.MEMORY_BOY_PROVIDER || "ollama")
    .trim()
    .toLowerCase();
  const sharedApiKey = (process.env.MEMORY_BOY_API_KEY || "").trim();
  const providerKey = (name, envName) =>
    (process.env[envName] || "").trim() ||
    (llmProvider === name ? sharedApiKey : "");
  return {
    ollamaUrl: (
      process.env.MEMORY_BOY_OLLAMA_URL || "http://127.0.0.1:11434"
    ).replace(/\/$/, ""),
    llmProvider,
    llmModel: process.env.MEMORY_BOY_LLM_MODEL || "qwen2.5:7b",
    llmApiKeys: {
      openai: providerKey("openai", "OPENAI_API_KEY"),
      anthropic: providerKey("anthropic", "ANTHROPIC_API_KEY"),
      gemini: providerKey("gemini", "GEMINI_API_KEY"),
      deepseek: providerKey("deepseek", "DEEPSEEK_API_KEY"),
      grok:
        (process.env.XAI_API_KEY || process.env.GROK_API_KEY || "").trim() ||
        (llmProvider === "grok" ? sharedApiKey : ""),
    },
    embeddingModel: process.env.MEMORY_BOY_EMBED_MODEL || "bge-m3",
    databasePath:
      process.env.MEMORY_BOY_DB || path.join(rootDir, "data", "memory-boy.db"),
    staticDir: path.join(rootDir, "static"),
    requestTimeoutMs: numberEnv("MEMORY_BOY_MODEL_TIMEOUT", 300) * 1000,
    ollamaNumCtx: numberEnv("MEMORY_BOY_NUM_CTX", 8192),
    verifyGeneratedQuestions: process.env.MEMORY_BOY_VERIFY_GENERATION !== "0",
    embeddingAcceptThreshold: numberEnv("MEMORY_BOY_EMBED_ACCEPT", 0.86),
    embeddingReviewThreshold: numberEnv("MEMORY_BOY_EMBED_REVIEW", 0.7),
    maxGenerationSourceChars: 24_000,
  };
}

export const settings = loadSettings();

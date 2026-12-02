import assert from "node:assert/strict";
import { validateQuestion } from "../server/validation.js";

export class FakeOllama {
  constructor({
    vectors = {},
    chatResponses = [],
    embedError = null,
    models = [],
    pullScript = [],
  } = {}) {
    this.vectors = vectors;
    this.chatResponses = [...chatResponses];
    this.embedError = embedError;
    this.models = models;
    this.pullScript = pullScript;
    this.embedCalls = [];
    this.chatCalls = [];
    this.pullCalls = [];
    this.listModelsCalls = 0;
  }

  async embed(texts) {
    this.embedCalls.push([...texts]);
    if (this.embedError) throw this.embedError;
    return texts.map((text) => {
      assert.ok(
        this.vectors[text],
        `No fake embedding configured for ${JSON.stringify(text)}`
      );
      return this.vectors[text];
    });
  }

  async chatJson(request) {
    this.chatCalls.push(request);
    assert.ok(this.chatResponses.length, "No fake chat response configured");
    const response = this.chatResponses.shift();
    if (response instanceof Error) throw response;
    return response;
  }

  async listModels() {
    this.listModelsCalls += 1;
    if (this.models instanceof Error) throw this.models;
    return [...this.models];
  }

  async pull(model, onEvent) {
    this.pullCalls.push(model);
    for (const step of this.pullScript) {
      if (typeof step === "function") await step();
      else if (step instanceof Error) throw step;
      else onEvent(step);
    }
  }
}

export function gradingSettings(overrides = {}) {
  return {
    llmModel: "fake-llm",
    embeddingModel: "fake-embed",
    embeddingAcceptThreshold: 0.86,
    embeddingReviewThreshold: 0.7,
    maxGenerationSourceChars: 24_000,
    ...overrides,
  };
}

export function makeQuestion(type = "short_answer", overrides = {}) {
  const question = {
    type,
    prompt: "Qual é a capital da França?",
    reference_answer: "Paris",
    accepted_answers: [],
    source_excerpt: "Paris é a capital da França.",
    ...overrides,
  };
  if (type === "multiple_choice") {
    Object.assign(question, {
      prompt: "Qual alternativa está correta?",
      reference_answer: "Azul",
      options: ["Azul", "Verde", "Vermelho"],
      ...overrides,
    });
  } else if (type === "true_false") {
    Object.assign(question, {
      prompt: "Paris é a capital da França.",
      reference_answer: "Verdadeiro",
      ...overrides,
    });
  } else if (type === "essay") {
    Object.assign(question, {
      prompt: "Explique a fotossíntese.",
      reference_answer:
        "A fotossíntese usa luz para produzir glicose e liberar oxigênio.",
      rubric: [
        {
          name: "Processo",
          description: "Explica a produção de glicose.",
          weight: 0.5,
        },
        {
          name: "Produtos",
          description: "Identifica glicose e oxigênio.",
          weight: 0.5,
        },
      ],
      ...overrides,
    });
  }
  return validateQuestion(question);
}

export function emptyDetails(overrides = {}) {
  return {
    criterion_results: [],
    missing_concepts: [],
    incorrect_claims: [],
    similarity: null,
    matched_reference: null,
    ...overrides,
  };
}

import test from "node:test";
import assert from "node:assert/strict";
import { GradingService } from "../server/grading.js";
import { OllamaError } from "../server/ollama.js";
import { criticalValuesMatch } from "../server/text.js";
import { FakeOllama, gradingSettings, makeQuestion } from "./helpers.js";

function graderWith(ollama) {
  return new GradingService(ollama, gradingSettings());
}

function essayPayload(overrides = {}) {
  return {
    criteria: [
      {
        name: "Processo",
        score: 1,
        evidence: "Processo explicado",
        feedback: "Completo",
      },
      {
        name: "Produtos",
        score: 1,
        evidence: "Produtos citados",
        feedback: "Completo",
      },
    ],
    missing_concepts: [],
    incorrect_claims: [],
    feedback: "Avaliação concluída.",
    confidence: 0.9,
    ...overrides,
  };
}

test("objective and blank grading are deterministic and never call models", async () => {
  const ollama = new FakeOllama();
  const grader = graderWith(ollama);
  for (const [type, correct, wrong] of [
    ["multiple_choice", "  azul\n", "Verde"],
    ["true_false", " verdadeiro ", "Falso"],
  ]) {
    const question = makeQuestion(type);
    const accepted = await grader.grade(question, correct);
    const rejected = await grader.grade(question, wrong);
    assert.equal(accepted.score, 1);
    assert.equal(accepted.engine, "deterministic");
    assert.equal(accepted.needs_review, false);
    assert.equal(accepted.confidence, 1);
    assert.equal(rejected.score, 0);
    assert.equal(rejected.engine, "deterministic");
    assert.equal(rejected.needs_review, false);
    assert.match(rejected.feedback, new RegExp(question.reference_answer));
  }
  for (const type of [
    "short_answer",
    "multiple_choice",
    "true_false",
    "essay",
  ]) {
    const result = await grader.grade(makeQuestion(type), " \n\t ");
    assert.equal(result.score, 0);
    assert.equal(result.max_score, 1);
    assert.equal(result.needs_review, false);
    assert.equal(result.engine, "deterministic");
    assert.equal(result.confidence, 1);
  }
  assert.deepEqual(ollama.embedCalls, []);
  assert.deepEqual(ollama.chatCalls, []);
});

test("short answers accept normalized exact references, alternatives and safe typos locally", async () => {
  for (const [reference, accepted, answer] of [
    ["Paris", [], "  paris!!!\n"],
    ["Paris", ["Lutécia"], " lutecia "],
    ["Fotossíntese", [], "fotosintese"],
  ]) {
    const ollama = new FakeOllama();
    const question = makeQuestion("short_answer", {
      reference_answer: reference,
      accepted_answers: accepted,
    });
    const result = await graderWith(ollama).grade(question, answer);
    assert.equal(result.score, 1);
    assert.equal(result.engine, "deterministic");
    assert.equal(result.needs_review, false);
    assert.equal(result.confidence, 1);
    assert.deepEqual(ollama.embedCalls, []);
    assert.deepEqual(ollama.chatCalls, []);
  }
});

test("high embedding similarity accepts a semantically equivalent answer without the LLM", async () => {
  const answer = "A capital portuguesa é Lisboa";
  const reference = "Lisboa é a capital de Portugal";
  const ollama = new FakeOllama({
    vectors: { [answer]: [1, 0], [reference]: [0.96, 0.04] },
  });
  const result = await graderWith(ollama).grade(
    makeQuestion("short_answer", { reference_answer: reference }),
    answer
  );
  assert.equal(result.score, 1);
  assert.equal(result.engine, "embeddings:fake-embed");
  assert.equal(result.needs_review, false);
  assert.equal(result.details.similarity, 0.9991);
  assert.equal(result.details.matched_reference, reference);
  assert.deepEqual(ollama.chatCalls, []);
});

test("borderline similarity uses both true and false LLM verdicts and reports no false mismatch", async (t) => {
  for (const equivalent of [true, false]) {
    await t.test(`equivalent=${equivalent}`, async () => {
      const answer = "O processo produz energia para a célula";
      const reference = "A célula gera energia por esse processo";
      const ollama = new FakeOllama({
        vectors: { [answer]: [1, 0], [reference]: [0.8, 0.6] },
        chatResponses: [
          {
            equivalent,
            confidence: 0.9,
            reason: "Veredito controlado pelo teste.",
          },
        ],
      });
      const result = await graderWith(ollama).grade(
        makeQuestion("short_answer", { reference_answer: reference }),
        answer
      );
      assert.equal(result.details.similarity, 0.8);
      assert.equal(result.score, equivalent ? 1 : 0);
      assert.equal(result.needs_review, false);
      assert.equal(result.engine, "llm-judge:fake-llm");
      assert.equal(result.feedback, "Veredito controlado pelo teste.");
      assert.equal(ollama.chatCalls.length, 1);
      assert.match(ollama.chatCalls[0].user, /divergência: false/);
      assert.equal(ollama.chatCalls[0].temperature, 0);
    });
  }
});

test("a low-confidence short-answer judgment requires manual review", async () => {
  const answer = "Uma paráfrase borderline";
  const reference = "A referência esperada";
  const ollama = new FakeOllama({
    vectors: { [answer]: [1, 0], [reference]: [0.8, 0.6] },
    chatResponses: [{ equivalent: true, confidence: 0.64, reason: "Incerto." }],
  });
  const result = await graderWith(ollama).grade(
    makeQuestion("short_answer", { reference_answer: reference }),
    answer
  );
  assert.equal(result.score, 1);
  assert.equal(result.needs_review, true);
  assert.equal(result.confidence, 0.64);
});

test("unsafe high similarity with number or negation mismatch goes to judge with criticalMismatch=true", async (t) => {
  for (const [label, answer, reference] of [
    ["number", "A reação ocorreu em 1985", "A reação ocorreu em 1984"],
    ["negation", "A substância é tóxica", "A substância não é tóxica"],
  ]) {
    await t.test(label, async () => {
      assert.equal(criticalValuesMatch(answer, reference), false);
      const ollama = new FakeOllama({
        vectors: { [answer]: [1, 0], [reference]: [1, 0] },
        chatResponses: [
          {
            equivalent: false,
            confidence: 0.95,
            reason: "Os valores críticos divergem.",
          },
        ],
      });
      const result = await graderWith(ollama).grade(
        makeQuestion("short_answer", { reference_answer: reference }),
        answer
      );
      assert.equal(result.details.similarity, 1);
      assert.equal(result.score, 0);
      assert.equal(result.engine, "llm-judge:fake-llm");
      assert.equal(ollama.chatCalls.length, 1);
      assert.match(ollama.chatCalls[0].user, /divergência: true/);
      assert.doesNotMatch(ollama.chatCalls[0].user, /divergência: false/);
    });
  }
});

test("unavailable embeddings produce review-required instead of an automatic score", async () => {
  const ollama = new FakeOllama({
    embedError: new OllamaError("embedding indisponível"),
  });
  const result = await graderWith(ollama).grade(
    makeQuestion("short_answer", {
      reference_answer: "Uma referência diferente",
    }),
    "Uma resposta paráfrase"
  );
  assert.equal(result.score, 0);
  assert.equal(result.needs_review, true);
  assert.equal(result.engine, "review-required");
  assert.equal(result.confidence, 0);
  assert.match(result.feedback, /embedding indisponível/);
  assert.deepEqual(ollama.chatCalls, []);
});

test("an unavailable judge at borderline similarity produces review-required with details", async () => {
  const answer = "Uma paráfrase borderline";
  const reference = "A referência esperada";
  const ollama = new FakeOllama({
    vectors: { [answer]: [1, 0], [reference]: [0.8, 0.6] },
    chatResponses: [new OllamaError("juiz indisponível")],
  });
  const result = await graderWith(ollama).grade(
    makeQuestion("short_answer", { reference_answer: reference }),
    answer
  );
  assert.equal(result.score, 0);
  assert.equal(result.needs_review, true);
  assert.equal(result.engine, "review-required");
  assert.equal(result.details.similarity, 0.8);
  assert.match(result.feedback, /juiz indisponível/);
});

test("malformed judge output is handled as review-required", async () => {
  const answer = "Outra paráfrase borderline";
  const reference = "Referência semanticamente próxima";
  const ollama = new FakeOllama({
    vectors: { [answer]: [1, 0], [reference]: [0.8, 0.6] },
    chatResponses: [{ equivalent: "sim" }],
  });
  const result = await graderWith(ollama).grade(
    makeQuestion("short_answer", { reference_answer: reference }),
    answer
  );
  assert.equal(result.score, 0);
  assert.equal(result.needs_review, true);
  assert.equal(result.engine, "review-required");
  assert.match(result.feedback, /Formato de equivalência inválido/);
});

test("low embedding similarity rejects without invoking the judge", async () => {
  const answer = "Completamente diferente";
  const reference = "A resposta de referência";
  const ollama = new FakeOllama({
    vectors: { [answer]: [1, 0], [reference]: [0, 1] },
  });
  const result = await graderWith(ollama).grade(
    makeQuestion("short_answer", { reference_answer: reference }),
    answer
  );
  assert.equal(result.score, 0);
  assert.equal(result.needs_review, false);
  assert.equal(result.engine, "embeddings:fake-embed");
  assert.equal(result.details.similarity, 0);
  assert.equal(result.confidence, 1);
  assert.deepEqual(ollama.chatCalls, []);
});

test("essay score is computed from backend rubric weights, never a model-supplied total", async () => {
  const question = makeQuestion("essay", {
    rubric: [
      { name: "Processo", description: "Etapa principal", weight: 0.7 },
      { name: "Produtos", description: "Produtos finais", weight: 0.3 },
    ],
  });
  const ollama = new FakeOllama({
    chatResponses: [
      essayPayload({
        criteria: [
          {
            name: "Processo",
            score: 0.5,
            evidence: "Parcial",
            feedback: "Faltou detalhe",
          },
          {
            name: "Produtos",
            score: 1,
            evidence: "Completo",
            feedback: "Completo",
          },
        ],
        missing_concepts: ["clorofila"],
        total: 0.01,
      }),
    ],
  });
  const result = await graderWith(ollama).grade(
    question,
    "Resposta dissertativa."
  );
  assert.equal(result.score, 0.65);
  assert.notEqual(result.score, 0.01);
  assert.equal(result.needs_review, false);
  assert.equal(result.engine, "llm-judge:fake-llm");
  assert.deepEqual(result.details.missing_concepts, ["clorofila"]);
  assert.deepEqual(
    result.details.criterion_results.map((item) => item.score),
    [0.5, 1]
  );
  assert.deepEqual(
    result.details.criterion_results.map((item) => item.weight),
    [0.7, 0.3]
  );
});

test("low-confidence essay grading requires review without discarding its weighted score", async () => {
  const ollama = new FakeOllama({
    chatResponses: [
      essayPayload({
        criteria: [
          { name: "Processo", score: 1 },
          { name: "Produtos", score: 0.5 },
        ],
        confidence: 0.64,
      }),
    ],
  });
  const result = await graderWith(ollama).grade(
    makeQuestion("essay"),
    "Resposta."
  );
  assert.equal(result.score, 0.75);
  assert.equal(result.confidence, 0.64);
  assert.equal(result.needs_review, true);
});

test("a missing essay criterion receives zero and marks the result for review", async () => {
  const ollama = new FakeOllama({
    chatResponses: [
      essayPayload({
        criteria: [{ name: "Processo", score: 1 }],
        confidence: 0.95,
      }),
    ],
  });
  const result = await graderWith(ollama).grade(
    makeQuestion("essay"),
    "Resposta."
  );
  assert.equal(result.score, 0.5);
  assert.equal(result.needs_review, true);
  assert.equal(result.details.criterion_results.length, 2);
  assert.equal(result.details.criterion_results[1].score, 0);
  assert.match(result.details.criterion_results[1].feedback, /não retornou/);
});

test("renamed essay criteria use positional scores but are flagged for review", async () => {
  const ollama = new FakeOllama({
    chatResponses: [
      essayPayload({
        criteria: [
          { name: "Nome inventado A", score: 1 },
          { name: "Nome inventado B", score: 0.5 },
        ],
        confidence: 0.99,
      }),
    ],
  });
  const result = await graderWith(ollama).grade(
    makeQuestion("essay"),
    "Resposta."
  );
  assert.equal(result.score, 0.75);
  assert.equal(result.needs_review, true);
});

test("essay grading retries malformed output and can succeed on the second call", async () => {
  const ollama = new FakeOllama({ chatResponses: [{}, essayPayload()] });
  const result = await graderWith(ollama).grade(
    makeQuestion("essay"),
    "Resposta."
  );
  assert.equal(result.score, 1);
  assert.equal(result.needs_review, false);
  assert.equal(ollama.chatCalls.length, 2);
  assert.equal(ollama.chatCalls[0].temperature, 0);
  assert.equal(ollama.chatCalls[0].maxTokens, 1800);
});

test("two essay model failures return a provisional zero requiring review", async () => {
  const ollama = new FakeOllama({
    chatResponses: [
      new OllamaError("primeira falha"),
      new OllamaError("segunda falha"),
    ],
  });
  const result = await graderWith(ollama).grade(
    makeQuestion("essay"),
    "Resposta."
  );
  assert.equal(result.score, 0);
  assert.equal(result.needs_review, true);
  assert.equal(result.engine, "review-required");
  assert.equal(result.confidence, 0);
  assert.match(result.feedback, /zero é apenas provisório/);
  assert.match(result.feedback, /segunda falha/);
  assert.equal(ollama.chatCalls.length, 2);
});

test("non-finite embedding values trigger review-required instead of NaN score", async () => {
  const answer = "Resposta com vetor inválido";
  const reference = "Referência válida";
  const ollama = new FakeOllama({
    vectors: { [answer]: [Number.NaN, 1], [reference]: [1, 0] },
  });
  const result = await graderWith(ollama).grade(
    makeQuestion("short_answer", { reference_answer: reference }),
    answer
  );
  assert.equal(result.score, 0);
  assert.equal(result.needs_review, true);
  assert.equal(result.engine, "review-required");
  assert.match(result.feedback, /valores inválidos/);
});

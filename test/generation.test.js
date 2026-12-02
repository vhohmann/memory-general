import test from "node:test";
import assert from "node:assert/strict";
import {
  evidenceIsGrounded,
  QuestionGenerator,
  selectSourcePassages,
} from "../server/generation.js";
import { OllamaError } from "../server/ollama.js";
import { validateGenerateRequest } from "../server/validation.js";
import { FakeOllama, gradingSettings, makeQuestion } from "./helpers.js";

const SOURCE =
  "A fotossíntese transforma energia luminosa em energia química nas plantas. Durante esse processo, as plantas produzem glicose e liberam oxigênio.\n\nA respiração celular usa glicose para produzir energia na forma de ATP. Esse processo ocorre nas células e sustenta diversas atividades vitais.";
const EVIDENCE =
  "A fotossíntese transforma energia luminosa em energia química nas plantas.";
const PROMPT =
  "Qual processo transforma energia luminosa em energia química nas plantas?";
const SECOND_PROMPT =
  "Qual substância é usada pela respiração celular para produzir ATP?";
const SECOND_EVIDENCE =
  "A respiração celular usa glicose para produzir energia na forma de ATP.";

function rawShortQuestion(prompt = PROMPT, excerpt = EVIDENCE) {
  return {
    type: "short_answer",
    prompt,
    reference_answer: prompt === PROMPT ? "Fotossíntese" : "Glicose",
    accepted_answers: [],
    source_excerpt: excerpt,
  };
}

function generatorWith(ollama = new FakeOllama(), settings = {}) {
  return new QuestionGenerator(
    ollama,
    gradingSettings({
      llmModel: "fake-generator",
      ...settings,
    })
  );
}

test("source passage selection returns short input unchanged", () => {
  const result = selectSourcePassages(SOURCE, SOURCE.length);
  assert.deepEqual(result, { text: SOURCE, truncated: false });
});

test("selected source text never exceeds maximum for single and multi-paragraph inputs", () => {
  const singleParagraph = `INÍCIO ${"a".repeat(2_000)} MEIO ${"b".repeat(2_000)} FIM`;
  for (const maximumChars of [80, 100, 257]) {
    const result = selectSourcePassages(singleParagraph, maximumChars);
    assert.equal(result.truncated, true);
    assert.ok(
      result.text.length <= maximumChars,
      `${result.text.length} > ${maximumChars}`
    );
    assert.ok(result.text.length > 0);
  }

  const paragraphs = Array.from(
    { length: 12 },
    (_, index) => `Parágrafo ${index}: ${String(index).repeat(70)}`
  ).join("\n\n");
  for (const maximumChars of [80, 150, 400]) {
    const result = selectSourcePassages(paragraphs, maximumChars);
    assert.equal(result.truncated, true);
    assert.ok(
      result.text.length <= maximumChars,
      `${result.text.length} > ${maximumChars}`
    );
    assert.ok(result.text.length > 0);
  }
});

test("source selection falls back to a bounded slice when no paragraph fits", () => {
  const source = ["a".repeat(100), "b".repeat(100), "c".repeat(100)].join(
    "\n\n"
  );
  const result = selectSourcePassages(source, 30);
  assert.equal(result.truncated, true);
  assert.equal(result.text, source.slice(0, 30));
  assert.ok(result.text.length <= 30);
});

test("source evidence accepts normalized literal excerpts and rejects short or invented text", () => {
  assert.equal(evidenceIsGrounded(EVIDENCE, SOURCE), true);
  assert.equal(
    evidenceIsGrounded(EVIDENCE.toUpperCase() + "!!!", SOURCE),
    true
  );
  assert.equal(evidenceIsGrounded("Curto", SOURCE), false);
  assert.equal(
    evidenceIsGrounded(
      "Os seres humanos produzem clorofila em seus pulmões durante o sono.",
      SOURCE
    ),
    false
  );
});

test("generator decoding rejects malformed, duplicate, disallowed and ungrounded candidates", () => {
  const valid = rawShortQuestion();
  const normalizedDuplicate = rawShortQuestion(PROMPT.toUpperCase() + "!!");
  const ungrounded = rawShortQuestion(
    "O que os seres humanos produzem nos pulmões?",
    "Os seres humanos produzem clorofila nos pulmões durante o sono."
  );
  const disallowedType = {
    ...rawShortQuestion("A fotossíntese libera oxigênio?"),
    type: "true_false",
    reference_answer: "Verdadeiro",
  };
  const invalidMultipleChoice = {
    ...rawShortQuestion("Qual alternativa está correta?"),
    type: "multiple_choice",
    reference_answer: "Vermelho",
    options: ["Azul", "Verde"],
  };
  const result = generatorWith().decode(
    {
      questions: [
        "não é um objeto",
        valid,
        normalizedDuplicate,
        ungrounded,
        disallowedType,
        invalidMultipleChoice,
      ],
    },
    ["short_answer"],
    SOURCE,
    []
  );
  assert.deepEqual(
    result.accepted.map((question) => question.prompt),
    [PROMPT]
  );
  assert.equal(result.rejected, 5);
});

test("generator decoding rejects duplicates of previously accepted questions", () => {
  const existing = [makeQuestion("short_answer", { prompt: PROMPT })];
  const result = generatorWith().decode(
    { questions: [rawShortQuestion()] },
    ["short_answer"],
    SOURCE,
    existing
  );
  assert.deepEqual(result.accepted, []);
  assert.equal(result.rejected, 1);
});

test("generator rejects a payload without a questions list", () => {
  assert.throws(
    () => generatorWith().decode({}, ["short_answer"], SOURCE, []),
    OllamaError
  );
});

test("generation retries for missing questions and reports rejected candidates", async () => {
  const ollama = new FakeOllama({
    chatResponses: [
      { questions: [rawShortQuestion(), rawShortQuestion()] },
      { questions: [rawShortQuestion(SECOND_PROMPT, SECOND_EVIDENCE)] },
    ],
  });
  const request = validateGenerateRequest({
    source_text: SOURCE,
    question_types: ["short_answer"],
    question_count: 2,
  });
  const response = await generatorWith(ollama).generate(request);
  assert.deepEqual(
    response.questions.map((question) => question.prompt),
    [PROMPT, SECOND_PROMPT]
  );
  assert.equal(response.engine, "ollama:fake-generator");
  assert.equal(ollama.chatCalls.length, 2);
  assert.match(ollama.chatCalls[0].user, /Crie exatamente 2/);
  assert.match(ollama.chatCalls[1].user, /Crie exatamente 1/);
  assert.match(
    ollama.chatCalls[1].user,
    new RegExp(PROMPT.replace(/[?]/g, "\\?"))
  );
  assert.ok(
    response.warnings.some((warning) => warning.includes("1 item(ns)"))
  );
});

test("generation warns when source selection truncates the material", async () => {
  const maximumChars = 100;
  const longSource = `${EVIDENCE} ${"material adicional ".repeat(30)}`;
  const selected = selectSourcePassages(longSource, maximumChars).text;
  const groundedExcerpt = selected.slice(0, 26).trim();
  const ollama = new FakeOllama({
    chatResponses: [{ questions: [rawShortQuestion(PROMPT, groundedExcerpt)] }],
  });
  const request = validateGenerateRequest({
    source_text: longSource,
    question_types: ["short_answer"],
    question_count: 1,
  });
  const response = await generatorWith(ollama, {
    maxGenerationSourceChars: maximumChars,
  }).generate(request);
  assert.equal(response.questions.length, 1);
  assert.ok(ollama.chatCalls[0].user.includes(groundedExcerpt));
  assert.ok(
    response.warnings.some((warning) => warning.includes("material é longo"))
  );
});

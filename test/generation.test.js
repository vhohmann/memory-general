import test from "node:test";
import assert from "node:assert/strict";
import {
  evidenceIsGrounded,
  QuestionGenerator,
  selectSourcePassages,
  splitTypeCounts,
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

function approveAll(count) {
  return {
    verdicts: Array.from({ length: count }, (_, index) => ({
      index,
      valid: true,
      reason: "",
    })),
  };
}

test("generation retries for missing questions and reports rejected candidates", async () => {
  const ollama = new FakeOllama({
    chatResponses: [
      { questions: [rawShortQuestion(), rawShortQuestion()] },
      approveAll(1),
      { questions: [rawShortQuestion(SECOND_PROMPT, SECOND_EVIDENCE)] },
      approveAll(1),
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
  assert.equal(ollama.chatCalls.length, 4);
  assert.match(ollama.chatCalls[0].user, /Crie exatamente 2/);
  assert.ok(
    ollama.chatCalls[0].user.indexOf('"source_excerpt"') <
      ollama.chatCalls[0].user.indexOf('"reference_answer"')
  );
  assert.match(ollama.chatCalls[2].user, /Crie exatamente 1/);
  assert.match(
    ollama.chatCalls[2].user,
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
    chatResponses: [
      { questions: [rawShortQuestion(PROMPT, groundedExcerpt)] },
      approveAll(1),
    ],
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

test("type counts split the requested total across the selected types", () => {
  assert.deepEqual(splitTypeCounts(5, ["short_answer", "multiple_choice"]), {
    short_answer: 3,
    multiple_choice: 2,
  });
  assert.deepEqual(splitTypeCounts(4, ["short_answer"]), {
    short_answer: 4,
  });
  assert.deepEqual(
    splitTypeCounts(3, ["short_answer", "essay", "true_false"]),
    { short_answer: 1, essay: 1, true_false: 1 }
  );
  assert.deepEqual(splitTypeCounts(0, ["short_answer"]), {});
  assert.deepEqual(splitTypeCounts(5, []), {});
  assert.deepEqual(splitTypeCounts(2.5, ["short_answer"]), {});
});

test("prompt mode generates from the topic without evidence checks and warns the reviewer", async () => {
  const inventedExcerpt =
    "A queda da Bastilha, em 14 de julho de 1789, marcou o início da Revolução Francesa.";
  const topicQuestion = {
    type: "short_answer",
    prompt:
      "Que evento de 14 de julho de 1789 marcou o início da Revolução Francesa?",
    reference_answer: "A queda da Bastilha",
    accepted_answers: ["Tomada da Bastilha"],
    source_excerpt: inventedExcerpt,
  };
  const ollama = new FakeOllama({
    chatResponses: [{ questions: [topicQuestion] }, approveAll(1)],
  });
  const request = validateGenerateRequest({
    mode: "prompt",
    prompt: "  Revolução Francesa, causas principais  ",
    question_types: ["short_answer"],
    question_count: 1,
    difficulty: "dificil",
  });
  assert.equal(request.mode, "prompt");
  assert.equal(request.source_text, "");
  const response = await generatorWith(ollama).generate(request);
  assert.equal(response.questions.length, 1);
  assert.equal(response.questions[0].source_excerpt, inventedExcerpt);
  assert.equal(ollama.chatCalls[0].temperature, 0.15);
  assert.equal(ollama.chatCalls[1].temperature, 0);
  assert.match(ollama.chatCalls[1].system, /revisor rigoroso/);
  assert.match(ollama.chatCalls[0].system, /elaborador de provas/);
  assert.match(
    ollama.chatCalls[0].user,
    /Revolução Francesa, causas principais/
  );
  assert.match(ollama.chatCalls[0].user, /<pedido_tema>/);
  assert.match(
    ollama.chatCalls[0].user,
    /cenários, exceções e raciocínio em várias etapas/
  );
  assert.match(
    ollama.chatCalls[0].user,
    /nota de apoio curta, de 1 a 3 frases/
  );
  assert.ok(
    response.warnings.some((warning) =>
      warning.includes("sem material de referência")
    )
  );
  assert.ok(
    !response.warnings.some((warning) => warning.includes("material é longo"))
  );
});

test("prompt mode rejects duplicates and disallowed types like source mode", () => {
  const topicQuestion = {
    type: "short_answer",
    prompt: "Que evento marcou o início da Revolução Francesa?",
    reference_answer: "A queda da Bastilha",
    source_excerpt: "Nota de apoio inventada, sem fonte.",
  };
  const otherQuestion = {
    type: "true_false",
    prompt: "A Bastilha caiu em 1789.",
    reference_answer: "Verdadeiro",
    source_excerpt: "Nota de apoio inventada, sem fonte.",
  };
  const result = generatorWith().decode(
    { questions: [topicQuestion, otherQuestion] },
    ["multiple_choice"],
    "",
    [{ prompt: "Que evento marcou o início da Revolução Francesa?" }],
    { grounded: false }
  );
  assert.deepEqual(result.accepted, []);
  assert.equal(result.rejected, 2);
  assert.equal(result.feedback.length, 2);
  assert.match(result.feedback[0], /duplicada/);
  assert.match(result.feedback[1], /tipo não solicitado/);
});

test("generation feeds rejection reasons back into the next attempt", async () => {
  const ollama = new FakeOllama({
    chatResponses: [
      {
        questions: [
          rawShortQuestion(),
          rawShortQuestion(
            SECOND_PROMPT,
            "Trecho completamente inventado que não aparece no material de estudo de forma alguma."
          ),
        ],
      },
      approveAll(1),
      { questions: [rawShortQuestion(SECOND_PROMPT, SECOND_EVIDENCE)] },
      approveAll(1),
    ],
  });
  const request = validateGenerateRequest({
    source_text: SOURCE,
    question_types: ["short_answer"],
    question_count: 2,
  });
  const response = await generatorWith(ollama).generate(request);
  assert.equal(response.questions.length, 2);
  assert.equal(ollama.chatCalls.length, 4);
  assert.match(ollama.chatCalls[2].user, /não repita os erros/);
  assert.match(ollama.chatCalls[2].user, /não está no material/);
  assert.ok(
    response.warnings.some((warning) => warning.includes("1 item(ns)"))
  );
});

test("verification pass rejects factually wrong prompt-mode answers and feeds back why", async () => {
  const wrongQuestion = {
    type: "true_false",
    source_excerpt: "O Brasil é um país da América do Sul.",
    prompt: "A capital do Brasil é o Rio de Janeiro.",
    reference_answer: "Verdadeiro",
  };
  const fixedQuestion = {
    type: "true_false",
    source_excerpt: "Brasília é a capital federal do Brasil desde 1960.",
    prompt: "Brasília é a capital federal do Brasil.",
    reference_answer: "Verdadeiro",
  };
  const ollama = new FakeOllama({
    chatResponses: [
      { questions: [wrongQuestion] },
      {
        verdicts: [
          {
            index: 0,
            valid: false,
            reason: "A capital do Brasil é Brasília, não o Rio de Janeiro.",
          },
        ],
      },
      { questions: [fixedQuestion] },
      approveAll(1),
    ],
  });
  const request = validateGenerateRequest({
    mode: "prompt",
    prompt: "Geografia do Brasil",
    question_types: ["true_false"],
    question_count: 1,
  });
  const response = await generatorWith(ollama).generate(request);
  assert.equal(response.questions.length, 1);
  assert.equal(
    response.questions[0].prompt,
    "Brasília é a capital federal do Brasil."
  );
  assert.match(
    ollama.chatCalls[2].user,
    /A capital do Brasil é Brasília, não o Rio de Janeiro/
  );
  assert.ok(
    response.warnings.some((warning) => warning.includes("1 item(ns)"))
  );
});

test("excluded prompts are listed for the model and duplicates are rejected", async () => {
  const ollama = new FakeOllama({
    chatResponses: [
      { questions: [rawShortQuestion(SECOND_PROMPT, SECOND_EVIDENCE)] },
      approveAll(1),
    ],
  });
  const request = validateGenerateRequest({
    source_text: SOURCE,
    question_types: ["short_answer"],
    question_count: 1,
    exclude_prompts: [PROMPT],
  });
  assert.deepEqual(request.exclude_prompts, [PROMPT]);
  const response = await generatorWith(ollama).generate(request);
  assert.equal(response.questions.length, 1);
  assert.match(ollama.chatCalls[0].user, /Evite também estas perguntas/);
  assert.match(
    ollama.chatCalls[0].user,
    new RegExp(PROMPT.replace(/[?]/g, "\\?"))
  );

  const duplicated = generatorWith().decode(
    { questions: [rawShortQuestion()] },
    ["short_answer"],
    SOURCE,
    [{ prompt: PROMPT }]
  );
  assert.deepEqual(duplicated.accepted, []);
  assert.equal(duplicated.rejected, 1);
});

test("generation stops after three attempts when candidates keep failing", async () => {
  const ollama = new FakeOllama({
    chatResponses: [
      { questions: [rawShortQuestion()] },
      approveAll(1),
      { questions: [rawShortQuestion(SECOND_PROMPT, SECOND_EVIDENCE)] },
      approveAll(1),
      { questions: [rawShortQuestion(SECOND_PROMPT, SECOND_EVIDENCE)] },
    ],
  });
  const request = validateGenerateRequest({
    source_text: SOURCE,
    question_types: ["short_answer"],
    question_count: 3,
  });
  const response = await generatorWith(ollama).generate(request);
  assert.equal(ollama.chatCalls.length, 5);
  assert.equal(response.questions.length, 2);
  assert.ok(
    response.warnings.some((warning) =>
      warning.includes("2 de 3 questões válidas")
    )
  );
});

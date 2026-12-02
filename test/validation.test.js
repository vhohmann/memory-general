import test from "node:test";
import assert from "node:assert/strict";
import {
  validateAttemptCreate,
  validateGenerateRequest,
  validateQuestion,
  validateScoreOverride,
  validateTestCreate,
  ValidationError,
} from "../server/validation.js";

const SOURCE =
  "A fotossíntese transforma luz em energia química e produz glicose nas plantas verdes.";

test("short-answer validation trims and deduplicates alternatives and discards options", () => {
  const question = validateQuestion({
    type: "short_answer",
    prompt: "  Qual é a capital da França?  ",
    reference_answer: " Paris ",
    accepted_answers: [" Paris ", "Paris", "Lutécia", "Lutécia"],
    options: ["Deve ser removida"],
    rubric: [{ name: "Também ignorado", weight: 1 }],
  });
  assert.equal(question.prompt, "Qual é a capital da França?");
  assert.equal(question.reference_answer, "Paris");
  assert.deepEqual(question.accepted_answers, ["Paris", "Lutécia"]);
  assert.deepEqual(question.options, []);
  assert.deepEqual(question.rubric, []);
});

test("multiple-choice validation deduplicates options and requires the reference among them", () => {
  const question = validateQuestion({
    type: "multiple_choice",
    prompt: "Escolha a alternativa correta.",
    reference_answer: " azul ",
    options: [" Azul ", "Azul", "Verde"],
  });
  assert.deepEqual(question.options, ["Azul", "Verde"]);
  assert.throws(
    () =>
      validateQuestion({
        type: "multiple_choice",
        prompt: "Escolha a alternativa correta.",
        reference_answer: "Vermelho",
        options: ["Azul", "Verde"],
      }),
    /resposta correta deve ser uma das opções/
  );
  assert.throws(
    () =>
      validateQuestion({
        type: "multiple_choice",
        prompt: "Escolha a alternativa correta.",
        reference_answer: "Azul",
        options: ["Azul", "Azul"],
      }),
    /ao menos duas opções/
  );
});

test("true-false aliases normalize to canonical answers and options", () => {
  for (const [alias, expected] of [
    ["true", "Verdadeiro"],
    ["V", "Verdadeiro"],
    ["não", "Falso"],
    ["F", "Falso"],
  ]) {
    const question = validateQuestion({
      type: "true_false",
      prompt: "A afirmação é inequívoca.",
      reference_answer: alias,
      options: ["descartada"],
    });
    assert.equal(question.reference_answer, expected);
    assert.deepEqual(question.options, ["Verdadeiro", "Falso"]);
  }
  assert.throws(
    () =>
      validateQuestion({
        type: "true_false",
        prompt: "A afirmação não é válida.",
        reference_answer: "talvez",
      }),
    /Verdadeiro ou Falso/
  );
});

test("essay rubric weights are normalized by the backend", () => {
  const question = validateQuestion({
    type: "essay",
    prompt: "Explique os dois aspectos do processo.",
    reference_answer: "Referência completa.",
    options: ["descartada"],
    rubric: [
      { name: "Primeiro", description: "Primeiro aspecto", weight: 0.2 },
      { name: "Segundo", description: "Segundo aspecto", weight: 0.3 },
    ],
  });
  assert.deepEqual(question.options, []);
  assert.equal(question.rubric.length, 2);
  assert.ok(Math.abs(question.rubric[0].weight - 0.4) < 1e-12);
  assert.ok(Math.abs(question.rubric[1].weight - 0.6) < 1e-12);
  assert.ok(
    Math.abs(question.rubric.reduce((sum, item) => sum + item.weight, 0) - 1) <
      1e-12
  );
});

test("an essay without a rubric receives one criterion based on its reference", () => {
  const question = validateQuestion({
    type: "essay",
    prompt: "Explique o processo.",
    reference_answer: "Esta é a referência usada na rubrica.",
  });
  assert.deepEqual(question.rubric, [
    {
      name: "Conteúdo essencial",
      description: "Esta é a referência usada na rubrica.",
      weight: 1,
    },
  ]);
});

test("invalid question types and rubric weights are rejected", () => {
  assert.throws(() => validateQuestion({ type: "unknown" }), ValidationError);
  for (const weight of [0, -0.1, 1.01, Number.NaN, "not-a-number"]) {
    assert.throws(
      () =>
        validateQuestion({
          type: "essay",
          prompt: "Explique o processo.",
          reference_answer: "Referência.",
          rubric: [{ name: "Critério", weight }],
        }),
      /Peso do critério/
    );
  }
});

test("case-insensitive duplicate choices and rubric names are rejected", () => {
  assert.throws(
    () =>
      validateQuestion({
        type: "multiple_choice",
        prompt: "Escolha uma alternativa.",
        reference_answer: "Azul",
        options: ["Azul", "azul"],
      }),
    /opções devem ser diferentes/
  );
  assert.throws(
    () =>
      validateQuestion({
        type: "essay",
        prompt: "Explique o processo.",
        reference_answer: "Referência.",
        rubric: [
          { name: "Conteúdo", weight: 0.5 },
          { name: "conteúdo", weight: 0.5 },
        ],
      }),
    /critérios da rubrica devem ter nomes diferentes/
  );
});

test("generation requests trim source, deduplicate types and apply defaults", () => {
  const request = validateGenerateRequest({
    source_text: `  ${SOURCE}\n`,
    question_types: ["short_answer", "short_answer"],
  });
  assert.equal(request.mode, "source");
  assert.equal(request.source_text, SOURCE);
  assert.deepEqual(request.question_types, ["short_answer"]);
  assert.equal(request.question_count, 8);
  assert.equal(request.difficulty, "medio");
  assert.deepEqual(request.exclude_prompts, []);
  assert.throws(
    () =>
      validateGenerateRequest({
        source_text: "curto",
        question_types: ["short_answer"],
      }),
    /60 e 100000 caracteres/
  );
});

test("prompt-mode generation requests require a prompt and skip the material", () => {
  const request = validateGenerateRequest({
    mode: "prompt",
    prompt: "  Revolução Francesa: causas principais  ",
    question_types: ["short_answer", "multiple_choice"],
    question_count: 5,
    difficulty: "facil",
    exclude_prompts: ["Pergunta antiga?", "Pergunta antiga?"],
  });
  assert.equal(request.mode, "prompt");
  assert.equal(request.prompt, "Revolução Francesa: causas principais");
  assert.equal(request.source_text, "");
  assert.deepEqual(request.question_types, ["short_answer", "multiple_choice"]);
  assert.deepEqual(request.exclude_prompts, ["Pergunta antiga?"]);

  assert.throws(
    () =>
      validateGenerateRequest({
        mode: "prompt",
        prompt: "oi",
        question_types: ["short_answer"],
      }),
    /Tema ou instrução deve ter entre 3 e 500 caracteres/
  );
  assert.throws(
    () =>
      validateGenerateRequest({
        mode: "prompt",
        question_types: ["short_answer"],
      }),
    /Tema ou instrução deve ser texto/
  );
  assert.throws(
    () =>
      validateGenerateRequest({
        mode: "inventory",
        prompt: "qualquer coisa",
        question_types: ["short_answer"],
      }),
    /Modo de geração inválido/
  );
  assert.throws(
    () =>
      validateGenerateRequest({
        mode: "prompt",
        prompt: "Revolução Francesa",
        question_types: ["short_answer"],
        exclude_prompts: ["", "   "],
      }),
    /Perguntas existentes/
  );
});

test("test and attempt payload validation normalizes persisted input", () => {
  const created = validateTestCreate({
    title: "  Revisão  ",
    source_text: ` ${SOURCE} `,
    settings: { timer: 30 },
    questions: [
      {
        type: "short_answer",
        prompt: "Qual é a capital da França?",
        reference_answer: "Paris",
      },
    ],
  });
  assert.equal(created.title, "Revisão");
  assert.equal(created.source_text, SOURCE);
  assert.deepEqual(created.settings, { timer: 30 });
  assert.equal(created.questions[0].source_excerpt, "");

  const attempt = validateAttemptCreate({
    test_id: "1",
    answers: [{ question_id: "2", answer: "  resposta  " }, { question_id: 3 }],
  });
  assert.deepEqual(attempt, {
    test_id: 1,
    answers: [
      { question_id: 2, answer: "resposta" },
      { question_id: 3, answer: "" },
    ],
    duration_seconds: 0,
  });
  assert.deepEqual(validateScoreOverride({ score: "0.75" }), { score: 0.75 });
  assert.throws(
    () => validateScoreOverride({ score: 1.01 }),
    /Nota deve estar/
  );
  for (const bad of ["", "   ", null, false, true]) {
    assert.throws(
      () => validateScoreOverride({ score: bad }),
      /Nota deve estar/
    );
    assert.throws(
      () => validateAttemptCreate({ test_id: 1, duration_seconds: bad }),
      /Duração deve ser um inteiro/
    );
  }
});

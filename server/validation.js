import { compactNormalize } from "./text.js";
import { AI_PROVIDERS } from "./providers.js";

export const QUESTION_TYPES = [
  "short_answer",
  "multiple_choice",
  "true_false",
  "essay",
];
const DIFFICULTIES = ["facil", "medio", "dificil"];

export class ValidationError extends Error {}
export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function object(value, label = "Conteúdo") {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new ValidationError(`${label} deve ser um objeto JSON.`);
  }
  return value;
}

function string(value, label, { min = 0, max = 10_000, fallback } = {}) {
  if (value === undefined && fallback !== undefined) return fallback;
  if (typeof value !== "string")
    throw new ValidationError(`${label} deve ser texto.`);
  const cleaned = value.trim();
  if (cleaned.length < min || cleaned.length > max) {
    throw new ValidationError(
      `${label} deve ter entre ${min} e ${max} caracteres.`
    );
  }
  return cleaned;
}

function isBlankOrNonNumeric(value) {
  return (
    value === null ||
    typeof value === "boolean" ||
    (typeof value === "string" && !value.trim())
  );
}

function integer(value, label, { min, max, fallback } = {}) {
  if (value === undefined && fallback !== undefined) return fallback;
  if (isBlankOrNonNumeric(value)) {
    throw new ValidationError(
      `${label} deve ser um inteiro entre ${min} e ${max}.`
    );
  }
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < min || parsed > max) {
    throw new ValidationError(
      `${label} deve ser um inteiro entre ${min} e ${max}.`
    );
  }
  return parsed;
}

function stringList(value, label, { maxItems = 12, maxLength = 2_000 } = {}) {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value) || value.length > maxItems) {
    throw new ValidationError(
      `${label} deve ser uma lista com até ${maxItems} itens.`
    );
  }
  return [
    ...new Set(
      value
        .map((item) => string(item, label, { min: 1, max: maxLength }))
        .filter(Boolean)
    ),
  ];
}

export function validateQuestion(raw) {
  object(raw, "Questão");
  if (!QUESTION_TYPES.includes(raw.type))
    throw new ValidationError("Tipo de questão inválido.");
  const question = {
    id:
      raw.id === undefined || raw.id === null
        ? undefined
        : integer(raw.id, "ID da questão", { min: 1, max: 2_147_483_647 }),
    type: raw.type,
    prompt: string(raw.prompt, "Pergunta", { min: 3, max: 4_000 }),
    reference_answer: string(raw.reference_answer, "Resposta de referência", {
      min: 1,
      max: 12_000,
    }),
    accepted_answers: stringList(raw.accepted_answers, "Alternativas aceitas", {
      maxItems: 12,
      maxLength: 12_000,
    }),
    options: stringList(raw.options, "Opções", {
      maxItems: 8,
      maxLength: 2_000,
    }),
    rubric: [],
    source_excerpt: string(raw.source_excerpt, "Trecho da fonte", {
      max: 12_000,
      fallback: "",
    }),
  };
  if (question.type === "multiple_choice") {
    if (question.options.length < 2)
      throw new ValidationError(
        "Múltipla escolha precisa de ao menos duas opções."
      );
    const optionKeys = question.options.map(compactNormalize);
    if (new Set(optionKeys).size !== optionKeys.length)
      throw new ValidationError("As opções devem ser diferentes entre si.");
    if (
      !question.options.some(
        (option) =>
          compactNormalize(option) ===
          compactNormalize(question.reference_answer)
      )
    ) {
      throw new ValidationError("A resposta correta deve ser uma das opções.");
    }
  } else if (question.type === "true_false") {
    const truth = compactNormalize(question.reference_answer);
    if (["verdadeiro", "true", "v", "sim"].includes(truth))
      question.reference_answer = "Verdadeiro";
    else if (["falso", "false", "f", "não", "nao"].includes(truth))
      question.reference_answer = "Falso";
    else throw new ValidationError("A resposta deve ser Verdadeiro ou Falso.");
    question.options = ["Verdadeiro", "Falso"];
  } else if (question.type === "essay") {
    question.options = [];
    const rawRubric =
      raw.rubric === undefined || raw.rubric === null ? [] : raw.rubric;
    if (!Array.isArray(rawRubric) || rawRubric.length > 8)
      throw new ValidationError("Rubrica inválida.");
    question.rubric = rawRubric.map((criterion) => {
      object(criterion, "Critério");
      const weight = isBlankOrNonNumeric(criterion.weight)
        ? Number.NaN
        : Number(criterion.weight);
      if (!Number.isFinite(weight) || weight <= 0 || weight > 1)
        throw new ValidationError("Peso do critério deve estar entre 0 e 1.");
      return {
        name: string(criterion.name, "Nome do critério", { min: 2, max: 160 }),
        description: string(criterion.description, "Descrição do critério", {
          max: 1_000,
          fallback: "",
        }),
        weight,
      };
    });
    if (!question.rubric.length) {
      question.rubric = [
        {
          name: "Conteúdo essencial",
          description: question.reference_answer,
          weight: 1,
        },
      ];
    }
    const criterionNames = question.rubric.map((criterion) =>
      compactNormalize(criterion.name)
    );
    if (new Set(criterionNames).size !== criterionNames.length) {
      throw new ValidationError(
        "Os critérios da rubrica devem ter nomes diferentes."
      );
    }
    const sum = question.rubric.reduce(
      (total, criterion) => total + criterion.weight,
      0
    );
    question.rubric = question.rubric.map((criterion) => ({
      ...criterion,
      weight: criterion.weight / sum,
    }));
  } else {
    question.options = [];
  }
  return question;
}

const GENERATION_MODES = ["source", "prompt"];

export function validateGenerateRequest(raw) {
  object(raw);
  if (
    !Array.isArray(raw.question_types) ||
    !raw.question_types.length ||
    raw.question_types.length > 4
  ) {
    throw new ValidationError("Escolha de um a quatro tipos de questão.");
  }
  const questionTypes = [...new Set(raw.question_types)];
  if (questionTypes.some((type) => !QUESTION_TYPES.includes(type)))
    throw new ValidationError("Tipo de questão inválido.");
  const difficulty = raw.difficulty ?? "medio";
  if (!DIFFICULTIES.includes(difficulty))
    throw new ValidationError("Dificuldade inválida.");
  const mode =
    raw.mode === undefined || raw.mode === null ? "source" : raw.mode;
  if (!GENERATION_MODES.includes(mode))
    throw new ValidationError("Modo de geração inválido.");
  const excludePrompts = stringList(
    raw.exclude_prompts,
    "Perguntas existentes",
    {
      maxItems: 100,
      maxLength: 4_000,
    }
  );
  const common = {
    mode,
    question_types: questionTypes,
    question_count: integer(raw.question_count, "Quantidade", {
      min: 1,
      max: 20,
      fallback: 8,
    }),
    difficulty,
    exclude_prompts: excludePrompts,
  };
  if (mode === "prompt")
    return {
      ...common,
      prompt: string(raw.prompt, "Tema ou instrução", {
        min: 3,
        max: 500,
      }),
      source_text: "",
    };
  return {
    ...common,
    source_text: string(raw.source_text, "Material de estudo", {
      min: 60,
      max: 100_000,
    }),
  };
}

export function validateTestCreate(raw) {
  object(raw);
  if (
    !Array.isArray(raw.questions) ||
    !raw.questions.length ||
    raw.questions.length > 100
  ) {
    throw new ValidationError("O teste deve conter de 1 a 100 questões.");
  }
  const settings =
    raw.settings === undefined ? {} : object(raw.settings, "Configurações");
  return {
    title: string(raw.title, "Título", { min: 1, max: 200 }),
    source_text: string(raw.source_text, "Material", {
      max: 100_000,
      fallback: "",
    }),
    settings,
    questions: raw.questions.map(validateQuestion),
  };
}

export function validateAttemptCreate(raw) {
  object(raw);
  if (raw.answers !== undefined && !Array.isArray(raw.answers))
    throw new ValidationError("Respostas devem ser uma lista.");
  if ((raw.answers || []).length > 100)
    throw new ValidationError("A tentativa excede 100 respostas.");
  return {
    test_id: integer(raw.test_id, "Teste", { min: 1, max: 2_147_483_647 }),
    answers: (raw.answers || []).map((answer) => {
      object(answer, "Resposta");
      return {
        question_id: integer(answer.question_id, "Questão", {
          min: 1,
          max: 2_147_483_647,
        }),
        answer: string(answer.answer, "Resposta", {
          max: 30_000,
          fallback: "",
        }),
      };
    }),
    duration_seconds: integer(raw.duration_seconds, "Duração", {
      min: 0,
      max: 86_400,
      fallback: 0,
    }),
  };
}

export function validateScoreOverride(raw) {
  object(raw);
  if (isBlankOrNonNumeric(raw.score))
    throw new ValidationError("Nota deve estar entre 0 e 1.");
  const score = Number(raw.score);
  if (!Number.isFinite(score) || score < 0 || score > 1)
    throw new ValidationError("Nota deve estar entre 0 e 1.");
  return { score };
}

export function validateAiSettings(raw) {
  object(raw, "Configuração de IA");
  const provider = string(raw.provider, "Provedor de IA", {
    min: 1,
    max: 40,
  }).toLowerCase();
  if (!AI_PROVIDERS.includes(provider)) {
    throw new ValidationError("Provedor de IA inválido.");
  }
  const model = string(raw.model, "Modelo", {
    min: 0,
    max: 120,
    fallback: "",
  });
  const apiKey = string(raw.api_key, "Chave de API", {
    min: 0,
    max: 400,
    fallback: "",
  });
  if (
    raw.clear_api_key !== undefined &&
    typeof raw.clear_api_key !== "boolean"
  ) {
    throw new ValidationError("clear_api_key deve ser booleano.");
  }
  return {
    provider,
    model,
    api_key: apiKey,
    clear_api_key: Boolean(raw.clear_api_key),
  };
}

export function pathId(value, label = "ID") {
  return integer(value, label, { min: 1, max: 2_147_483_647 });
}

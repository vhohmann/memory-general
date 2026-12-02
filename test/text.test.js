import test from "node:test";
import assert from "node:assert/strict";
import {
  compactNormalize,
  cosineSimilarity,
  criticalValuesMatch,
  isTolerableTypo,
  lexicalSimilarity,
  negations,
  normalize,
  numbers,
  promptsAreDuplicates,
  words,
} from "../server/text.js";

test("normalization removes presentation differences while preserving digits and signs", () => {
  assert.equal(
    normalize("  AÇÃO−2024 – teste! +3,5 "),
    "acao-2024 - teste +3 5"
  );
  assert.equal(normalize(null), "");
  assert.equal(compactNormalize("  Um   TESTE\n"), "um teste");
  assert.deepEqual(words("A planta produz 2024 unidades de glicose", true), [
    "planta",
    "produz",
    "2024",
    "unidades",
    "glicose",
  ]);
});

test("typo tolerance accepts small single-word and multiword edits", () => {
  assert.equal(isTolerableTypo("fotosintese", "Fotossíntese"), true);
  assert.equal(
    isTolerableTypo("respiração celulbr", "respiração celular"),
    true
  );
  assert.equal(isTolerableTypo("PARIS!!!", "Paris"), true);
});

test("typo tolerance remains conservative for short or substantially different text", () => {
  assert.equal(isTolerableTypo("sol", "sal"), false);
  assert.equal(isTolerableTypo("gato", "cachorro"), false);
  assert.equal(isTolerableTypo("Paris foi capital", "Paris é capital"), false);
});

test("number extraction normalizes decimal commas and preserves occurrences", () => {
  assert.deepEqual(numbers("Em 2024 foram -3,5 e +2; em 2024 foram 2,5."), [
    "2024",
    "-3.5",
    "+2",
    "2024",
    "2.5",
  ]);
});

test("negation extraction normalizes accents and preserves occurrences", () => {
  assert.deepEqual(negations("Não sem never nunca NÃO"), [
    "nao",
    "sem",
    "never",
    "nunca",
    "nao",
  ]);
});

test("critical values allow formatting and ordering differences but compare multiplicity", () => {
  assert.equal(
    criticalValuesMatch("Foram 2,5 unidades", "foram 2.5 unidades"),
    true
  );
  assert.equal(criticalValuesMatch("2 e 3 e 2", "3 e 2 e 2"), true);
  assert.equal(criticalValuesMatch("2 e 2", "2"), false);
  assert.equal(
    criticalValuesMatch(
      "Em 1889, o evento não ocorreu",
      "O evento não ocorreu no ano de 1889"
    ),
    true
  );
});

test("numeric and negation changes are blocked even when text is otherwise similar", () => {
  assert.equal(isTolerableTypo("1998", "1999"), true);
  assert.equal(criticalValuesMatch("O ano foi 1998", "O ano foi 1999"), false);
  for (const [answer, reference] of [
    ["A planta não produz oxigênio", "A planta produz oxigênio"],
    ["A planta produz oxigênio", "A planta nunca produz oxigênio"],
    ["Sem oxigênio", "Com oxigênio"],
  ]) {
    assert.equal(criticalValuesMatch(answer, reference), false);
  }
});

test("critical values include digits embedded in formulas and normalize subscripts", () => {
  assert.equal(criticalValuesMatch("CO₂ e H₂O", "CO2 e H2O"), true);
  assert.equal(criticalValuesMatch("CO₂", "CO3"), false);
  assert.equal(criticalValuesMatch("H2O", "H3O"), false);
  assert.equal(
    criticalValuesMatch("Nenhuma reação ocorreu", "Uma reação ocorreu"),
    false
  );
});

test("cosine similarity handles parallel, orthogonal, opposite and scaled vectors", () => {
  assert.equal(cosineSimilarity([1, 0], [1, 0]), 1);
  assert.equal(cosineSimilarity([1, 0], [0, 1]), 0);
  assert.equal(cosineSimilarity([1, 0], [-1, 0]), -1);
  assert.ok(Math.abs(cosineSimilarity([1, 1], [1, 0]) - 2 ** -0.5) < 1e-12);
  assert.equal(cosineSimilarity([2, 0], [3, 0]), 1);
});

test("cosine similarity returns zero for empty, mismatched and zero vectors", () => {
  for (const [left, right] of [
    [[], [1]],
    [[1], []],
    [[1], [1, 2]],
    [
      [0, 0],
      [1, 0],
    ],
    [
      [1, 0],
      [0, 0],
    ],
    [null, [1]],
  ]) {
    assert.equal(cosineSimilarity(left, right), 0);
  }
});

test("lexical similarity and prompt deduplication use normalized content", () => {
  assert.equal(
    lexicalSimilarity("a célula produz energia", "célula gera energia"),
    0.5
  );
  assert.equal(lexicalSimilarity("a e o", "célula"), 0);
  const prompt =
    "Qual processo transforma energia luminosa em energia química nas plantas?";
  assert.equal(promptsAreDuplicates(prompt, prompt.toUpperCase() + "!!"), true);
  assert.equal(
    promptsAreDuplicates(prompt, prompt.replace("luminosa", "lumunosa")),
    true
  );
  assert.equal(promptsAreDuplicates("Pergunta curta", "Pergunta curta?"), true);
  assert.equal(promptsAreDuplicates("Pergunta curta", "Outra pergunta"), false);
});

import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { createApplication } from "../server/app.js";
import { Database } from "../server/db.js";
import { compactNormalize } from "../server/text.js";
import { emptyDetails, FakeOllama } from "./helpers.js";

const SOURCE =
  "Paris é a capital da França. O céu pode ser azul. Este material sustenta as questões do teste.";

function deterministicGrader() {
  return {
    calls: [],
    async grade(question, answer) {
      this.calls.push({ questionId: question.id, answer });
      const needsReview = answer === "REVISAR";
      const correct =
        compactNormalize(answer) ===
        compactNormalize(question.reference_answer);
      return {
        score: correct && !needsReview ? 1 : 0,
        max_score: 1,
        needs_review: needsReview,
        engine: "deterministic-fake-grader",
        feedback: needsReview
          ? "Revisão solicitada pelo teste."
          : correct
            ? "Correta."
            : "Incorreta.",
        confidence: 1,
        details: emptyDetails(),
      };
    },
  };
}

test("HTTP API persists the complete test, attempt, override and delete flow", async (t) => {
  const database = new Database(":memory:");
  const ollama = new FakeOllama({ models: ["fake-llm", "fake-embed:latest"] });
  const generator = {
    calls: [],
    async generate(request) {
      this.calls.push(request);
      return {
        questions: [],
        warnings: [],
        engine: "deterministic-fake-generator",
      };
    },
  };
  const grader = deterministicGrader();
  const settings = {
    ollamaUrl: "http://ollama.invalid",
    llmModel: "fake-llm",
    embeddingModel: "fake-embed",
    databasePath: ":memory:",
    staticDir: path.resolve("static"),
    requestTimeoutMs: 1000,
    embeddingAcceptThreshold: 0.86,
    embeddingReviewThreshold: 0.7,
    maxGenerationSourceChars: 24_000,
  };
  const { server } = createApplication({
    settings,
    database,
    ollama,
    generator,
    grader,
  });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  t.after(async () => {
    if (server.listening) {
      await new Promise((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      });
    }
    database.close();
  });
  const address = server.address();
  const baseUrl = `http://127.0.0.1:${address.port}`;

  async function api(method, route, body) {
    const response = await fetch(`${baseUrl}${route}`, {
      method,
      headers:
        body === undefined ? undefined : { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await response.text();
    return {
      status: response.status,
      body: text ? JSON.parse(text) : null,
      headers: response.headers,
    };
  }

  const health = await api("GET", "/api/health");
  assert.equal(health.status, 200);
  assert.equal(health.body.status, "ok");
  assert.equal(health.body.ollama.llm_installed, true);
  assert.equal(health.body.ollama.embedding_installed, true);
  assert.equal(ollama.listModelsCalls, 1);

  const created = await api("POST", "/api/tests", {
    title: "  Revisão integrada  ",
    source_text: SOURCE,
    settings: { timerSeconds: 60 },
    questions: [
      {
        type: "multiple_choice",
        prompt: "Qual cor foi mencionada?",
        reference_answer: "Azul",
        options: ["Azul", "Verde"],
        source_excerpt: "O céu pode ser azul.",
      },
      {
        type: "short_answer",
        prompt: "Qual é a capital da França?",
        reference_answer: "Paris",
        accepted_answers: ["Lutécia"],
        source_excerpt: "Paris é a capital da França.",
      },
    ],
  });
  assert.equal(created.status, 201);
  assert.equal(created.body.title, "Revisão integrada");
  assert.equal(created.body.source_text, SOURCE);
  assert.deepEqual(created.body.settings, { timerSeconds: 60 });
  assert.equal(created.body.questions.length, 2);
  assert.ok(Number.isInteger(created.body.id));
  const [firstQuestion, secondQuestion] = created.body.questions;
  assert.ok(Number.isInteger(firstQuestion.id));
  assert.ok(Number.isInteger(secondQuestion.id));
  assert.deepEqual(firstQuestion.options, ["Azul", "Verde"]);
  assert.deepEqual(secondQuestion.accepted_answers, ["Lutécia"]);

  const listedTests = await api("GET", "/api/tests");
  assert.equal(listedTests.status, 200);
  assert.equal(listedTests.body.length, 1);
  assert.equal(listedTests.body[0].id, created.body.id);
  assert.equal(listedTests.body[0].title, "Revisão integrada");
  assert.equal(listedTests.body[0].question_count, 2);
  assert.deepEqual([...listedTests.body[0].question_types].sort(), [
    "multiple_choice",
    "short_answer",
  ]);

  const fetchedTest = await api("GET", `/api/tests/${created.body.id}`);
  assert.equal(fetchedTest.status, 200);
  assert.deepEqual(fetchedTest.body, created.body);

  const unknownQuestion = await api("POST", "/api/attempts", {
    test_id: created.body.id,
    answers: [
      { question_id: firstQuestion.id, answer: "Azul" },
      { question_id: 2_000_000, answer: "Não pertence ao teste" },
    ],
  });
  assert.equal(unknownQuestion.status, 422);
  assert.match(
    unknownQuestion.body.detail,
    /questões que não pertencem ao teste/
  );
  assert.equal(grader.calls.length, 0);
  assert.deepEqual((await api("GET", "/api/attempts")).body, []);

  const createdAttempt = await api("POST", "/api/attempts", {
    test_id: created.body.id,
    duration_seconds: 37,
    answers: [
      { question_id: firstQuestion.id, answer: "  azul\n" },
      { question_id: secondQuestion.id, answer: "REVISAR" },
    ],
  });
  assert.equal(createdAttempt.status, 201);
  assert.equal(createdAttempt.body.test_id, created.body.id);
  assert.equal(createdAttempt.body.duration_seconds, 37);
  assert.equal(createdAttempt.body.score, 1);
  assert.equal(createdAttempt.body.max_score, 2);
  assert.equal(createdAttempt.body.needs_review, true);
  assert.equal(createdAttempt.body.responses.length, 2);
  assert.equal(createdAttempt.body.responses[0].score, 1);
  assert.equal(createdAttempt.body.responses[1].score, 0);
  assert.equal(createdAttempt.body.responses[1].needs_review, true);
  assert.equal(createdAttempt.body.responses[1].manual_override, false);
  assert.equal(
    createdAttempt.body.responses[1].engine,
    "deterministic-fake-grader"
  );
  assert.deepEqual(createdAttempt.body.responses[1].question, secondQuestion);
  assert.equal(grader.calls.length, 2);
  const attemptId = createdAttempt.body.id;
  const reviewResponseId = createdAttempt.body.responses[1].id;

  const fetchedAttempt = await api("GET", `/api/attempts/${attemptId}`);
  assert.equal(fetchedAttempt.status, 200);
  assert.deepEqual(fetchedAttempt.body, createdAttempt.body);

  const listedAttempts = await api("GET", "/api/attempts");
  assert.equal(listedAttempts.status, 200);
  assert.equal(listedAttempts.body.length, 1);
  assert.deepEqual(listedAttempts.body[0], {
    id: attemptId,
    test_id: created.body.id,
    test_title: "Revisão integrada",
    finished_at: createdAttempt.body.finished_at,
    score: 1,
    max_score: 2,
    needs_review: true,
  });

  const invalidOverride = await api(
    "PATCH",
    `/api/responses/${reviewResponseId}`,
    { score: 1.1 }
  );
  assert.equal(invalidOverride.status, 422);
  const missingOverride = await api("PATCH", "/api/responses/2000000", {
    score: 0.5,
  });
  assert.equal(missingOverride.status, 404);

  const overridden = await api("PATCH", `/api/responses/${reviewResponseId}`, {
    score: 0.75,
  });
  assert.equal(overridden.status, 200);
  assert.equal(overridden.body.id, attemptId);
  assert.equal(overridden.body.score, 1.75);
  assert.equal(overridden.body.max_score, 2);
  assert.equal(overridden.body.needs_review, false);
  assert.equal(overridden.body.responses[1].score, 0.75);
  assert.equal(overridden.body.responses[1].needs_review, false);
  assert.equal(overridden.body.responses[1].manual_override, true);
  assert.equal(overridden.body.responses[0].manual_override, false);
  assert.equal(
    grader.calls.length,
    2,
    "Override must not invoke the grader again"
  );

  const persistedOverride = await api("GET", `/api/attempts/${attemptId}`);
  assert.deepEqual(persistedOverride.body, overridden.body);
  const attemptsAfterOverride = await api("GET", "/api/attempts");
  assert.equal(attemptsAfterOverride.body[0].score, 1.75);
  assert.equal(attemptsAfterOverride.body[0].needs_review, false);

  const deleted = await api("DELETE", `/api/tests/${created.body.id}`);
  assert.equal(deleted.status, 204);
  assert.equal(deleted.body, null);
  assert.equal((await api("GET", `/api/tests/${created.body.id}`)).status, 404);
  assert.equal(
    (await api("DELETE", `/api/tests/${created.body.id}`)).status,
    404
  );
  assert.equal((await api("GET", `/api/attempts/${attemptId}`)).status, 404);
  assert.deepEqual((await api("GET", "/api/tests")).body, []);
  assert.deepEqual((await api("GET", "/api/attempts")).body, []);
  assert.equal(
    (await api("PATCH", `/api/responses/${reviewResponseId}`, { score: 1 }))
      .status,
    404
  );
  assert.equal(
    (
      await api("POST", "/api/attempts", {
        test_id: created.body.id,
        answers: [],
      })
    ).status,
    404
  );

  const crossOrigin = await fetch(`${baseUrl}/api/tests`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: "https://evil.example",
    },
    body: JSON.stringify({ title: "X", questions: [] }),
  });
  assert.equal(crossOrigin.status, 403);

  const crossSite = await fetch(`${baseUrl}/api/tests`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "sec-fetch-site": "cross-site",
    },
    body: JSON.stringify({ title: "X", questions: [] }),
  });
  assert.equal(crossSite.status, 403);

  const wrongType = await fetch(`${baseUrl}/api/tests`, {
    method: "POST",
    headers: { "content-type": "text/plain" },
    body: JSON.stringify({ title: "X", questions: [] }),
  });
  assert.equal(wrongType.status, 415);
});

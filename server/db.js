import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

const SCHEMA = `
PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS sources (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  content TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS tests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  source_id INTEGER REFERENCES sources(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  settings_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS questions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  test_id INTEGER NOT NULL REFERENCES tests(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  type TEXT NOT NULL,
  prompt TEXT NOT NULL,
  reference_answer TEXT NOT NULL,
  accepted_answers_json TEXT NOT NULL DEFAULT '[]',
  options_json TEXT NOT NULL DEFAULT '[]',
  rubric_json TEXT NOT NULL DEFAULT '[]',
  source_excerpt TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS attempts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  test_id INTEGER NOT NULL REFERENCES tests(id) ON DELETE CASCADE,
  started_at TEXT NOT NULL,
  finished_at TEXT NOT NULL,
  duration_seconds INTEGER NOT NULL,
  score REAL NOT NULL,
  max_score REAL NOT NULL,
  needs_review INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS responses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  attempt_id INTEGER NOT NULL REFERENCES attempts(id) ON DELETE CASCADE,
  question_id INTEGER NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  answer TEXT NOT NULL,
  score REAL NOT NULL,
  max_score REAL NOT NULL,
  needs_review INTEGER NOT NULL,
  engine TEXT NOT NULL,
  feedback TEXT NOT NULL,
  confidence REAL NOT NULL,
  details_json TEXT NOT NULL,
  manual_override INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_questions_test ON questions(test_id, position);
CREATE INDEX IF NOT EXISTS idx_attempts_test ON attempts(test_id, finished_at);
CREATE INDEX IF NOT EXISTS idx_responses_attempt ON responses(attempt_id);
CREATE TABLE IF NOT EXISTS app_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
`;

function questionFromRow(row) {
  return {
    id: row.id,
    type: row.type,
    prompt: row.prompt,
    reference_answer: row.reference_answer,
    accepted_answers: JSON.parse(row.accepted_answers_json),
    options: JSON.parse(row.options_json),
    rubric: JSON.parse(row.rubric_json),
    source_excerpt: row.source_excerpt,
  };
}

export class Database {
  constructor(filename) {
    if (filename !== ":memory:")
      fs.mkdirSync(path.dirname(filename), { recursive: true });
    this.db = new DatabaseSync(filename);
    this.db.exec("PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;");
    this.db.exec(SCHEMA);
  }

  transaction(callback) {
    this.db.exec("BEGIN IMMEDIATE");
    try {
      const result = callback();
      this.db.exec("COMMIT");
      return result;
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }

  createTest(payload) {
    const id = this.transaction(() => {
      const now = new Date().toISOString();
      let sourceId = null;
      if (payload.source_text) {
        sourceId = this.db
          .prepare("INSERT INTO sources(content, created_at) VALUES (?, ?)")
          .run(payload.source_text, now).lastInsertRowid;
      }
      const testId = this.db
        .prepare(
          "INSERT INTO tests(source_id, title, settings_json, created_at) VALUES (?, ?, ?, ?)"
        )
        .run(
          sourceId,
          payload.title,
          JSON.stringify(payload.settings),
          now
        ).lastInsertRowid;
      const insert = this.db.prepare(`
        INSERT INTO questions(
          test_id, position, type, prompt, reference_answer,
          accepted_answers_json, options_json, rubric_json, source_excerpt
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      payload.questions.forEach((question, position) => {
        insert.run(
          testId,
          position,
          question.type,
          question.prompt,
          question.reference_answer,
          JSON.stringify(question.accepted_answers),
          JSON.stringify(question.options),
          JSON.stringify(question.rubric),
          question.source_excerpt
        );
      });
      return Number(testId);
    });
    return this.getTest(id);
  }

  getTest(id) {
    const row = this.db
      .prepare(
        `
      SELECT tests.*, COALESCE(sources.content, '') AS source_text
      FROM tests LEFT JOIN sources ON sources.id = tests.source_id WHERE tests.id = ?
    `
      )
      .get(id);
    if (!row) return null;
    const questions = this.db
      .prepare("SELECT * FROM questions WHERE test_id = ? ORDER BY position")
      .all(id)
      .map(questionFromRow);
    return {
      id: row.id,
      title: row.title,
      source_text: row.source_text,
      settings: JSON.parse(row.settings_json),
      created_at: row.created_at,
      questions,
    };
  }

  listTests() {
    return this.db
      .prepare(
        `
      SELECT tests.id, tests.title, tests.created_at,
             COUNT(questions.id) AS question_count,
             GROUP_CONCAT(DISTINCT questions.type) AS question_types
      FROM tests JOIN questions ON questions.test_id = tests.id
      GROUP BY tests.id ORDER BY tests.created_at DESC
    `
      )
      .all()
      .map((row) => ({
        id: row.id,
        title: row.title,
        created_at: row.created_at,
        question_count: row.question_count,
        question_types: (row.question_types || "").split(",").filter(Boolean),
      }));
  }

  deleteTest(id) {
    return this.transaction(() => {
      const test = this.db
        .prepare("SELECT source_id FROM tests WHERE id = ?")
        .get(id);
      if (!test) return false;
      this.db.prepare("DELETE FROM tests WHERE id = ?").run(id);
      if (test.source_id) {
        const remaining = this.db
          .prepare("SELECT COUNT(*) AS count FROM tests WHERE source_id = ?")
          .get(test.source_id).count;
        if (!remaining)
          this.db
            .prepare("DELETE FROM sources WHERE id = ?")
            .run(test.source_id);
      }
      return true;
    });
  }

  createAttempt({ testId, durationSeconds, responses }) {
    const id = this.transaction(() => {
      const finished = new Date();
      const started = new Date(finished.getTime() - durationSeconds * 1000);
      const score = responses.reduce(
        (total, response) => total + response.score,
        0
      );
      const maxScore = responses.reduce(
        (total, response) => total + response.max_score,
        0
      );
      const needsReview = responses.some((response) => response.needs_review)
        ? 1
        : 0;
      const attemptId = this.db
        .prepare(
          `
        INSERT INTO attempts(
          test_id, started_at, finished_at, duration_seconds, score, max_score, needs_review
        ) VALUES (?, ?, ?, ?, ?, ?, ?)
      `
        )
        .run(
          testId,
          started.toISOString(),
          finished.toISOString(),
          durationSeconds,
          score,
          maxScore,
          needsReview
        ).lastInsertRowid;
      const insert = this.db.prepare(`
        INSERT INTO responses(
          attempt_id, question_id, answer, score, max_score,
          needs_review, engine, feedback, confidence, details_json
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (const response of responses) {
        insert.run(
          attemptId,
          response.question_id,
          response.answer,
          response.score,
          response.max_score,
          response.needs_review ? 1 : 0,
          response.engine,
          response.feedback,
          response.confidence,
          JSON.stringify(response.details)
        );
      }
      return Number(attemptId);
    });
    return this.getAttempt(id);
  }

  getAttempt(id) {
    const attempt = this.db
      .prepare("SELECT * FROM attempts WHERE id = ?")
      .get(id);
    if (!attempt) return null;
    const test = this.getTest(attempt.test_id);
    if (!test) return null;
    const questions = new Map(
      test.questions.map((question) => [question.id, question])
    );
    const responses = this.db
      .prepare("SELECT * FROM responses WHERE attempt_id = ? ORDER BY id")
      .all(id)
      .map((row) => ({
        id: row.id,
        question_id: row.question_id,
        answer: row.answer,
        score: row.score,
        max_score: row.max_score,
        needs_review: Boolean(row.needs_review),
        engine: row.engine,
        feedback: row.feedback,
        confidence: row.confidence,
        details: JSON.parse(row.details_json),
        question: questions.get(row.question_id),
        manual_override: Boolean(row.manual_override),
      }));
    return {
      id: attempt.id,
      test_id: attempt.test_id,
      started_at: attempt.started_at,
      finished_at: attempt.finished_at,
      duration_seconds: attempt.duration_seconds,
      score: attempt.score,
      max_score: attempt.max_score,
      needs_review: Boolean(attempt.needs_review),
      responses,
    };
  }

  listAttempts() {
    return this.db
      .prepare(
        `
      SELECT attempts.*, tests.title AS test_title
      FROM attempts JOIN tests ON tests.id = attempts.test_id
      ORDER BY attempts.finished_at DESC LIMIT 200
    `
      )
      .all()
      .map((row) => ({
        id: row.id,
        test_id: row.test_id,
        test_title: row.test_title,
        finished_at: row.finished_at,
        score: row.score,
        max_score: row.max_score,
        needs_review: Boolean(row.needs_review),
      }));
  }

  overrideResponse(responseId, score) {
    return this.transaction(() => {
      const response = this.db
        .prepare("SELECT attempt_id FROM responses WHERE id = ?")
        .get(responseId);
      if (!response) return null;
      this.db
        .prepare(
          "UPDATE responses SET score = ?, needs_review = 0, manual_override = 1 WHERE id = ?"
        )
        .run(score, responseId);
      this.db
        .prepare(
          `
        UPDATE attempts SET
          score = (SELECT COALESCE(SUM(score), 0) FROM responses WHERE attempt_id = ?),
          needs_review = (
            SELECT CASE WHEN SUM(needs_review) > 0 THEN 1 ELSE 0 END
            FROM responses WHERE attempt_id = ?
          )
        WHERE id = ?
      `
        )
        .run(response.attempt_id, response.attempt_id, response.attempt_id);
      return response.attempt_id;
    });
  }

  getAppSettings() {
    const rows = this.db.prepare("SELECT key, value FROM app_settings").all();
    const map = {};
    for (const row of rows) map[row.key] = row.value;
    return map;
  }

  setAppSetting(key, value) {
    this.db
      .prepare(
        "INSERT INTO app_settings(key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value"
      )
      .run(String(key), String(value));
  }

  deleteAppSetting(key) {
    this.db.prepare("DELETE FROM app_settings WHERE key = ?").run(String(key));
  }

  close() {
    this.db.close();
  }
}

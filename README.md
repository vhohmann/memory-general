# Memory Boy

A private, local study-test application. It generates memorization and free-response tests from study material, accepts equivalent answers, grades essays against weighted rubrics, and saves attempts in SQLite.

The application lives in `server/` and `static/`.

## Included

- Two raw memory games on the trainers tab, played in a separate right-side stage: long numbers with a 10-second memorization limit, and a nine-tile color sequence (blank white tiles, orange flash) that steps for 400 ms.
- Short-answer, multiple-choice, true/false, and essay questions.
- Two AI creation modes: generate from pasted study material, or from a simple topic prompt using the model's own knowledge.
- Local question generation with structured JSON validation, deduplication, self-refining retries, and difficulty calibration.
- Editable generated questions, manual question creation, and "generate more" to append new AI questions to an existing draft before saving.
- Hybrid short-answer grading: accepted alternatives, conservative typo tolerance, multilingual embeddings, and a local judge for borderline cases.
- Guards against automatically accepting answers with conflicting numbers or negation.
- Essay grading by rubric criterion, with evidence, missing concepts, incorrect claims, confidence, and feedback.
- Manual score overrides; the backend computes all weighted totals.
- Saved tests, attempts, detailed results, JSON export, and optional timers.
- No account, telemetry, external frontend resources, runtime npm packages, or third-party native modules. Ollama is the default AI. OpenAI, Anthropic, Gemini, DeepSeek, and xAI (Grok) are optional.

The backend uses Node.js built-ins: HTTP, SQLite, fetch, and `node:test`.

## Requirements

- **Node.js 22.13 or newer** (Node 24 LTS recommended).
- [Ollama](https://ollama.com/download).
- Enough memory for the selected local model. Models are **not bundled**.

Default models:

| Purpose                      | Default      | Size                                   |
| ---------------------------- | ------------ | -------------------------------------- |
| Generation and essay judging | `qwen2.5:7b` | 7B parameters                          |
| Semantic embeddings          | `bge-m3`     | Separate, much smaller embedding model |

The default quantized 7B model is the practical baseline. If hardware permits, a 12B or 14B multilingual instruct model can improve generation and judging. Do not select a generative model above 16B for this project. Quantized 14B models need substantially more RAM/VRAM than the default; a longer context also increases memory use.

## Quick start on Windows

Open PowerShell in this folder:

```powershell
# Checks Node, starts Ollama if needed, downloads models, and starts Memory Boy.
# The first model download is large and requires internet access.
.\run.ps1 -InstallModels
```

Open **http://127.0.0.1:8000**.

On subsequent runs:

```powershell
.\run.ps1
```

If PowerShell blocks local scripts:

```powershell
powershell -ExecutionPolicy Bypass -File .\run.ps1 -InstallModels
```

### Manual setup

Start Ollama in one terminal:

```powershell
ollama serve
```

In another terminal:

```powershell
ollama pull qwen2.5:7b
ollama pull bge-m3
node server/index.js
```

Running the app requires no `npm install` step (`devDependencies` are only for git pre-commit hooks). After models have been downloaded, inference and normal application use do not require internet access.

## Configuration

Set environment variables before `run.ps1` or `node server/index.js`:

```powershell
$env:MEMORY_BOY_LLM_MODEL = "qwen2.5:14b"
$env:MEMORY_BOY_EMBED_MODEL = "bge-m3"
$env:MEMORY_BOY_OLLAMA_URL = "http://127.0.0.1:11434"
$env:MEMORY_BOY_DB = "C:\path\to\memory-boy.db"
.\run.ps1
```

Optional semantic thresholds:

```powershell
$env:MEMORY_BOY_EMBED_ACCEPT = "0.86"
$env:MEMORY_BOY_EMBED_REVIEW = "0.70"
```

The accept threshold is an initial setting, not a universal guarantee. Similarity distributions vary by model, language, and subject. Build a labelled set of correct, partial, contradictory, and incorrect answers before lowering thresholds.

Optional server settings are `MEMORY_BOY_HOST` (default `127.0.0.1`), `MEMORY_BOY_PORT` (default `8000`), and `MEMORY_BOY_MODEL_TIMEOUT` (seconds, default `300`). Keep the host on loopback unless you understand the security implications of exposing study data and grading controls to a network.

## How grading works

### Multiple choice and true/false

These are deterministic: the selected option is compared with the stored answer.

### Short answers

1. Blank answers receive zero.
2. Normalized reference/accepted alternatives and safe typos are accepted locally.
3. The answer and references are embedded with the configured local embedding model.
4. Very high cosine similarity can accept a paraphrase only when numeric and negation guards pass.
5. Borderline similarity—or high similarity with a critical-value mismatch—is checked by the local LLM judge.
6. If the necessary model is unavailable, the answer is marked **review required** rather than treating lexical overlap as proof of correctness.

Embedding similarity alone is not logical equivalence. Adding “not” can leave sentences similar while reversing the answer. Guards and the judge reduce, but cannot eliminate, grading errors.

### Essays

The local judge receives the question, source excerpt, reference answer, rubric, and student answer. It returns a score and evidence for each criterion. JavaScript computes the weighted score; an overall score supplied by the model is never trusted. Low-confidence results are flagged for review.

A failed essay-judge call produces a provisional zero with **review required**. This avoids presenting an ungraded response as a verified failing grade. Use the manual override to set the actual score.

All AI output can be wrong. Review important assessments and keep the source material available.

## Data and privacy

- Tests and attempts are stored in `data/memory-boy.db` by default. That file is gitignored.
- Ollama is the default and stays on this computer. Its URL defaults to loopback.
- A remote provider is optional. Study text sent for generation or grading goes to that provider's API. Tests and attempts stay in the local database.
- API keys come from environment variables or the local database. The HTTP API never returns the full key.
- The frontend uses no external fonts, analytics, packages, or CDNs; Open Sans is self-hosted in `static/fonts/` and animation runs on the self-hosted `vendor/motion.js`.
- Exporting a test downloads its JSON representation through the browser.
- Deleting a test deletes its questions, attempts, responses, and unshared source text.

The source limit is 100,000 characters. For long sources, generation selects passages distributed through the text and displays a warning. For controlled coverage, create a separate test per chapter. The first version accepts pasted text; PDF/DOCX ingestion is not yet included.

## Development and verification

```powershell
npm test          # Offline tests; no Ollama/model required
npm run check     # JavaScript syntax checks
npm start         # Start the application
```

The test suite uses fake model services and an in-memory SQLite database. Model integration still needs a manual smoke test with the models you choose.

```text
server/
  index.js        Process startup and graceful shutdown
  app.js          HTTP API, routing, errors, and static files
  generation.js   Grounded and topic-prompt structured question generation
  grading.js      Hybrid short-answer and rubric essay grading
  ollama.js       Local chat and embedding client
  validation.js   Request/question validation and normalization
  db.js           Built-in SQLite persistence
  text.js         Normalization, typo and critical-value checks
static/
  index.html      Portuguese interface
  styles.css      Responsive light/dark styling
  app.js          Frontend state and API integration
  digit-span.js   Pure helpers for the number-memory trainer
  color-sequence.js Pure helpers for the color-sequence trainer
test/             Offline node:test suites
```

### Main API routes

- `GET /api/health`
- `POST /api/generate` — either `{ "source_text": "…", … }` (questions grounded in the material) or `{ "mode": "prompt", "prompt": "…", … }` (questions from the model's knowledge, written in the prompt's language). Both accept `exclude_prompts` to avoid duplicating existing draft questions.
- `GET|POST /api/tests`
- `GET|DELETE /api/tests/:id`
- `GET|POST /api/attempts`
- `GET /api/attempts/:id`
- `PATCH /api/responses/:id` with `{ "score": 0.0 }` through `{ "score": 1.0 }`

## Troubleshooting

**The header says Ollama is unavailable**

```powershell
ollama serve
```

**Ollama is running, but a model is marked missing**

```powershell
ollama list
ollama pull qwen2.5:7b
ollama pull bge-m3
```

If you use another model, its configured name must match `ollama list`.

**Generation returns fewer questions than requested**

This is intentional when candidates fail schema, evidence, or duplication checks. The generator now retries up to three times and feeds each rejection reason back to the model, but very short or thin material still limits the output. Edit the draft, add manual questions, use "Generate more questions", split material by chapter, or try a stronger model within the 16B limit.

**The model stops or takes too long**

Large tests and essays can take several minutes on CPU. Generate fewer questions per batch, use a quantized 7B model, close other model applications, or increase `MEMORY_BOY_MODEL_TIMEOUT`.

**Node cannot find `node:sqlite`**

Upgrade to Node.js 22.13 or newer. The backend deliberately uses the built-in module so installation does not depend on native npm packages.

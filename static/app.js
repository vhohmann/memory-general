import { attachmentRejection, attachmentText } from "./study-file.js";
import {
  clampSequenceLength,
  COLOR_FLASH_MS,
  COLOR_GAP_MS,
  COLOR_MAX,
  extendColorSequence,
  generateColorSequence,
  recommendedSequenceLength,
  sequenceLabel,
  sequencesMatch,
} from "./color-sequence.js";
import {
  answersMatch,
  clampLength,
  countdownProgress,
  countdownSeconds,
  DIGIT_MAX,
  generateSequence,
  MEMORIZE_SECONDS,
  recommendedLength,
} from "./digit-span.js";

(() => {
  "use strict";

  document.documentElement.classList.add("js");

  const QUESTION_TYPES = [
    "short_answer",
    "multiple_choice",
    "true_false",
    "essay",
  ];
  const OLLAMA_DOWNLOAD = "https://ollama.com/download";
  const DIGIT_LOSS_KEY = "memory-boy-digit-loss";
  const COLOR_LOSS_KEY = "memory-boy-color-loss";
  const PHRASES = [
    ["skip", "Pular para o conteúdo", "Skip to content"],
    ["brand.tagline", "Estudo com IA local", "Study with local AI"],
    ["beta.label", "Fase de testes", "Testing phase"],
    [
      "beta.body",
      "Versão experimental: geração, correção e interface podem falhar ou mudar.",
      "Experimental build: generation, grading, and the interface may fail or change.",
    ],
    ["nav.label", "Navegação principal", "Main navigation"],
    ["tab.trainers", "Raw Memory Trainers", "Raw Memory Trainers"],
    ["tab.create", "Criar teste", "Create test"],
    ["tab.tests", "Meus testes", "My tests"],
    ["tab.results", "Resultados", "Results"],
    ["health.panel", "Status da IA local", "Local AI status"],
    ["health.refresh", "Verificar novamente", "Check again"],
    ["health.summaryChecking", "Verificando IA local…", "Checking local AI…"],
    ["health.summaryDown", "IA local indisponível", "Local AI unavailable"],
    ["health.summaryReady", "IA local pronta", "Local AI ready"],
    [
      "health.summaryAttention",
      "IA precisa de atenção",
      "Local AI needs attention",
    ],
    [
      "health.consulting",
      "Consultando o Ollama e os modelos configurados…",
      "Checking Ollama and the configured models…",
    ],
    [
      "health.modelsOn",
      "Modelos locais configurados",
      "Local models configured",
    ],
    ["health.modelsOff", "Como ativar a IA local", "How to turn on local AI"],
    [
      "health.unnamedText",
      "modelo de linguagem não configurado",
      "no language model configured",
    ],
    [
      "health.unnamedEmbed",
      "modelo de embeddings não configurado",
      "no embedding model configured",
    ],
    ["health.modelText", "Texto: {model} · {state}", "Text: {model} · {state}"],
    [
      "health.modelEmbed",
      "Embeddings: {model} · {state}",
      "Embeddings: {model} · {state}",
    ],
    ["health.installed", "instalado", "installed"],
    ["health.missing", "ausente", "missing"],
    [
      "health.installedList",
      "Instalados no Ollama: {list}",
      "Installed in Ollama: {list}",
    ],
    [
      "health.openOllama",
      "Abra o Ollama ou inicie o serviço local antes de gerar e corrigir com IA.",
      "Open Ollama or start the local service before generating and grading with AI.",
    ],
    ["health.serveBefore", "No terminal, execute ", "In a terminal, run "],
    ["health.serveAfter", ".", "."],
    [
      "health.installText",
      "Instale o modelo de texto: ",
      "Install the text model: ",
    ],
    [
      "health.installEmbed",
      "Instale os embeddings: ",
      "Install the embeddings: ",
    ],
    [
      "health.after",
      "Depois, toque em “Verificar novamente”. Você ainda pode criar questões manuais e consultar testes já salvos.",
      "Then choose “Check again”. You can still write questions yourself and open tests you already saved.",
    ],
    [
      "health.readyBody",
      "Tudo certo para gerar questões e corrigir respostas sem enviar seu material para serviços externos.",
      "Ready to generate questions and grade answers without sending your material to an external service.",
    ],
    ["health.checkingBusy", "Verificando…", "Checking…"],
    ["health.setup", "Instalar a IA local", "Install local AI"],
    [
      "health.setup.download",
      "Instale esse aplicativo, reabra o Memory Boy e pressione o botão de novo.",
      "Install that app, reopen Memory Boy, then press the button again.",
    ],
    [
      "health.setup.started",
      "O download está em andamento.",
      "The download is in progress.",
    ],
    [
      "health.setup.progress",
      "Baixando modelos… {percent}%",
      "Downloading models… {percent}%",
    ],
    [
      "health.setup.failed",
      "A instalação parou antes de terminar.",
      "The install stopped before it finished.",
    ],
    ["health.phase.starting", "Começando", "Starting"],
    [
      "health.phase.pulling manifest",
      "Baixando a lista",
      "Downloading the list",
    ],
    ["health.phase.downloading", "Baixando", "Downloading"],
    [
      "health.phase.verifying sha256 digest",
      "Conferindo o arquivo",
      "Checking the file",
    ],
    ["health.phase.writing manifest", "Salvando", "Saving"],
    ["health.phase.success", "Pronto", "Ready"],
    [
      "health.setup.ready",
      "Os modelos configurados já estão instalados.",
      "The configured models are already installed.",
    ],
    ["health.setup.busy", "Instalando…", "Installing…"],
    ["health.remoteReady", "{provider}: {model}", "{provider}: {model}"],
    [
      "health.remoteNeedsKey",
      "{provider}: falta chave",
      "{provider}: key missing",
    ],
    [
      "health.remoteHeading",
      "API externa ativa ({provider})",
      "External API active ({provider})",
    ],
    [
      "health.remoteBody",
      "Geração e correção por IA usam {provider} ({model}). Testes e resultados continuam salvos neste computador.",
      "AI generation and grading use {provider} ({model}). Tests and results stay saved on this computer.",
    ],
    [
      "health.remoteNoKeyBody",
      "Informe a chave de API de {provider} abaixo ou defina a variável de ambiente correspondente no servidor.",
      "Enter the {provider} API key below or set the corresponding environment variable on the server.",
    ],
    ["ai.title", "Provedor e modelo de IA", "AI provider and model"],
    ["ai.provider", "Provedor", "Provider"],
    ["ai.model", "Modelo", "Model"],
    ["ai.apiKey", "Chave de API", "API key"],
    [
      "ai.apiKeyPh",
      "Cole a chave para salvar ou atualizar",
      "Paste key to save or update",
    ],
    ["ai.save", "Salvar provedor", "Save provider"],
    ["ai.saving", "Salvando…", "Saving…"],
    ["ai.saved", "Configuração de IA atualizada.", "AI settings updated."],
    ["ai.clearKey", "Remover chave salva", "Remove saved key"],
    ["ai.keyCleared", "Chave salva removida.", "Saved key removed."],
    [
      "ai.keySaved",
      "Chave salva neste computador ({hint}). Deixe em branco para manter.",
      "Key saved on this computer ({hint}). Leave blank to keep it.",
    ],
    [
      "ai.keyEnv",
      "Usando chave da variável de ambiente ({hint}). Salvar uma nova aqui sobrescreve.",
      "Using key from environment variable ({hint}). Saving one here overrides it.",
    ],
    [
      "ai.keyNone",
      "Nenhuma chave configurada para este provedor.",
      "No key configured for this provider.",
    ],
    [
      "ai.privacyLocal",
      "Com Ollama, o texto de estudo e as respostas permanecem apenas neste computador.",
      "With Ollama, study material and answers stay on this computer.",
    ],
    [
      "ai.privacyRemote",
      "Atenção: com {provider}, os textos enviados para gerar ou corrigir questões vão para a API desse provedor. A chave fica salva apenas no banco local.",
      "Note: with {provider}, text sent to generate or grade questions is sent to that provider's API. Your key is stored only in the local database.",
    ],
    ["intro.eyebrow", "Prática neste computador", "Practice on this computer"],
    [
      "intro.title",
      "Gere um teste a partir do seu material.",
      "Generate a test from your material.",
    ],
    [
      "intro.lede",
      "Cole o seu material ou descreva um tema, escolha o formato e revise o rascunho antes de salvar. A correção roda na IA local.",
      "Paste your material or describe a topic, choose the format, and review the draft before saving. Grading runs on the local AI.",
    ],
    ["intro.local", "Neste computador", "On this computer"],
    ["create.title", "Monte seu teste", "Build your test"],
    [
      "create.sub",
      "Comece com um conteúdo que você quer fixar.",
      "Start with something you want to remember.",
    ],
    ["mode.group", "Como criar o teste", "How to create the test"],
    ["mode.material", "Com meu material", "From my material"],
    ["mode.prompt", "Com um tema (IA)", "From a topic (AI)"],
    ["mode.manual", "Escrever eu mesmo", "Write it myself"],
    ["field.title", "Título do teste", "Test title"],
    [
      "field.titlePh",
      "Ex.: Fotossíntese, revisão para a prova",
      "E.g. Photosynthesis, exam review",
    ],
    ["source.label", "Material de estudo", "Study material"],
    [
      "source.placeholder",
      "Cole aqui o texto, o resumo ou as anotações.",
      "Paste the text, summary, or notes here.",
    ],
    [
      "source.hint",
      "O material é enviado apenas ao servidor local do Memory Boy.",
      "The material is sent only to the Memory Boy server on this computer.",
    ],
    ["prompt.label", "Tema ou instrução", "Topic or instruction"],
    [
      "prompt.placeholder",
      "Ex.: Causas da Revolução Francesa, células para o 9º ano…",
      "E.g. Causes of the French Revolution, cells for 9th grade…",
    ],
    [
      "prompt.hint",
      "A IA cria as questões com o próprio conhecimento, no idioma do seu pedido. Revise tudo antes de salvar.",
      "The AI writes the questions from its own knowledge, in the language of your request. Review everything before saving.",
    ],
    ["source.count", "{n} caracteres", "{n} characters"],
    ["attach.button", "Anexar texto", "Attach text"],
    [
      "attach.badType",
      "Anexe um arquivo .txt ou .md.",
      "Attach a .txt or .md file.",
    ],
    [
      "attach.tooBig",
      "O arquivo passa de 1 MB.",
      "The file is larger than 1 MB.",
    ],
    ["attach.empty", "O arquivo não tem texto.", "The file has no text."],
    [
      "attach.tooLong",
      "O texto passa de 100.000 caracteres.",
      "The text is longer than 100,000 characters.",
    ],
    [
      "attach.binary",
      "O arquivo não é texto simples.",
      "The file is not plain text.",
    ],
    [
      "attach.readFailed",
      "Não foi possível ler o arquivo.",
      "The file could not be read.",
    ],
    [
      "attach.replaceTitle",
      "Substituir o material atual?",
      "Replace the current material?",
    ],
    [
      "attach.replaceMessage",
      "O texto do arquivo vai substituir o que está na caixa de estudo.",
      "The file text will replace what is in the study box.",
    ],
    ["attach.replaceConfirm", "Substituir material", "Replace material"],
    ["types.legend", "Tipos de questão", "Question types"],
    ["type.short_answer", "Memorização", "Recall"],
    [
      "type.short_answerHint",
      "Resposta curta, com os conceitos centrais",
      "Short answer, with the central ideas",
    ],
    ["type.multiple_choice", "Múltipla escolha", "Multiple choice"],
    ["type.true_false", "Verdadeiro ou falso", "True or false"],
    ["type.true_falseHint", "Afirmações rápidas", "Quick statements"],
    ["type.essay", "Dissertativa", "Essay"],
    [
      "type.essayHint",
      "Explique com suas palavras",
      "Explain it in your own words",
    ],
    [
      "type.multiple_choiceHint",
      "Alternativas para reconhecer",
      "Choices to recognize",
    ],
    ["type.fallback", "Questão", "Question"],
    [
      "types.error",
      "Selecione pelo menos um tipo de questão.",
      "Select at least one question type.",
    ],
    ["count.label", "Quantidade", "Count"],
    ["count.3", "3 questões", "3 questions"],
    ["count.5", "5 questões", "5 questions"],
    ["count.8", "8 questões", "8 questions"],
    ["count.10", "10 questões", "10 questions"],
    ["count.15", "15 questões", "15 questions"],
    ["count.20", "20 questões", "20 questions"],
    ["difficulty.label", "Dificuldade", "Difficulty"],
    ["difficulty.facil", "Fácil", "Easy"],
    ["difficulty.medio", "Média", "Medium"],
    ["difficulty.dificil", "Difícil", "Hard"],
    ["difficulty.custom", "Personalizada", "Custom"],
    ["generate.submit", "Gerar rascunho com IA", "Generate draft with AI"],
    ["generate.example", "Usar exemplo", "Use example"],
    [
      "generate.progressTitle",
      "Criando suas questões…",
      "Creating your questions…",
    ],
    [
      "generate.progressBody",
      "A IA local está lendo o material. Isso pode levar alguns instantes.",
      "The local AI is reading the material. This can take a moment.",
    ],
    [
      "generate.replaceTitle",
      "Substituir o rascunho atual?",
      "Replace the current draft?",
    ],
    [
      "generate.replaceMessage",
      "Gerar um novo rascunho substituirá as questões e edições que ainda não foram salvas.",
      "Generating a new draft will replace questions and edits that have not been saved.",
    ],
    ["generate.replaceConfirm", "Gerar novo rascunho", "Generate new draft"],
    [
      "generate.none",
      "A IA não retornou questões. Ajuste o material ou tente novamente.",
      "The AI returned no questions. Adjust the material or try again.",
    ],
    [
      "generate.createdOne",
      "{n} questão criada. Revise o rascunho antes de salvar.",
      "{n} question created. Review the draft before saving.",
    ],
    [
      "generate.createdMany",
      "{n} questões criadas. Revise o rascunho antes de salvar.",
      "{n} questions created. Review the draft before saving.",
    ],
    [
      "generate.addedOne",
      "{n} questão adicionada ao rascunho.",
      "{n} question added to the draft.",
    ],
    [
      "generate.addedMany",
      "{n} questões adicionadas ao rascunho.",
      "{n} questions added to the draft.",
    ],
    [
      "generate.moreBusy",
      "Buscando mais questões…",
      "Fetching more questions…",
    ],
    [
      "example.title",
      "Fotossíntese, revisão essencial",
      "Photosynthesis, essential review",
    ],
    [
      "example.loaded",
      "Exemplo carregado. Agora você pode gerar o rascunho.",
      "Example loaded. You can generate the draft now.",
    ],
    ["aside.label", "Como funciona", "How it works"],
    [
      "aside.title",
      "A correção entende o sentido",
      "Grading understands the meaning",
    ],
    [
      "aside.body",
      "A resposta não precisa repetir o texto. O Memory Boy compara o significado e mostra o que falta.",
      "The answer does not have to repeat the text. Memory Boy compares the meaning and shows what is missing.",
    ],
    ["aside.paraTitle", "Paráfrases contam.", "Paraphrases count."],
    [
      "aside.paraBody",
      "Sinônimos e outras formulações podem ser aceitos.",
      "Synonyms and other wording can be accepted.",
    ],
    ["aside.numTitle", "Números e negações.", "Numbers and negations."],
    [
      "aside.numBody",
      "Valores críticos passam por uma checagem extra.",
      "Critical values get an extra check.",
    ],
    ["aside.reviewTitle", "Você revisa a nota.", "You review the score."],
    [
      "aside.reviewBody",
      "Dissertativas incertas ficam marcadas para ajuste manual.",
      "Uncertain essays are marked for a manual adjustment.",
    ],
    [
      "manual.prefer",
      "Prefere escrever as questões?",
      "Prefer to write the questions?",
    ],
    [
      "manual.preferBody",
      "Adicione uma no rascunho abaixo, com ou sem a IA.",
      "Add one in the draft below, with or without the AI.",
    ],
    ["draft.eyebrow", "Revise antes de salvar", "Review before saving"],
    ["draft.title", "Rascunho do teste", "Test draft"],
    [
      "draft.kept",
      "Suas edições ficam somente neste rascunho até você salvar.",
      "Your edits stay in this draft until you save.",
    ],
    [
      "draft.emptyWaiting",
      "Seu próximo teste começa aqui",
      "Your next test starts here",
    ],
    [
      "draft.emptyNone",
      "O rascunho está sem questões",
      "The draft has no questions",
    ],
    [
      "draft.emptyBody",
      "Gere um rascunho com IA ou escolha um tipo acima e adicione sua primeira questão manual.",
      "Generate a draft with AI, or pick a type above and add your first question.",
    ],
    [
      "draft.statusOne",
      "{n} questão editável{engine}. Ainda não salvo.",
      "{n} editable question{engine}. Not saved yet.",
    ],
    [
      "draft.statusMany",
      "{n} questões editáveis{engine}. Ainda não salvo.",
      "{n} editable questions{engine}. Not saved yet.",
    ],
    [
      "draft.warnings",
      "A IA trouxe alguns avisos:",
      "The AI included some warnings:",
    ],
    ["manual.typeAria", "Tipo da questão manual", "Manual question type"],
    ["manual.add", "Adicionar questão", "Add question"],
    ["draft.addMore", "Gerar mais questões", "Generate more questions"],
    ["draft.save", "Salvar teste", "Save test"],
    ["draft.saving", "Salvando…", "Saving…"],
    ["editor.delete", "Excluir", "Delete"],
    ["editor.prompt", "Enunciado", "Prompt"],
    [
      "editor.promptPh",
      "Escreva o enunciado da questão",
      "Write the question prompt",
    ],
    ["editor.reference", "Resposta de referência", "Reference answer"],
    [
      "editor.referencePh",
      "Informe a resposta correta",
      "Enter the correct answer",
    ],
    [
      "editor.essayPh",
      "Descreva uma resposta completa esperada",
      "Describe a complete expected answer",
    ],
    [
      "editor.essayHint",
      "Serve como guia junto com a rubrica.",
      "Used as a guide together with the rubric.",
    ],
    ["editor.accepted", "Respostas aceitas", "Accepted answers"],
    [
      "editor.acceptedPh",
      "Ex.: Camberra\nEx.: cidade de Camberra",
      "E.g. Canberra\nE.g. city of Canberra",
    ],
    [
      "editor.acceptedHint",
      "Uma alternativa por linha. Paráfrases ainda podem ser reconhecidas pelos embeddings.",
      "One alternative per line. Paraphrases can still be recognized by the embeddings.",
    ],
    ["editor.options", "Alternativas", "Choices"],
    ["editor.optionsPh", "Uma alternativa por linha", "One choice per line"],
    [
      "editor.optionsHint",
      "Uma por linha. A resposta de referência deve coincidir com a alternativa correta.",
      "One per line. The reference answer must match the correct choice.",
    ],
    [
      "editor.tfHint",
      "A resposta salva continua Verdadeiro ou Falso para a correção funcionar.",
      "The saved answer stays Verdadeiro or Falso so grading keeps working.",
    ],
    [
      "editor.tfChoices",
      "Verdadeiro ou Falso. Use a resposta de referência para indicar a correta.",
      "True or false. Use the reference answer to mark the correct one.",
    ],
    ["editor.sourceSummary", "Trecho de origem", "Source excerpt"],
    ["editor.source", "Contexto da questão", "Question context"],
    [
      "editor.sourcePh",
      "Trecho do material que fundamenta esta questão (opcional)",
      "Passage from the material that supports this question (optional)",
    ],
    ["rubric.summary", "Rubrica de correção ({n})", "Grading rubric ({n})"],
    [
      "rubric.hint",
      "Critérios ajudam a IA a atribuir crédito parcial e explicar a nota. Os pesos podem ser proporcionais ou somar 1.",
      "Criteria help the AI give partial credit and explain the score. Weights can be proportional or add up to 1.",
    ],
    ["rubric.name", "Critério", "Criterion"],
    ["rubric.description", "Descrição", "Description"],
    ["rubric.weight", "Peso", "Weight"],
    ["rubric.remove", "Remover critério {n}", "Remove criterion {n}"],
    ["rubric.add", "+ Adicionar critério", "+ Add criterion"],
    ["rubric.newName", "Novo critério", "New criterion"],
    [
      "rubric.newDescription",
      "Descreva o que deve ser observado na resposta.",
      "Describe what the answer should show.",
    ],
    [
      "rubric.empty",
      "Deixe a rubrica vazia para usar a correção geral.",
      "Leave the rubric empty to use general grading.",
    ],
    ["rubric.mastery", "Domínio do conteúdo", "Content mastery"],
    [
      "rubric.masteryBody",
      "Explica os conceitos centrais com precisão e inclui as relações importantes.",
      "Explains the central ideas accurately and includes the important relationships.",
    ],
    ["rubric.clarity", "Clareza e coerência", "Clarity and coherence"],
    [
      "rubric.clarityBody",
      "Organiza a resposta de forma clara, coerente e compreensível.",
      "Organizes the answer in a clear, coherent, and understandable way.",
    ],
    [
      "validate.title",
      "Dê um título ao teste antes de salvar.",
      "Give the test a title before saving.",
    ],
    [
      "validate.needOne",
      "Adicione pelo menos uma questão antes de salvar.",
      "Add at least one question before saving.",
    ],
    [
      "validate.prompt",
      "Preencha o enunciado da questão {n}.",
      "Fill in the prompt for question {n}.",
    ],
    [
      "validate.reference",
      "Preencha a resposta de referência da questão {n}.",
      "Fill in the reference answer for question {n}.",
    ],
    [
      "validate.choices",
      "A questão {n} precisa de pelo menos duas alternativas.",
      "Question {n} needs at least two choices.",
    ],
    ["save.done", "Teste salvo em Meus testes.", "Test saved in My tests."],
    ["toast.close", "Fechar mensagem", "Dismiss message"],
    [
      "api.offline",
      "Não foi possível conectar ao Memory Boy. Verifique se o servidor local está ativo.",
      "Could not connect to Memory Boy. Check that the local server is running.",
    ],
    [
      "api.invalid",
      "O servidor retornou uma resposta inválida.",
      "The server returned an invalid response.",
    ],
    [
      "api.failed",
      "Não foi possível concluir a solicitação (erro {status}).",
      "The request could not be completed (error {status}).",
    ],
    ["confirm.cancel", "Cancelar", "Cancel"],
    ["confirm.confirm", "Confirmar", "Confirm"],
    ["confirm.title", "Confirmar ação", "Confirm action"],
    [
      "nav.grading",
      "Aguarde a correção terminar antes de sair do teste.",
      "Wait for grading to finish before leaving the test.",
    ],
    ["nav.leaveTitle", "Sair do teste?", "Leave the test?"],
    [
      "nav.leaveMessage",
      "As respostas desta tentativa ainda não foram enviadas e serão perdidas.",
      "The answers in this attempt have not been submitted and will be lost.",
    ],
    ["nav.leaveConfirm", "Sair do teste", "Leave the test"],
    ["date.missing", "Data não informada", "Date unavailable"],
    ["tests.eyebrow", "Sua biblioteca", "Your library"],
    ["tests.heading", "Meus testes", "My tests"],
    [
      "tests.intro",
      "Retome um conteúdo, pratique novamente ou leve as questões em JSON.",
      "Reopen a topic, practice again, or take the questions as JSON.",
    ],
    ["action.refresh", "Atualizar", "Refresh"],
    ["tests.loading", "Carregando seus testes…", "Loading your tests…"],
    ["error.title", "Não foi possível carregar", "Could not load"],
    ["error.retry", "Tentar novamente", "Try again"],
    ["tests.noneTitle", "Nenhum teste salvo ainda", "No saved tests yet"],
    [
      "tests.noneBody",
      "Crie um rascunho com IA ou adicione questões manualmente. Depois de salvar, ele aparecerá aqui.",
      "Create a draft with AI or add questions yourself. After you save, it shows up here.",
    ],
    ["tests.first", "Criar meu primeiro teste", "Create my first test"],
    ["tests.start", "Iniciar teste", "Start test"],
    ["tests.export", "Exportar JSON", "Export JSON"],
    ["tests.exporting", "Exportando…", "Exporting…"],
    ["tests.delete", "Excluir", "Delete"],
    ["tests.untitled", "Teste sem título", "Untitled test"],
    ["tests.count", "{n} questões", "{n} questions"],
    ["tests.exported", "Arquivo JSON exportado.", "JSON file exported."],
    ["tests.deleteTitle", "Excluir este teste?", "Delete this test?"],
    [
      "tests.deleteMessage",
      "“{title}” será excluído permanentemente. Os resultados já registrados podem deixar de ficar disponíveis.",
      "“{title}” will be deleted permanently. Results already recorded may no longer be available.",
    ],
    ["tests.deleteConfirm", "Excluir teste", "Delete test"],
    ["tests.deleted", "Teste excluído.", "Test deleted."],
    ["tests.opening", "Abrindo…", "Opening…"],
    [
      "tests.emptyTest",
      "Este teste não possui questões.",
      "This test has no questions.",
    ],
    [
      "tests.badIds",
      "O teste contém questões sem identificador válido. Salve-o novamente antes de iniciar.",
      "The test has questions without a valid id. Save it again before starting.",
    ],
    ["runner.region", "Realização do teste", "Taking the test"],
    ["runner.back", "Voltar para Meus testes", "Back to My tests"],
    ["runner.none", "Sem limite", "No limit"],
    ["runner.min3", "3 minutos", "3 minutes"],
    ["runner.min5", "5 minutos", "5 minutes"],
    ["runner.min10", "10 minutos", "10 minutes"],
    ["runner.start", "Começar teste", "Start test"],
    ["runner.prep", "Preparar teste", "Prepare test"],
    [
      "runner.intro",
      "Todas as questões aparecem de uma vez. Responda no seu ritmo e envie tudo para a correção local no final.",
      "Every question appears at once. Answer at your own pace and send them all for local grading at the end.",
    ],
    ["runner.questions", "questões", "questions"],
    ["runner.difficulty", "dificuldade", "difficulty"],
    ["runner.gradingLabel", "correção", "grading"],
    ["runner.localAi", "IA local", "Local AI"],
    ["runner.time", "Tempo do teste", "Test time"],
    [
      "runner.timeHint",
      "Com limite, o teste é enviado automaticamente quando o tempo termina.",
      "With a limit, the test is submitted automatically when time runs out.",
    ],
    [
      "runner.essayNote",
      "Nas dissertativas, respostas incertas poderão ser revisadas depois da correção.",
      "For essays, uncertain answers can be reviewed after grading.",
    ],
    [
      "runner.waitLeave",
      "Aguarde a correção terminar antes de sair.",
      "Wait for grading to finish before leaving.",
    ],
    [
      "runner.abandonTitle",
      "Abandonar esta tentativa?",
      "Abandon this attempt?",
    ],
    [
      "runner.abandonMessage",
      "Suas respostas ainda não foram enviadas e serão perdidas.",
      "Your answers have not been submitted and will be lost.",
    ],
    ["runner.abandonConfirm", "Abandonar teste", "Abandon test"],
    ["runner.essayAria", "Sua resposta dissertativa", "Your essay answer"],
    [
      "runner.essayPh",
      "Desenvolva sua resposta com suas palavras…",
      "Develop your answer in your own words…",
    ],
    ["runner.shortAria", "Sua resposta", "Your answer"],
    ["runner.shortPh", "Digite sua resposta", "Type your answer"],
    ["runner.choiceAria", "Escolha uma alternativa", "Choose one option"],
    [
      "runner.noChoices",
      "Esta questão não possui alternativas cadastradas.",
      "This question has no choices.",
    ],
    ["runner.exit", "Sair do teste", "Leave the test"],
    ["runner.progressAria", "Questões respondidas", "Questions answered"],
    ["runner.timeLeft", "tempo restante", "time left"],
    ["runner.timeSpent", "tempo decorrido", "time elapsed"],
    ["runner.deliver", "Entregar teste", "Submit test"],
    ["runner.grading", "Corrigindo…", "Grading…"],
    [
      "runner.gradingNote",
      " A IA local está comparando conceitos e preparando o feedback. Não feche esta página.",
      " The local AI is comparing ideas and preparing feedback. Do not close this page.",
    ],
    [
      "runner.gradingTitle",
      "Corrigindo suas respostas…",
      "Grading your answers…",
    ],
    [
      "runner.send",
      "Enviar respostas para correção",
      "Send answers for grading",
    ],
    ["runner.gradingLong", "Corrigindo com IA…", "Grading with AI…"],
    [
      "runner.allDone",
      "Tudo respondido. Confira e envie quando estiver pronto.",
      "Everything is answered. Check it and send when you are ready.",
    ],
    [
      "runner.leftOne",
      "{n} questão ainda está sem resposta.",
      "{n} question is still unanswered.",
    ],
    [
      "runner.leftMany",
      "{n} questões ainda estão sem resposta.",
      "{n} questions are still unanswered.",
    ],
    [
      "runner.willReview",
      "Você poderá revisar as respostas antes de confirmar a entrega.",
      "You can review the answers before confirming submission.",
    ],
    ["runner.marked", "Respondida", "Answered"],
    [
      "runner.progress",
      "{answered} de {total} respondidas",
      "{answered} of {total} answered",
    ],
    ["runner.timerLeft", "{time} restantes", "{time} left"],
    ["runner.timerSpent", "{time} decorridos", "{time} elapsed"],
    [
      "runner.blankTitle",
      "Entregar com respostas em branco?",
      "Submit with blank answers?",
    ],
    [
      "runner.blankOne",
      "{n} questão está sem resposta. Ela será enviada em branco para a correção.",
      "{n} question is unanswered. It will be sent blank for grading.",
    ],
    [
      "runner.blankMany",
      "{n} questões estão sem resposta. Elas serão enviadas em branco para a correção.",
      "{n} questions are unanswered. They will be sent blank for grading.",
    ],
    ["runner.blankConfirm", "Entregar mesmo assim", "Submit anyway"],
    [
      "runner.corrected",
      "Teste corrigido. O feedback está pronto.",
      "Test graded. The feedback is ready.",
    ],
    [
      "runner.kept",
      "{message} Suas respostas continuam aqui; tente enviar novamente.",
      "{message} Your answers are still here; try sending again.",
    ],
    [
      "attempts.loading",
      "Carregando seus resultados…",
      "Loading your results…",
    ],
    ["attempts.choose", "Escolher um teste", "Choose a test"],
    [
      "attempts.emptyTitle",
      "Seus resultados aparecerão aqui",
      "Your results will show up here",
    ],
    [
      "attempts.emptyBody",
      "Conclua um teste para receber uma nota, feedback detalhado e sugestões do que revisar.",
      "Finish a test to get a score, detailed feedback, and suggestions for what to review.",
    ],
    ["attempts.open", "Ver correção", "View grading"],
    ["attempts.percent", "{n}% de aproveitamento", "{n}% score"],
    ["attempts.review", "Revisão sugerida", "Review suggested"],
    ["attempts.done", "Corrigido", "Graded"],
    ["attempts.fallback", "Teste #{id}", "Test #{id}"],
    ["results.eyebrow", "Acompanhe sua evolução", "Follow your progress"],
    ["results.heading", "Resultados", "Results"],
    [
      "results.intro",
      "Veja as tentativas, leia cada correção e ajuste a nota quando precisar.",
      "See the attempts, read each grade, and adjust the score when you need to.",
    ],
    ["result.region", "Resultado detalhado", "Detailed result"],
    ["result.backResults", "Voltar para Resultados", "Back to Results"],
    ["result.backTests", "Voltar para Meus testes", "Back to My tests"],
    ["result.retry", "Refazer teste", "Retake test"],
    ["result.back", "Voltar", "Back"],
    ["result.rate", "aproveitamento", "score"],
    ["result.eyebrow", "Resultado da tentativa", "Attempt result"],
    ["result.fallbackTitle", "Resultado do teste", "Test result"],
    ["result.points", "{score} de {max} pontos", "{score} of {max} points"],
    ["result.finished", "Concluído em {date}", "Finished {date}"],
    ["result.duration", "Duração: {time}", "Duration: {time}"],
    ["result.one", "{n} resposta", "{n} answer"],
    ["result.many", "{n} respostas", "{n} answers"],
    [
      "result.reviewTitle",
      "Há respostas que merecem revisão manual",
      "Some answers deserve a manual review",
    ],
    [
      "result.reviewBody",
      "A correção de dissertativas pode ser incerta. Confira o feedback e, se necessário, ajuste a nota de cada resposta no campo de revisão.",
      "Essay grading can be uncertain. Check the feedback and, if needed, adjust each answer in the review field.",
    ],
    ["result.detail", "Correção detalhada", "Detailed grading"],
    [
      "result.detailHint",
      "Entenda o que você acertou e o que revisar",
      "See what you got right and what to review",
    ],
    [
      "result.noDetail",
      "Esta tentativa não possui respostas detalhadas.",
      "This attempt has no detailed answers.",
    ],
    [
      "result.excellent",
      "Excelente domínio. Revisar os detalhes ajuda a manter o ritmo.",
      "Excellent command. Reviewing the details helps you keep the pace.",
    ],
    [
      "result.good",
      "Bom trabalho. O feedback abaixo mostra os próximos pontos de atenção.",
      "Good work. The feedback below shows what to look at next.",
    ],
    [
      "result.mid",
      "Você está construindo o conhecimento. Revise os conceitos e tente novamente.",
      "You are building the knowledge. Review the ideas and try again.",
    ],
    [
      "result.low",
      "Cada tentativa faz parte do aprendizado. Use o feedback para orientar sua revisão.",
      "Each attempt is part of learning. Use the feedback to guide your review.",
    ],
    ["response.review", "Revisão sugerida", "Review suggested"],
    ["response.manual", "Nota revisada manualmente", "Score revised manually"],
    ["response.fallback", "Questão {n}", "Question {n}"],
    ["response.points", "de {n} ponto(s)", "of {n} point(s)"],
    ["response.yours", "Sua resposta", "Your answer"],
    ["response.blank", "Sem resposta", "No answer"],
    ["response.expected", "Resposta de referência", "Reference answer"],
    ["response.expectedMissing", "Não informada", "Not provided"],
    ["response.feedback", "Feedback da correção", "Grading feedback"],
    [
      "response.noFeedback",
      "Sem comentários adicionais.",
      "No additional comments.",
    ],
    ["response.engine", "Correção: {engine}", "Grading: {engine}"],
    ["response.confidence", "Confiança: {n}%", "Confidence: {n}%"],
    [
      "response.similarity",
      "Similaridade semântica: {n}%",
      "Semantic similarity: {n}%",
    ],
    ["response.criteria", "Critérios avaliados", "Criteria scored"],
    ["response.criterion", "Critério", "Criterion"],
    ["response.weight", "{score} · peso {weight}", "{score} · weight {weight}"],
    ["response.evidence", "Evidência: ", "Evidence: "],
    ["response.criterionFeedback", "Feedback: ", "Feedback: "],
    ["response.missing", "Conceitos que faltaram", "Missing ideas"],
    ["response.incorrect", "Afirmações para revisar", "Claims to review"],
    ["response.closest", "Referência mais próxima", "Closest reference"],
    [
      "response.seeMore",
      "Ver alternativas e respostas aceitas",
      "See choices and accepted answers",
    ],
    ["response.alternatives", "Alternativas", "Choices"],
    ["response.accepted", "Respostas aceitas", "Accepted answers"],
    [
      "response.seeSource",
      "Ver trecho do material de origem",
      "See the source passage",
    ],
    ["response.revise", "Revisar nota", "Revise score"],
    ["response.apply", "Aplicar nota", "Apply score"],
    [
      "response.reviseHint",
      "Discordou da correção? Informe uma nota de 0 a 100. O resultado total será recalculado.",
      "Disagree with the grade? Enter a score from 0 to 100. The total will be recalculated.",
    ],
    [
      "response.badScore",
      "Informe uma nota entre 0 e 100.",
      "Enter a score between 0 and 100.",
    ],
    [
      "response.unknown",
      "Não foi possível identificar esta resposta para revisão.",
      "This answer could not be identified for review.",
    ],
    [
      "response.saved",
      "Nota manual aplicada e resultado atualizado.",
      "Manual score applied and result updated.",
    ],
    ["theme.light", "Claro", "Light"],
    ["theme.dark", "Escuro", "Dark"],
    ["theme.toLight", "Ativar modo claro", "Turn on light mode"],
    ["theme.toDark", "Ativar modo escuro", "Turn on dark mode"],
    ["lang.toEnglish", "Mudar para inglês", "Switch to English"],
    ["lang.toPortuguese", "Mudar para português", "Switch to Portuguese"],
    [
      "meta.title",
      "Memory Boy, seu estudo em prática",
      "Memory Boy, practice for your studies",
    ],
    [
      "meta.description",
      "Memory Boy cria testes com IA local, corrige respostas e guarda as tentativas neste computador.",
      "Memory Boy builds tests with local AI, grades answers, and keeps attempts on this computer.",
    ],
    ["tf.true", "Verdadeiro", "True"],
    ["tf.false", "Falso", "False"],
    ["engine.manual", "criação manual", "written manually"],
    ["engine.local", "IA local", "local AI"],
    [
      "footer.note",
      "Seu material fica neste computador.",
      "Your material stays on this computer.",
    ],
    ["study.open", "Área de estudo", "Study area"],
    ["train.eyebrow", "Memória bruta", "Raw memory"],
    ["train.title", "Raw Memory Trainers", "Raw Memory Trainers"],
    [
      "train.lede",
      "Dois jogos de memória bruta, aqui mesmo na página. Sem conta e sem IA.",
      "Two raw memory games, right here on the page. No account and no AI.",
    ],
    ["trainer.play", "Jogar", "Play"],
    ["trainer.close", "Recolher", "Collapse"],
    ["stage.label", "Área de jogo", "Game area"],
    [
      "stage.placeholder",
      "Escolha um jogo à esquerda.",
      "Choose a game on the left.",
    ],
    [
      "stage.placeholderBody",
      "O jogo aparece aqui, nesta área separada.",
      "The game appears here, in this separate area.",
    ],
    ["digit.title", "Números longos", "Long numbers"],
    [
      "digit.sub",
      "Escolha o tamanho, memorize por 10 segundos e escreva a sequência.",
      "Pick the length, memorize for 10 seconds, and type the sequence.",
    ],
    [
      "digit.windowHint",
      "Você tem 10 segundos para memorizar antes de responder.",
      "You have 10 seconds to memorize before answering.",
    ],
    ["digit.limitHint", "10 segundos para memorizar", "10 seconds to memorize"],
    ["digit.length", "Dígitos iniciais", "Starting length"],
    ["digit.recommend", "Recomendado: {n}", "Recommended: {n}"],
    ["digit.start", "Mostrar sequência", "Show sequence"],
    ["digit.hide", "Esconder e responder", "Hide and answer"],
    ["digit.answer", "Sua sequência", "Your sequence"],
    ["digit.answerPh", "Digite os dígitos", "Type the digits"],
    ["digit.check", "Conferir", "Check"],
    ["digit.right", "Correto.", "Correct."],
    [
      "digit.wrong",
      "A sequência era {sequence}.",
      "The sequence was {sequence}.",
    ],
    ["digit.next", "Próximo: {n} dígitos", "Next: {n} digits"],
    ["digit.countdownUnit", "segundos para memorizar", "seconds to memorize"],
    [
      "digit.autoHidden",
      "Tempo esgotado — a sequência foi escondida.",
      "Time is up — the sequence was hidden.",
    ],
    ["color.title", "Sequência de cores", "Color sequence"],
    [
      "color.sub",
      "Veja as cores piscarem em ordem e repita a sequência.",
      "Watch the colors flash in order and repeat the sequence.",
    ],
    [
      "color.hint",
      "Cada cor aparece por cerca de 400 milissegundos. Repita na mesma ordem para avançar.",
      "Each color shows for about 400 milliseconds. Repeat the order to advance.",
    ],
    ["color.length", "Sequência inicial", "Starting length"],
    ["color.tile", "Posição {n}", "Position {n}"],
    ["color.board", "Botões de cor", "Color buttons"],
    ["color.start", "Ver sequência", "Watch sequence"],
    ["color.idle", "Pronto para começar", "Ready when you are"],
    ["color.watching", "Memorize a sequência.", "Memorize the sequence."],
    ["color.yourTurn", "Sua vez: {n} de {total}", "Your turn: {n} of {total}"],
    ["color.right", "Correto!", "Correct!"],
    ["color.failPhase", "Errado — tente de novo.", "Wrong — try again."],
    [
      "color.wrong",
      "A sequência era {sequence}.",
      "The sequence was {sequence}.",
    ],
    ["color.next", "Próximo: {n} cores", "Next: {n} colors"],
    [
      "color.grew",
      "A sequência cresceu para {total} cores.",
      "The sequence grew to {total} colors.",
    ],
    ["color.retry", "Tentar de novo", "Try again"],
  ];
  if (
    PHRASES.some(
      (row) =>
        row.length !== 3 ||
        row.some((item) => typeof item !== "string" || item.length === 0)
    )
  ) {
    throw new Error("Memory Boy copy is incomplete.");
  }
  const PT = Object.fromEntries(PHRASES.map(([key, pt]) => [key, pt]));
  const EN = Object.fromEntries(PHRASES.map(([key, , en]) => [key, en]));

  const EXAMPLE = {
    pt: "A fotossíntese é o processo pelo qual plantas, algas e algumas bactérias convertem energia luminosa em energia química. Nas plantas, ocorre principalmente nos cloroplastos, organelas que contêm o pigmento clorofila.\n\nA equação geral simplificada é: 6 CO₂ + 6 H₂O + luz → C₆H₁₂O₆ + 6 O₂. O gás carbônico entra principalmente pelos estômatos e a água é absorvida pelas raízes. O oxigênio liberado tem origem na água, e não no gás carbônico.\n\nA fase fotoquímica acontece nas membranas dos tilacoides. Nela, a luz é absorvida e são produzidos ATP e NADPH; a fotólise da água libera oxigênio. A fase química, conhecida como ciclo de Calvin, ocorre no estroma e usa ATP e NADPH para fixar carbono e produzir compostos orgânicos. O ciclo de Calvin não depende diretamente da luz, mas utiliza produtos gerados na fase fotoquímica.\n\nIntensidade luminosa, concentração de gás carbônico e temperatura influenciam a taxa fotossintética. A fotossíntese sustenta grande parte das cadeias alimentares e participa da regulação dos gases atmosféricos.",
    en: "Photosynthesis is the process by which plants, algae, and some bacteria convert light energy into chemical energy. In plants, it happens mainly in the chloroplasts, organelles that contain the pigment chlorophyll.\n\nThe simplified overall equation is: 6 CO₂ + 6 H₂O + light → C₆H₁₂O₆ + 6 O₂. Carbon dioxide enters mainly through the stomata, and water is absorbed by the roots. The oxygen released comes from water, not from carbon dioxide.\n\nThe light reactions take place in the thylakoid membranes. Light is absorbed and ATP and NADPH are produced; photolysis of water releases oxygen. The Calvin cycle occurs in the stroma and uses ATP and NADPH to fix carbon and produce organic compounds. The Calvin cycle does not depend directly on light, but it uses products generated by the light reactions.\n\nLight intensity, carbon dioxide concentration, and temperature affect the photosynthetic rate. Photosynthesis supports much of the food chain and takes part in regulating atmospheric gases.",
  };

  function stored(key) {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  function store(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch {
      /* storage unavailable */
    }
  }

  let numberFormatter;
  let dateFormatter;

  const state = {
    lang: stored("memory-boy-lang") === "en" ? "en" : "pt",
    activeTab: "trainers",
    currentView: "trainers",
    createMode: "material",
    health: null,
    healthError: "",
    aiSettings: null,
    setupNote: "",
    setupProgress: null,
    digit: null,
    colorGame: null,
    draft: null,
    generating: false,
    saving: false,
    tests: [],
    testsLoading: false,
    testsError: "",
    attempts: [],
    attemptsLoading: false,
    attemptsError: "",
    runner: null,
    result: null,
  };

  const dom = {};
  let confirmResolver = null;

  class ApiError extends Error {
    constructor(message, status = 0) {
      super(message);
      this.name = "ApiError";
      this.status = status;
    }
  }

  /* ---------- Safe DOM and formatting helpers ---------- */

  function el(tag, attributes = {}, ...children) {
    const element = document.createElement(tag);
    for (const [key, value] of Object.entries(attributes)) {
      if (value === undefined || value === null || value === false) continue;
      if (key === "class") element.className = value;
      else if (key === "text") element.textContent = String(value);
      else if (key === "value") element.value = String(value);
      else if (key === "checked") element.checked = Boolean(value);
      else if (key === "disabled") element.disabled = Boolean(value);
      else if (key === "open") element.open = Boolean(value);
      else if (key === "dataset") Object.assign(element.dataset, value);
      else if (key === "style" && typeof value === "object") {
        for (const [property, propertyValue] of Object.entries(value)) {
          if (property.startsWith("--"))
            element.style.setProperty(property, String(propertyValue));
          else element.style[property] = propertyValue;
        }
      } else if (key.startsWith("on") && typeof value === "function")
        element.addEventListener(key.slice(2), value);
      else element.setAttribute(key, value === true ? "" : String(value));
    }
    const append = (child) => {
      if (child === undefined || child === null || child === false) return;
      if (Array.isArray(child)) child.forEach(append);
      else
        element.append(
          child instanceof Node ? child : document.createTextNode(String(child))
        );
    };
    children.forEach(append);
    return element;
  }

  function clear(element) {
    element.replaceChildren();
  }

  function icon(name) {
    return el("span", { class: `icon icon-${name}`, "aria-hidden": "true" });
  }

  function formatNumber(value) {
    const number = Number(value);
    return Number.isFinite(number) ? numberFormatter.format(number) : "0";
  }

  function formatDate(value) {
    if (!value) return t("date.missing");
    const date = new Date(value);
    return Number.isNaN(date.getTime())
      ? t("date.missing")
      : dateFormatter.format(date);
  }

  function formatDuration(totalSeconds) {
    const seconds = Math.max(0, Math.floor(Number(totalSeconds) || 0));
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const remainder = seconds % 60;
    if (hours > 0)
      return `${hours}:${String(minutes).padStart(2, "0")}:${String(remainder).padStart(2, "0")}`;
    return `${String(minutes).padStart(2, "0")}:${String(remainder).padStart(2, "0")}`;
  }

  function t(key, vars = {}) {
    const table = state.lang === "en" ? EN : PT;
    let text = table[key];
    if (text === undefined) text = PT[key];
    if (text === undefined) return key;
    return text.replace(/\{(\w+)\}/g, (_, name) =>
      Object.prototype.hasOwnProperty.call(vars, name)
        ? String(vars[name])
        : `{${name}}`
    );
  }

  function refreshFormatters() {
    const locale = state.lang === "en" ? "en-US" : "pt-BR";
    numberFormatter = new Intl.NumberFormat(locale, {
      maximumFractionDigits: 2,
    });
    dateFormatter = new Intl.DateTimeFormat(locale, {
      dateStyle: "medium",
      timeStyle: "short",
    });
  }

  function typeLabel(type) {
    const key = `type.${type}`;
    return Object.prototype.hasOwnProperty.call(PT, key)
      ? t(key)
      : t("type.fallback");
  }

  function difficultyLabel(value) {
    const key = `difficulty.${value}`;
    return Object.prototype.hasOwnProperty.call(PT, key)
      ? t(key)
      : t("difficulty.custom");
  }

  function tfText(value) {
    if (value === "Verdadeiro") return t("tf.true");
    if (value === "Falso") return t("tf.false");
    return value;
  }

  function engineLabel(engine) {
    if (engine === "manual" || engine === "criação manual")
      return t("engine.manual");
    if (engine === "local" || engine === "IA local") return t("engine.local");
    return String(engine || "");
  }

  function syncChrome() {
    const light = document.documentElement.dataset.theme === "light";
    if (dom.themeToggle) {
      dom.themeToggle.setAttribute("aria-pressed", String(light));
      dom.themeToggle.setAttribute(
        "aria-label",
        t(light ? "theme.toDark" : "theme.toLight")
      );
      dom.themeToggle.textContent = t(light ? "theme.dark" : "theme.light");
    }
    if (dom.langToggle) {
      const english = state.lang === "en";
      dom.langToggle.setAttribute(
        "aria-label",
        t(english ? "lang.toPortuguese" : "lang.toEnglish")
      );
      dom.langToggle.textContent = english ? "PT" : "EN";
    }
  }

  function applyTheme(theme) {
    const light = theme === "light";
    document.documentElement.dataset.theme = light ? "light" : "dark";
    store("memory-boy-theme", light ? "light" : "dark");
    const scheme = document.querySelector('meta[name="color-scheme"]');
    const color = document.querySelector('meta[name="theme-color"]');
    if (scheme) scheme.content = light ? "light" : "dark";
    if (color) color.content = light ? "#f7f9fb" : "#101820";
    syncChrome();
  }

  function applyLanguage() {
    refreshFormatters();
    document.documentElement.lang = state.lang === "en" ? "en" : "pt-BR";
    document.title = t("meta.title");
    const description = document.querySelector('meta[name="description"]');
    const og = document.querySelector('meta[property="og:description"]');
    if (description) description.content = t("meta.description");
    if (og) og.content = t("meta.description");
    document.querySelectorAll("[data-i18n]").forEach((node) => {
      const key = node.getAttribute("data-i18n");
      if (!Object.prototype.hasOwnProperty.call(PT, key))
        throw new Error(`Missing copy: ${key}`);
      node.textContent = t(key);
    });
    document.querySelectorAll("[data-i18n-placeholder]").forEach((node) => {
      const key = node.getAttribute("data-i18n-placeholder");
      if (!Object.prototype.hasOwnProperty.call(PT, key))
        throw new Error(`Missing copy: ${key}`);
      node.setAttribute("placeholder", t(key));
    });
    document.querySelectorAll("[data-i18n-aria]").forEach((node) => {
      const key = node.getAttribute("data-i18n-aria");
      if (!Object.prototype.hasOwnProperty.call(PT, key))
        throw new Error(`Missing copy: ${key}`);
      node.setAttribute("aria-label", t(key));
    });
    syncChrome();
    updateSourceCount();
    dom.colorBoard?.querySelectorAll(".color-tile").forEach((tile, index) => {
      tile.setAttribute("aria-label", t("color.tile", { n: index + 1 }));
    });
    renderHealth();
    syncAiForm(dom.aiProvider?.value);
    syncDigitRecommendation();
    renderDigitResult();
    syncColorRecommendation();
    renderColorPhase();
    renderColorResult();
    renderDraft();
    renderTests();
    renderAttempts();
    if (state.runner) renderRunner();
    if (state.result) renderResult();
  }

  refreshFormatters();

  function percentage(score, maximum) {
    const max = Number(maximum);
    const value = Number(score);
    if (!Number.isFinite(max) || max <= 0 || !Number.isFinite(value)) return 0;
    return Math.max(0, Math.min(100, (value / max) * 100));
  }

  function listOfStrings(value) {
    if (Array.isArray(value))
      return value.map((item) => String(item ?? "").trim()).filter(Boolean);
    if (typeof value === "string")
      return value
        .split(/\r?\n/)
        .map((item) => item.trim())
        .filter(Boolean);
    return [];
  }

  function normalizeQuestion(question = {}) {
    const normalized = {
      type: QUESTION_TYPES.includes(question.type)
        ? question.type
        : "short_answer",
      prompt: String(question.prompt ?? ""),
      reference_answer: String(question.reference_answer ?? ""),
      accepted_answers: listOfStrings(question.accepted_answers),
      options: listOfStrings(question.options),
      rubric: Array.isArray(question.rubric)
        ? question.rubric.map((criterion) => ({
            name: String(criterion?.name ?? ""),
            description: String(criterion?.description ?? ""),
            weight: Number.isFinite(Number(criterion?.weight))
              ? Number(criterion.weight)
              : 0,
          }))
        : [],
      source_excerpt: String(question.source_excerpt ?? ""),
    };
    if (
      question.id !== undefined &&
      question.id !== null &&
      question.id !== "" &&
      Number.isFinite(Number(question.id))
    ) {
      normalized.id = Number(question.id);
    }
    if (normalized.type === "true_false" && normalized.options.length === 0) {
      normalized.options = ["Verdadeiro", "Falso"];
    }
    return normalized;
  }

  function normalizeTest(test) {
    return {
      id: Number(test?.id),
      title: String(test?.title ?? t("tests.untitled")),
      source_text: String(test?.source_text ?? ""),
      settings: {
        difficulty: String(test?.settings?.difficulty ?? "medio"),
        question_count:
          Number(test?.settings?.question_count) ||
          test?.questions?.length ||
          0,
      },
      created_at: test?.created_at ? String(test.created_at) : "",
      questions: Array.isArray(test?.questions)
        ? test.questions.map(normalizeQuestion)
        : [],
    };
  }

  function questionForPayload(question) {
    const payload = {
      type: question.type,
      prompt: String(question.prompt ?? ""),
      reference_answer: String(question.reference_answer ?? ""),
      accepted_answers: listOfStrings(question.accepted_answers),
      options: listOfStrings(question.options),
      rubric: (question.rubric || []).map((criterion) => ({
        name: String(criterion.name ?? ""),
        description: String(criterion.description ?? ""),
        weight: Number(criterion.weight) || 0,
      })),
      source_excerpt: String(question.source_excerpt ?? ""),
    };
    if (Number.isFinite(Number(question.id))) payload.id = Number(question.id);
    return payload;
  }

  function toast(message, kind = "info", timeout = 4800) {
    const toastElement = el(
      "div",
      { class: `toast ${kind}`, role: kind === "error" ? "alert" : "status" },
      el("span", { text: message }),
      el(
        "button",
        { type: "button", "aria-label": t("toast.close") },
        icon("x")
      )
    );
    const remove = () => toastElement.remove();
    toastElement.querySelector("button").addEventListener("click", remove);
    dom.toastRegion.append(toastElement);
    while (dom.toastRegion.children.length > 3)
      dom.toastRegion.firstElementChild.remove();
    window.setTimeout(
      remove,
      kind === "error" ? Math.max(timeout, 6500) : timeout
    );
  }

  async function withButtonBusy(button, busyLabel, task) {
    if (!button) return undefined;
    const originalLabel = button.textContent;
    button.disabled = true;
    button.setAttribute("aria-busy", "true");
    if (busyLabel) button.textContent = busyLabel;
    try {
      return await task();
    } finally {
      button.disabled = false;
      button.removeAttribute("aria-busy");
      if (busyLabel) button.textContent = originalLabel;
    }
  }

  /* ---------- API ---------- */

  async function api(path, { method = "GET", body } = {}) {
    const options = { method, headers: { Accept: "application/json" } };
    if (body !== undefined) {
      options.headers["Content-Type"] = "application/json";
      options.body = JSON.stringify(body);
    }

    let response;
    try {
      response = await fetch(path, options);
    } catch (error) {
      throw new ApiError(t("api.offline"));
    }

    const text = await response.text();
    let data = null;
    if (text) {
      try {
        data = JSON.parse(text);
      } catch (error) {
        if (response.ok) throw new ApiError(t("api.invalid"), response.status);
      }
    }

    if (!response.ok) {
      let detail = data?.detail;
      if (Array.isArray(detail)) {
        detail = detail
          .map((item) =>
            typeof item === "string" ? item : item?.msg || JSON.stringify(item)
          )
          .join("; ");
      }
      if (typeof detail !== "string" || !detail.trim()) {
        detail = t("api.failed", { status: response.status });
      }
      throw new ApiError(detail, response.status);
    }
    return data;
  }

  /* ---------- Navigation and confirmation ---------- */

  function showView(view, tab = state.activeTab, focusHeading = false) {
    state.currentView = view;
    state.activeTab = tab;
    document.querySelectorAll(".app-view").forEach((section) => {
      section.hidden = section.id !== `view-${view}`;
    });
    document.querySelectorAll(".tab").forEach((button) => {
      const selected = button.dataset.tab === tab;
      button.setAttribute("aria-selected", String(selected));
      button.tabIndex = selected ? 0 : -1;
    });
    placeTabIndicator(false);
    if (focusHeading) {
      const heading = dom[`view-${view}`]?.querySelector("h1");
      if (heading) {
        heading.tabIndex = -1;
        heading.focus({ preventScroll: true });
      }
    }
    observeReveals(document.getElementById(`view-${view}`));
  }

  function stopRunnerTimer() {
    if (state.runner?.timerId) {
      window.clearInterval(state.runner.timerId);
      state.runner.timerId = null;
    }
  }

  async function navigateTab(tab) {
    if (state.runner && state.currentView === "runner") {
      if (state.runner.phase === "submitting") {
        toast(t("nav.grading"), "info");
        return;
      }
      if (state.runner.phase === "running") {
        const leave = await askConfirm({
          title: t("nav.leaveTitle"),
          message: t("nav.leaveMessage"),
          confirmLabel: t("nav.leaveConfirm"),
          danger: true,
        });
        if (!leave) return;
      }
      stopRunnerTimer();
      state.runner = null;
    }
    state.result = null;
    showView(tab, tab);
    window.scrollTo({ top: 0, behavior: "smooth" });
    if (tab === "tests") loadTests();
    if (tab === "results") loadAttempts();
  }

  function placeTabIndicator(immediate) {
    const tabs = document.querySelector(".tabs");
    const indicator = document.querySelector(".tab-indicator");
    const selected = document.querySelector('.tab[aria-selected="true"]');
    if (!tabs || !indicator || !selected || !globalThis.Motion?.animate) return;
    const tabsBox = tabs.getBoundingClientRect();
    const box = selected.getBoundingClientRect();
    indicator.style.width = `${box.width}px`;
    const reduce = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    Motion.animate(
      indicator,
      { x: box.left - tabsBox.left, y: box.bottom - tabsBox.top - 3 },
      immediate || reduce
        ? { duration: 0 }
        : { type: "spring", bounce: 0, visualDuration: 0.22 }
    );
  }

  function initNavigation() {
    const tablist = document.querySelector(".tabs");
    tablist?.classList.add("has-indicator");
    const tabs = Array.from(document.querySelectorAll(".tab"));
    if (tablist && globalThis.ResizeObserver) {
      const observer = new ResizeObserver(() => placeTabIndicator(true));
      observer.observe(tablist);
      tabs.forEach((button) => observer.observe(button));
    }
    placeTabIndicator(true);
    tabs.forEach((button, index) => {
      button.addEventListener("click", () => navigateTab(button.dataset.tab));
      button.addEventListener("keydown", (event) => {
        let targetIndex = null;
        if (event.key === "ArrowRight") targetIndex = (index + 1) % tabs.length;
        if (event.key === "ArrowLeft")
          targetIndex = (index - 1 + tabs.length) % tabs.length;
        if (event.key === "Home") targetIndex = 0;
        if (event.key === "End") targetIndex = tabs.length - 1;
        if (targetIndex !== null) {
          event.preventDefault();
          tabs[targetIndex].focus();
          navigateTab(tabs[targetIndex].dataset.tab);
        }
      });
    });
    document.querySelectorAll("[data-go-create]").forEach((button) => {
      button.addEventListener("click", () => navigateTab("create"));
    });
    dom.openStudy.addEventListener("click", () => navigateTab("create"));
  }

  let revealObserver = null;

  function initReveals() {
    revealObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-visible");
          revealObserver.unobserve(entry.target);
        });
      },
      { threshold: 0.01, rootMargin: "0px 0px -8% 0px" }
    );
    observeReveals(document);
  }

  function observeReveals(root) {
    if (!root || !revealObserver) return;
    root.querySelectorAll("[data-reveal]:not(.is-visible)").forEach((node) => {
      const rect = node.getBoundingClientRect();
      const hidden = rect.width === 0 && rect.height === 0;
      const inView = rect.top < window.innerHeight * 0.92 && rect.bottom > 0;
      if (hidden || inView) {
        node.classList.add("is-visible");
        node.classList.remove("reveal-wait");
        return;
      }
      node.classList.add("reveal-wait");
      revealObserver.observe(node);
    });
  }

  function askConfirm({
    title,
    message,
    confirmLabel = t("confirm.confirm"),
    danger = false,
  }) {
    if (typeof dom.confirmDialog.showModal !== "function") {
      return Promise.resolve(window.confirm(`${title}\n\n${message}`));
    }
    if (dom.confirmDialog.open) return Promise.resolve(false);
    dom.confirmTitle.textContent = title;
    dom.confirmMessage.textContent = message;
    dom.confirmAccept.textContent = confirmLabel;
    dom.confirmAccept.className = `button ${danger ? "danger" : "primary"}`;
    clear(dom.dialogIcon);
    dom.dialogIcon.append(icon(danger ? "warning" : "check"));
    dom.dialogIcon.classList.toggle("is-danger", danger);
    dom.confirmDialog.returnValue = "";
    dom.confirmDialog.showModal();
    dom.confirmCancel.focus();
    return new Promise((resolve) => {
      confirmResolver = resolve;
    });
  }

  function initConfirmDialog() {
    dom.confirmAccept.addEventListener("click", () =>
      dom.confirmDialog.close("confirm")
    );
    dom.confirmCancel.addEventListener("click", () =>
      dom.confirmDialog.close("cancel")
    );
    dom.confirmDialog.addEventListener("close", () => {
      if (confirmResolver) {
        confirmResolver(dom.confirmDialog.returnValue === "confirm");
        confirmResolver = null;
      }
    });
  }

  /* ---------- Local model health ---------- */

  const PROVIDER_NAMES = {
    ollama: "Ollama (local)",
    openai: "OpenAI",
    anthropic: "Anthropic",
    gemini: "Google Gemini",
    deepseek: "DeepSeek",
    grok: "xAI (Grok)",
  };

  function providerLabel(id) {
    return PROVIDER_NAMES[id] || id || "Ollama";
  }

  function renderHealth() {
    const health = state.health;
    const ai = health?.ai || null;
    const remote = Boolean(ai?.remote);
    dom.healthDot.className = "status-dot";
    clear(dom.healthDetails);
    if (dom.setupAi) dom.setupAi.hidden = remote;

    if (state.healthError) {
      dom.healthDot.classList.add("bad");
      dom.healthSummary.textContent = t("health.summaryDown");
    } else if (!health) {
      dom.healthDot.classList.add("checking");
      dom.healthSummary.textContent = t("health.summaryChecking");
    } else if (remote) {
      if (ai.ready) {
        dom.healthDot.classList.add("ok");
        dom.healthSummary.textContent = t("health.remoteReady", {
          provider: providerLabel(ai.provider),
          model: ai.model,
        });
      } else {
        dom.healthDot.classList.add("degraded");
        dom.healthSummary.textContent = t("health.remoteNeedsKey", {
          provider: providerLabel(ai.provider),
        });
      }
    } else if (health.status === "ok" && health.ollama?.available) {
      dom.healthDot.classList.add("ok");
      dom.healthSummary.textContent = t("health.summaryReady");
    } else {
      dom.healthDot.classList.add("degraded");
      dom.healthSummary.textContent = t("health.summaryAttention");
    }

    if (!health && !state.healthError) {
      dom.healthDetails.append(el("p", { text: t("health.consulting") }));
      renderSetupProgress();
      appendSetupNote();
      applySetupSummary();
      return;
    }

    if (remote && !state.healthError) {
      const label = providerLabel(ai.provider);
      dom.healthDetails.append(
        el("h2", { text: t("health.remoteHeading", { provider: label }) })
      );
      dom.healthDetails.append(
        el("p", {
          text: ai.ready
            ? t("health.remoteBody", { provider: label, model: ai.model })
            : t("health.remoteNoKeyBody", { provider: label }),
        })
      );
      return;
    }

    const ollama = health?.ollama || {};
    const available = Boolean(ollama.available) && !state.healthError;
    dom.healthDetails.append(
      el("h2", {
        text: available ? t("health.modelsOn") : t("health.modelsOff"),
      })
    );

    const llmModel = String(ollama.llm_model || t("health.unnamedText"));
    const embeddingModel = String(
      ollama.embedding_model || t("health.unnamedEmbed")
    );
    const installed = t("health.installed");
    const missing = t("health.missing");
    const models = el(
      "div",
      { class: "health-models" },
      el("span", {
        class: "model-chip",
        text: t("health.modelText", {
          model: llmModel,
          state: ollama.llm_installed ? installed : missing,
        }),
      }),
      el("span", {
        class: "model-chip",
        text: t("health.modelEmbed", {
          model: embeddingModel,
          state: ollama.embedding_installed ? installed : missing,
        }),
      })
    );
    dom.healthDetails.append(models);

    if (Array.isArray(ollama.models) && ollama.models.length) {
      dom.healthDetails.append(
        el("p", {
          text: t("health.installedList", { list: ollama.models.join(", ") }),
        })
      );
    }

    const installing = state.setupProgress?.status === "running";
    const needsHint =
      !available ||
      health?.status !== "ok" ||
      !ollama.llm_installed ||
      !ollama.embedding_installed;
    if (needsHint && !installing) {
      const hint = el("div", { class: "setup-hint" });
      if (!available) {
        hint.append(
          el("p", { text: state.healthError || t("health.openOllama") })
        );
        const serve = el("p");
        serve.append(
          t("health.serveBefore"),
          el("code", { text: "ollama serve" }),
          t("health.serveAfter")
        );
        hint.append(serve);
      }
      if (ollama.llm_model && !ollama.llm_installed) {
        const installLlm = el("p");
        installLlm.append(
          t("health.installText"),
          el("code", { text: `ollama pull ${ollama.llm_model}` })
        );
        hint.append(installLlm);
      }
      if (ollama.embedding_model && !ollama.embedding_installed) {
        const installEmbedding = el("p");
        installEmbedding.append(
          t("health.installEmbed"),
          el("code", { text: `ollama pull ${ollama.embedding_model}` })
        );
        hint.append(installEmbedding);
      }
      hint.append(el("p", { text: t("health.after") }));
      dom.healthDetails.append(hint);
    } else if (!needsHint) {
      dom.healthDetails.append(el("p", { text: t("health.readyBody") }));
    }
    renderSetupProgress();
    appendSetupNote();
    applySetupSummary();
  }

  function phaseLabel(phase) {
    if (!phase) return t("health.phase.starting");
    const key = `health.phase.${phase}`;
    const table = state.lang === "en" ? EN : PT;
    return table[key] || PT[key] ? t(key) : phase;
  }

  function renderSetupProgress() {
    const progress = state.setupProgress;
    if (!progress || progress.status === "idle" || progress.status === "done")
      return;
    if (!Array.isArray(progress.models) || !progress.models.length) return;
    const list = el("div", { class: "setup-progress" });
    for (const model of progress.models) {
      const percent = Math.max(
        0,
        Math.min(100, Math.round(Number(model.percent) || 0))
      );
      const known =
        percent > 0 ||
        model.phase === "downloading" ||
        model.phase === "success";
      const phase = phaseLabel(model.phase);
      const line = model.error
        ? `${model.name} — ${model.error}`
        : known
          ? `${model.name} — ${phase} ${percent}%`
          : `${model.name} — ${phase}`;
      const fill = el("span");
      fill.style.width = `${percent}%`;
      list.append(
        el(
          "div",
          { class: "setup-model" },
          el("p", { text: line }),
          el(
            "div",
            {
              class: "setup-bar",
              role: "progressbar",
              "aria-valuemin": "0",
              "aria-valuemax": "100",
              "aria-valuenow": String(percent),
              "aria-label": model.name,
            },
            fill
          )
        )
      );
    }
    dom.healthDetails.append(list);
  }

  function applySetupSummary() {
    const progress = state.setupProgress;
    if (progress?.status === "running") {
      const models = progress.models || [];
      const overall = models.length
        ? Math.round(
            models.reduce(
              (sum, model) => sum + (Number(model.percent) || 0),
              0
            ) / models.length
          )
        : 0;
      dom.healthDot.className = "status-dot checking";
      dom.healthSummary.textContent = t("health.setup.progress", {
        percent: overall,
      });
    } else if (progress?.status === "error") {
      dom.healthDot.className = "status-dot bad";
      dom.healthSummary.textContent = t("health.setup.failed");
    }
  }

  function appendSetupNote() {
    if (!state.setupNote) return;
    dom.healthDetails.append(
      el("p", {
        class: "setup-message",
        text: t(`health.setup.${state.setupNote}`),
      })
    );
  }

  function showOllamaDownload() {
    window.open(OLLAMA_DOWNLOAD, "_blank", "noopener,noreferrer");
    state.setupNote = "download";
    renderHealth();
  }

  async function installLocalAi() {
    const knownDown =
      Boolean(state.healthError) ||
      (state.health && !state.health.ollama?.available);
    if (knownDown) {
      showOllamaDownload();
      return;
    }
    if (!state.health) await loadHealth();
    if (state.healthError || !state.health?.ollama?.available) {
      showOllamaDownload();
      return;
    }
    const ollama = state.health.ollama;
    if (ollama.llm_installed && ollama.embedding_installed) {
      state.setupNote = "ready";
      renderHealth();
      return;
    }
    const result = await api("/api/setup", { method: "POST", body: {} });
    if (result?.status === "ollama_missing") {
      showOllamaDownload();
      return;
    }
    if (result?.status === "already_ready") {
      state.setupNote = "ready";
      state.setupProgress = null;
      renderHealth();
      await loadHealth();
      return;
    }
    if (result?.status !== "started")
      throw new ApiError(t("api.failed", { status: 200 }));
    state.setupNote = "started";
    dom.healthToggle.setAttribute("aria-expanded", "true");
    dom.healthPanel.hidden = false;
    await loadHealth();
    await refreshSetupProgress();
    if (state.setupProgress?.status === "running") startSetupPoll();
  }

  let setupTimer = 0;
  let setupWatching = false;
  let setupPollBusy = false;

  function clearSetupTimer() {
    if (!setupTimer) return;
    clearInterval(setupTimer);
    setupTimer = 0;
  }

  function stopSetupPoll() {
    setupWatching = false;
    clearSetupTimer();
  }

  function startSetupPoll() {
    setupWatching = true;
    if (document.hidden || setupTimer) return;
    setupTimer = setInterval(() => {
      refreshSetupProgress();
    }, 1000);
  }

  async function refreshSetupProgress() {
    if (setupPollBusy) return;
    setupPollBusy = true;
    try {
      const progress = await api("/api/setup");
      if (!progress || progress.status === "idle") {
        stopSetupPoll();
        state.setupProgress = null;
        renderHealth();
        return;
      }
      if (progress.status === "done") {
        stopSetupPoll();
        state.setupProgress = null;
        state.setupNote = "";
        await loadHealth();
        const installed = state.health?.ollama;
        if (installed?.llm_installed && installed?.embedding_installed) {
          state.setupNote = "ready";
          renderHealth();
        }
        return;
      }
      state.setupProgress = progress;
      if (progress.status === "error") {
        stopSetupPoll();
        state.setupNote = "failed";
      }
      renderHealth();
    } catch {
      /* The next tick retries. A blip should not end the download display. */
    } finally {
      setupPollBusy = false;
    }
  }

  function watchSetupVisibility() {
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        clearSetupTimer();
        return;
      }
      if (!setupWatching) return;
      refreshSetupProgress().finally(() => {
        if (setupWatching && !document.hidden) startSetupPoll();
      });
    });
    window.addEventListener("pagehide", stopSetupPoll);
  }

  let announcedSetup = false;

  function revealSetupButton() {
    if (announcedSetup) return;
    if (state.health?.ai?.remote) {
      if (state.health.ai.ready) return;
      announcedSetup = true;
      dom.healthToggle.setAttribute("aria-expanded", "true");
      dom.healthPanel.hidden = false;
      return;
    }
    const ollama = state.health?.ollama;
    const needsSetup =
      Boolean(state.healthError) ||
      !ollama?.available ||
      !ollama?.llm_installed ||
      !ollama?.embedding_installed;
    if (!needsSetup) return;
    announcedSetup = true;
    dom.healthToggle.setAttribute("aria-expanded", "true");
    dom.healthPanel.hidden = false;
  }

  function providerEntry(providerId) {
    return (
      state.aiSettings?.providers?.find((item) => item.id === providerId) ||
      null
    );
  }

  function syncAiForm(selectedProvider, { resetModel = false } = {}) {
    if (!dom.aiProvider || !dom.aiModel) return;
    const provider =
      selectedProvider ||
      state.aiSettings?.provider ||
      dom.aiProvider.value ||
      "ollama";
    dom.aiProvider.value = provider;
    const info = providerEntry(provider);
    if (info) {
      dom.aiModel.placeholder = info.default_model || "";
      if (resetModel || !dom.aiModel.value.trim()) {
        dom.aiModel.value = info.model || info.default_model || "";
      }
    }
    const remote = provider !== "ollama";
    if (dom.aiKeyField) dom.aiKeyField.hidden = !remote;
    if (dom.clearAiKey)
      dom.clearAiKey.hidden = !remote || info?.key_source !== "saved";
    if (dom.aiKeyStatus) {
      if (!remote) dom.aiKeyStatus.textContent = "";
      else if (info?.key_source === "saved")
        dom.aiKeyStatus.textContent = t("ai.keySaved", {
          hint: info.key_hint || "••••",
        });
      else if (info?.key_source === "env")
        dom.aiKeyStatus.textContent = t("ai.keyEnv", {
          hint: info.key_hint || "••••",
        });
      else dom.aiKeyStatus.textContent = t("ai.keyNone");
    }
    if (dom.aiPrivacyNote) {
      dom.aiPrivacyNote.textContent = remote
        ? t("ai.privacyRemote", { provider: providerLabel(provider) })
        : t("ai.privacyLocal");
    }
  }

  async function loadAiSettings() {
    try {
      state.aiSettings = await api("/api/ai/settings");
      syncAiForm(state.aiSettings.provider, { resetModel: true });
    } catch {
      /* Health panel stays usable if settings fail to load. */
    }
  }

  async function saveAiSettings({ clearKey = false } = {}) {
    const provider = dom.aiProvider.value;
    const model = dom.aiModel.value.trim();
    const body = {
      provider,
      model,
      clear_api_key: clearKey,
    };
    if (!clearKey && provider !== "ollama" && dom.aiApiKey.value.trim()) {
      body.api_key = dom.aiApiKey.value.trim();
    }
    state.aiSettings = await api("/api/ai/settings", {
      method: "PUT",
      body,
    });
    dom.aiApiKey.value = "";
    syncAiForm(state.aiSettings.provider, { resetModel: true });
    await loadHealth();
    toast(clearKey ? t("ai.keyCleared") : t("ai.saved"), "success");
  }

  async function loadHealth() {
    state.healthError = "";
    renderHealth();
    try {
      state.health = await api("/api/health");
    } catch (error) {
      state.health = null;
      state.healthError = error.message;
    }
    await loadAiSettings();
    renderHealth();
    revealSetupButton();
  }

  function initHealth() {
    dom.healthToggle.addEventListener("click", () => {
      const expanded =
        dom.healthToggle.getAttribute("aria-expanded") === "true";
      dom.healthToggle.setAttribute("aria-expanded", String(!expanded));
      dom.healthPanel.hidden = expanded;
    });
    dom.refreshHealth.addEventListener("click", () => {
      withButtonBusy(
        dom.refreshHealth,
        t("health.checkingBusy"),
        loadHealth
      ).catch((error) => toast(error.message, "error"));
    });
    dom.setupAi.addEventListener("click", () => {
      withButtonBusy(dom.setupAi, t("health.setup.busy"), installLocalAi).catch(
        (error) => toast(error.message, "error")
      );
    });
    dom.aiProvider?.addEventListener("change", () => {
      dom.aiApiKey.value = "";
      syncAiForm(dom.aiProvider.value, { resetModel: true });
    });
    dom.aiSettingsForm?.addEventListener("submit", (event) => {
      event.preventDefault();
      withButtonBusy(dom.saveAiSettings, t("ai.saving"), () =>
        saveAiSettings({ clearKey: false })
      ).catch((error) => toast(error.message, "error"));
    });
    dom.clearAiKey?.addEventListener("click", () => {
      withButtonBusy(dom.clearAiKey, t("ai.saving"), () =>
        saveAiSettings({ clearKey: true })
      ).catch((error) => toast(error.message, "error"));
    });
    watchSetupVisibility();
  }

  /* ---------- Creation form and draft editor ---------- */

  function selectedQuestionTypes() {
    return Array.from(
      dom.generatorForm.querySelectorAll('input[name="question_types"]:checked')
    ).map((input) => input.value);
  }

  function updateSourceCount() {
    const locale = state.lang === "en" ? "en-US" : "pt-BR";
    dom.sourceCount.textContent = t("source.count", {
      n: dom.sourceText.value.length.toLocaleString(locale),
    });
  }

  function setGenerating(generating) {
    state.generating = generating;
    dom.generatorFields.disabled = generating;
    dom.generateProgress.hidden = !generating;
    dom.generateButton.setAttribute("aria-busy", String(generating));
    dom.modeMaterial.disabled = generating;
    dom.modePrompt.disabled = generating;
    dom.modeManual.disabled = generating;
    dom.addManualQuestion.disabled = generating;
    dom.addGenerated.disabled = generating;
    dom.manualType.disabled = generating;
    dom.draftList.inert = generating;
    if (generating) dom.draftList.setAttribute("aria-busy", "true");
    else dom.draftList.removeAttribute("aria-busy");
    renderDraftActions();
  }

  function setCreateMode(mode) {
    if (state.generating || mode === state.createMode) return;
    state.createMode = mode;
    const manual = mode === "manual";
    const material = mode === "material";
    dom.generationControls.hidden = manual;
    dom.sourceField.hidden = !material;
    dom.sourceText.disabled = !material;
    dom.attachButton.disabled = !material;
    dom.promptField.hidden = material;
    dom.topicPrompt.disabled = material;
    dom.addGenerated.hidden = manual;
    dom.modeMaterial.setAttribute("aria-pressed", String(material));
    dom.modePrompt.setAttribute("aria-pressed", String(mode === "prompt"));
    dom.modeManual.setAttribute("aria-pressed", String(manual));
    if (!manual) {
      dom.generateProgress.hidden = true;
      dom.generateMessage.hidden = true;
    }
    if (!manual) return;
    const heading = document.getElementById("draftHeading");
    document
      .querySelector(".draft-section")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
    if (heading) {
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
    }
  }

  async function handleGenerate(event) {
    event.preventDefault();
    if (state.createMode === "manual") return;
    await generateDraftQuestions({ append: false });
  }

  /* Shared runner for "generate draft" (replace) and "generate more"
     (append with the current prompts excluded). */
  async function generateDraftQuestions({ append = false } = {}) {
    if (state.generating) return;
    dom.generateMessage.hidden = true;
    dom.typesError.hidden = true;
    if (!dom.generatorForm.reportValidity()) return;

    const questionTypes = selectedQuestionTypes();
    if (!questionTypes.length) {
      dom.typesError.hidden = false;
      dom.generatorForm.querySelector('input[name="question_types"]').focus();
      return;
    }

    if (!append && state.draft?.questions.length) {
      const replace = await askConfirm({
        title: t("generate.replaceTitle"),
        message: t("generate.replaceMessage"),
        confirmLabel: t("generate.replaceConfirm"),
      });
      if (!replace) return;
    }

    const promptMode = state.createMode === "prompt";
    const sourceText = promptMode ? "" : dom.sourceText.value.trim();
    const topicPrompt = dom.topicPrompt.value.trim();
    const questionCount = Number(dom.questionCount.value);
    const difficulty = dom.difficulty.value;
    const body = {
      question_types: questionTypes,
      question_count: questionCount,
      difficulty,
      exclude_prompts:
        append && state.draft
          ? state.draft.questions.map((question) => question.prompt)
          : [],
    };
    if (promptMode) {
      body.mode = "prompt";
      body.prompt = topicPrompt;
    } else {
      body.source_text = sourceText;
    }

    setGenerating(true);
    try {
      const response = await api("/api/generate", {
        method: "POST",
        body,
      });
      const questions = Array.isArray(response?.questions)
        ? response.questions.map(normalizeQuestion)
        : [];
      if (!questions.length) throw new ApiError(t("generate.none"));
      const warnings = listOfStrings(response?.warnings);
      if (append && state.draft) {
        const known = new Set(state.draft.warnings);
        state.draft.warnings = [
          ...state.draft.warnings,
          ...warnings.filter((warning) => !known.has(warning)),
        ];
        state.draft.questions.push(...questions);
        state.draft.settings.question_count = state.draft.questions.length;
        state.draft.engine = String(response?.engine || state.draft.engine);
        renderDraft();
        toast(
          t(
            questions.length === 1 ? "generate.addedOne" : "generate.addedMany",
            { n: questions.length }
          ),
          "success"
        );
      } else {
        state.draft = {
          title: dom.testTitle.value.trim(),
          source_text: sourceText,
          settings: {
            difficulty,
            question_count: questionCount,
            ...(promptMode ? { mode: "prompt", prompt: topicPrompt } : {}),
          },
          questions,
          warnings,
          engine: String(response?.engine || "local"),
        };
        renderDraft();
        toast(
          t(
            questions.length === 1
              ? "generate.createdOne"
              : "generate.createdMany",
            { n: questions.length }
          ),
          "success"
        );
      }
      document
        .querySelector(".draft-section")
        .scrollIntoView({ behavior: "smooth", block: "start" });
    } catch (error) {
      dom.generateMessage.textContent = error.message;
      dom.generateMessage.hidden = false;
      toast(error.message, "error");
    } finally {
      setGenerating(false);
    }
  }

  function loadExample() {
    if (state.createMode !== "material") setCreateMode("material");
    const sample = state.lang === "en" ? "en" : "pt";
    dom.testTitle.value = t("example.title");
    dom.sourceText.value = EXAMPLE[sample];
    dom.questionCount.value = "5";
    dom.difficulty.value = "medio";
    dom.generatorForm
      .querySelectorAll('input[name="question_types"]')
      .forEach((input) => {
        input.checked =
          input.value === "short_answer" || input.value === "essay";
      });
    updateSourceCount();
    dom.typesError.hidden = true;
    dom.generateMessage.hidden = true;
    toast(t("example.loaded"), "success");
    dom.sourceText.focus();
  }

  function createEmptyQuestion(type) {
    return {
      type,
      prompt: "",
      reference_answer: type === "true_false" ? "Verdadeiro" : "",
      accepted_answers: [],
      options:
        type === "true_false"
          ? ["Verdadeiro", "Falso"]
          : type === "multiple_choice"
            ? ["", ""]
            : [],
      rubric:
        type === "essay"
          ? [
              {
                name: t("rubric.mastery"),
                description: t("rubric.masteryBody"),
                weight: 0.7,
              },
              {
                name: t("rubric.clarity"),
                description: t("rubric.clarityBody"),
                weight: 0.3,
              },
            ]
          : [],
      source_excerpt: "",
    };
  }

  function ensureDraft() {
    if (!state.draft) {
      const source = dom.sourceText.value.trim();
      state.draft = {
        title: dom.testTitle.value.trim(),
        source_text: source,
        settings: { difficulty: dom.difficulty.value, question_count: 0 },
        questions: [],
        warnings: [],
        engine: "manual",
      };
    }
    return state.draft;
  }

  function addManualQuestion() {
    if (state.generating) return;
    const type = dom.manualType.value;
    const draft = ensureDraft();
    const question = createEmptyQuestion(type);
    if (!question.source_excerpt && draft.source_text)
      question.source_excerpt = draft.source_text.slice(0, 350);
    draft.questions.push(question);
    draft.settings.question_count = draft.questions.length;
    renderDraft();
    const index = draft.questions.length - 1;
    window.requestAnimationFrame(() => {
      const card = dom.draftList.querySelector(`[data-draft-index="${index}"]`);
      card?.scrollIntoView({ behavior: "smooth", block: "center" });
      card?.querySelector(".prompt-input")?.focus({ preventScroll: true });
    });
  }

  function controlFor(
    question,
    field,
    { textarea = false, id, className = "", rows = 3 } = {}
  ) {
    const control = el(
      textarea ? "textarea" : "input",
      textarea
        ? { id, class: className, rows }
        : { id, class: className, type: "text" }
    );
    const raw = question[field];
    control.value = Array.isArray(raw) ? raw.join("\n") : String(raw ?? "");
    control.addEventListener("input", () => {
      if (field === "accepted_answers" || field === "options")
        question[field] = control.value
          .split(/\r?\n/)
          .map((item) => item.trim())
          .filter(Boolean);
      else question[field] = control.value;
    });
    return control;
  }

  function editorField(labelText, control, hint = "", fullWidth = false) {
    const field = el(
      "div",
      { class: `field${fullWidth ? " full-width" : ""}` },
      el("label", { for: control.id, text: labelText }),
      control
    );
    if (hint) field.append(el("p", { class: "hint", text: hint }));
    return field;
  }

  function buildRubricEditor(question) {
    const details = el("details", {
      class: "editor-details",
      open: question.type === "essay",
    });
    details.append(
      el("summary", {
        text: t("rubric.summary", { n: question.rubric.length }),
      })
    );
    details.append(el("p", { class: "hint", text: t("rubric.hint") }));
    const list = el("div", { class: "rubric-list" });
    question.rubric.forEach((criterion, criterionIndex) => {
      const nameId = `rubric-name-${question._editorId}-${criterionIndex}`;
      const descriptionId = `rubric-description-${question._editorId}-${criterionIndex}`;
      const weightId = `rubric-weight-${question._editorId}-${criterionIndex}`;
      const name = el("input", {
        id: nameId,
        type: "text",
        value: criterion.name,
      });
      const description = el("input", {
        id: descriptionId,
        type: "text",
        value: criterion.description,
      });
      const weight = el("input", {
        id: weightId,
        type: "number",
        min: "0.1",
        max: "1",
        step: "0.1",
        value: criterion.weight,
      });
      name.addEventListener("input", () => {
        criterion.name = name.value;
      });
      description.addEventListener("input", () => {
        criterion.description = description.value;
      });
      weight.addEventListener("input", () => {
        criterion.weight = Number(weight.value) || 0;
      });
      const remove = el(
        "button",
        {
          class: "button small danger-outline",
          type: "button",
          "aria-label": t("rubric.remove", { n: criterionIndex + 1 }),
        },
        icon("x")
      );
      remove.addEventListener("click", () => {
        question.rubric.splice(criterionIndex, 1);
        renderDraft();
      });
      list.append(el("div", { class: "rubric-row" }));
      const row = list.lastElementChild;
      const nameField = editorField(t("rubric.name"), name);
      nameField.classList.add("rubric-name");
      const descriptionField = editorField(
        t("rubric.description"),
        description
      );
      descriptionField.classList.add("rubric-description");
      row.append(
        nameField,
        descriptionField,
        editorField(t("rubric.weight"), weight),
        remove
      );
    });
    details.append(list);
    const add = el("button", {
      class: "button small ghost",
      type: "button",
      text: t("rubric.add"),
    });
    add.addEventListener("click", () => {
      question.rubric.push({
        name: t("rubric.newName"),
        description: t("rubric.newDescription"),
        weight: 1,
      });
      renderDraft();
    });
    details.append(
      el(
        "div",
        { class: "rubric-actions" },
        add,
        el("span", { class: "hint", text: t("rubric.empty") })
      )
    );
    return details;
  }

  function buildQuestionEditor(question, index) {
    if (!question._editorId)
      question._editorId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}-${index}`;
    const prefix = `question-${question._editorId}`;
    const card = el("article", {
      class: "card question-editor",
      dataset: { draftIndex: String(index) },
      "aria-labelledby": `${prefix}-label`,
    });
    const remove = el("button", {
      class: "button small danger-outline",
      type: "button",
      text: t("editor.delete"),
    });
    remove.addEventListener("click", () => {
      state.draft.questions.splice(index, 1);
      if (state.draft)
        state.draft.settings.question_count = state.draft.questions.length;
      renderDraft();
    });
    card.append(
      el(
        "div",
        { class: "editor-header" },
        el("span", {
          class: "question-number",
          text: String(index + 1).padStart(2, "0"),
          "aria-hidden": "true",
        }),
        el("span", {
          class: "type-badge",
          id: `${prefix}-label`,
          text: typeLabel(question.type),
        }),
        el("span", { class: "spacer" }),
        remove
      )
    );

    const prompt = controlFor(question, "prompt", {
      textarea: true,
      id: `${prefix}-prompt`,
      className: "prompt-input",
    });
    prompt.placeholder = t("editor.promptPh");
    const grid = el(
      "div",
      { class: "editor-grid" },
      editorField(t("editor.prompt"), prompt, "", true)
    );
    if (question.type === "true_false") {
      const select = el("select", { id: `${prefix}-reference` });
      ["Verdadeiro", "Falso"].forEach((value) =>
        select.append(el("option", { value, text: tfText(value) }))
      );
      if (question.reference_answer !== "Falso")
        question.reference_answer = "Verdadeiro";
      select.value = question.reference_answer;
      select.addEventListener("change", () => {
        question.reference_answer = select.value;
      });
      grid.append(
        editorField(t("editor.reference"), select, t("editor.tfHint"))
      );
    } else {
      const reference = controlFor(question, "reference_answer", {
        textarea: question.type === "essay",
        id: `${prefix}-reference`,
        rows: 4,
      });
      reference.placeholder =
        question.type === "essay"
          ? t("editor.essayPh")
          : t("editor.referencePh");
      grid.append(
        editorField(
          t("editor.reference"),
          reference,
          question.type === "essay" ? t("editor.essayHint") : "",
          question.type === "essay"
        )
      );
    }

    if (question.type === "short_answer") {
      const accepted = controlFor(question, "accepted_answers", {
        textarea: true,
        id: `${prefix}-accepted`,
      });
      accepted.placeholder = t("editor.acceptedPh");
      grid.append(
        editorField(t("editor.accepted"), accepted, t("editor.acceptedHint"))
      );
    }
    if (question.type === "multiple_choice") {
      const options = controlFor(question, "options", {
        textarea: true,
        id: `${prefix}-options`,
        rows: 5,
      });
      options.placeholder = t("editor.optionsPh");
      grid.append(
        editorField(t("editor.options"), options, t("editor.optionsHint"))
      );
    }
    if (question.type === "true_false") {
      grid.append(
        el(
          "div",
          { class: "field" },
          el("span", { class: "control-label", text: t("editor.options") }),
          el("p", { class: "hint", text: t("editor.tfChoices") })
        )
      );
    }
    card.append(grid);

    if (question.type === "essay" || question.rubric.length)
      card.append(buildRubricEditor(question));

    const sourceDetails = el(
      "details",
      { class: "editor-details source-editor" },
      el("summary", { text: t("editor.sourceSummary") })
    );
    const source = controlFor(question, "source_excerpt", {
      textarea: true,
      id: `${prefix}-source`,
      rows: 3,
    });
    source.placeholder = t("editor.sourcePh");
    sourceDetails.append(editorField(t("editor.source"), source));
    card.append(sourceDetails);
    return card;
  }

  function renderDraftActions() {
    const count = state.draft?.questions.length || 0;
    dom.draftCount.textContent = String(count);
    dom.saveDraft.disabled = state.generating || state.saving || count === 0;
    if (dom.addGenerated)
      dom.addGenerated.disabled = state.generating || state.saving;
  }

  function renderDraft() {
    renderDraftActions();
    clear(dom.draftList);
    clear(dom.draftWarnings);
    dom.draftWarnings.hidden = true;

    if (!state.draft || !state.draft.questions.length) {
      dom.draftStatus.textContent = t("draft.kept");
      const empty = el(
        "div",
        { class: "empty-state" },
        el(
          "span",
          { class: "empty-icon", "aria-hidden": "true" },
          icon("pencil-simple")
        ),
        el("h3", {
          text: state.draft ? t("draft.emptyNone") : t("draft.emptyWaiting"),
        }),
        el("p", { text: t("draft.emptyBody") })
      );
      dom.draftList.append(empty);
      return;
    }

    const engine = state.draft.engine
      ? ` · ${engineLabel(state.draft.engine)}`
      : "";
    const count = state.draft.questions.length;
    dom.draftStatus.textContent = t(
      count === 1 ? "draft.statusOne" : "draft.statusMany",
      { n: count, engine }
    );
    if (state.draft.warnings?.length) {
      dom.draftWarnings.hidden = false;
      dom.draftWarnings.append(
        el("strong", { text: t("draft.warnings") }),
        el(
          "ul",
          {},
          state.draft.warnings.map((warning) => el("li", { text: warning }))
        )
      );
    }
    state.draft.questions.forEach((question, index) =>
      dom.draftList.append(buildQuestionEditor(question, index))
    );
  }

  function validateDraft() {
    if (!dom.testTitle.value.trim()) {
      dom.testTitle.setCustomValidity(t("validate.title"));
      dom.testTitle.reportValidity();
      dom.testTitle.setCustomValidity("");
      dom.testTitle.focus();
      return false;
    }
    if (!state.draft?.questions.length) {
      toast(t("validate.needOne"), "error");
      return false;
    }
    for (let index = 0; index < state.draft.questions.length; index += 1) {
      const question = state.draft.questions[index];
      if (!question.prompt.trim()) {
        toast(t("validate.prompt", { n: index + 1 }), "error");
        dom.draftList
          .querySelector(`[data-draft-index="${index}"] .prompt-input`)
          ?.focus();
        return false;
      }
      if (!question.reference_answer.trim()) {
        toast(t("validate.reference", { n: index + 1 }), "error");
        dom.draftList
          .querySelector(
            `[data-draft-index="${index}"] #question-${question._editorId}-reference`
          )
          ?.focus();
        return false;
      }
      if (
        question.type === "multiple_choice" &&
        listOfStrings(question.options).length < 2
      ) {
        toast(t("validate.choices", { n: index + 1 }), "error");
        return false;
      }
    }
    return true;
  }

  async function saveDraft() {
    if (state.saving || !validateDraft()) return;
    state.draft.title = dom.testTitle.value.trim();
    state.draft.source_text = dom.sourceText.value.trim();
    state.draft.settings.difficulty = dom.difficulty.value;
    state.draft.settings.question_count = state.draft.questions.length;
    if (state.createMode === "prompt") {
      state.draft.settings.mode = "prompt";
      state.draft.settings.prompt = dom.topicPrompt.value.trim();
    }
    const payload = {
      title: state.draft.title,
      source_text: state.draft.source_text,
      settings: {
        difficulty: state.draft.settings.difficulty,
        question_count: state.draft.questions.length,
        ...(state.draft.settings.mode === "prompt"
          ? { mode: "prompt", prompt: state.draft.settings.prompt }
          : {}),
      },
      questions: state.draft.questions.map(questionForPayload),
    };

    state.saving = true;
    renderDraftActions();
    try {
      await withButtonBusy(dom.saveDraft, t("draft.saving"), () =>
        api("/api/tests", { method: "POST", body: payload })
      );
      state.draft = null;
      renderDraft();
      toast(t("save.done"), "success");
      await loadTests();
      showView("tests", "tests");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (error) {
      toast(error.message, "error");
    } finally {
      state.saving = false;
      renderDraftActions();
    }
  }

  async function attachStudyFile(file) {
    const early = attachmentRejection(file.name, file.size, "placeholder");
    if (early === "badType" || early === "tooBig")
      throw new Error(t(`attach.${early}`));
    let text;
    try {
      text = await file.text();
    } catch {
      throw new Error(t("attach.readFailed"));
    }
    const code = attachmentRejection(file.name, file.size, text);
    if (code) throw new Error(t(`attach.${code}`));
    if (dom.sourceText.value.trim()) {
      const replace = await askConfirm({
        title: t("attach.replaceTitle"),
        message: t("attach.replaceMessage"),
        confirmLabel: t("attach.replaceConfirm"),
      });
      if (!replace) return;
    }
    dom.sourceText.value = attachmentText(text);
    updateSourceCount();
    dom.sourceText.focus();
  }

  function initCreation() {
    dom.modeMaterial.addEventListener("click", () => setCreateMode("material"));
    dom.modePrompt.addEventListener("click", () => setCreateMode("prompt"));
    dom.modeManual.addEventListener("click", () => setCreateMode("manual"));
    dom.generatorForm.addEventListener("submit", handleGenerate);
    dom.exampleButton.addEventListener("click", loadExample);
    dom.addGenerated.addEventListener("click", () =>
      generateDraftQuestions({ append: true })
    );
    dom.attachButton.addEventListener("click", () => dom.attachInput.click());
    dom.attachInput.addEventListener("change", () => {
      const file = dom.attachInput.files && dom.attachInput.files[0];
      dom.attachInput.value = "";
      if (!file) return;
      attachStudyFile(file).catch((error) => toast(error.message, "error"));
    });
    dom.sourceText.addEventListener("input", updateSourceCount);
    dom.generatorForm
      .querySelectorAll('input[name="question_types"]')
      .forEach((input) => {
        input.addEventListener("change", () => {
          if (selectedQuestionTypes().length) dom.typesError.hidden = true;
        });
      });
    dom.addManualQuestion.addEventListener("click", addManualQuestion);
    dom.saveDraft.addEventListener("click", saveDraft);
    updateSourceCount();
    renderDraft();
  }

  /* ---------- Saved tests ---------- */

  function loadingState(message, variant = "rows") {
    const region = el(
      "div",
      { class: `loading-state ${variant}`, role: "status" },
      el("span", { class: "sr-only", text: message })
    );
    const count = variant === "cards" ? 2 : 3;
    for (let index = 0; index < count; index += 1) {
      region.append(
        el(
          "div",
          {
            class: variant === "cards" ? "skeleton-card" : "skeleton-row",
            "aria-hidden": "true",
          },
          el("span", { class: "skeleton wide" }),
          el("span", { class: "skeleton" }),
          el("span", { class: "skeleton short" })
        )
      );
    }
    return region;
  }

  function errorState(message, retry) {
    const button = el("button", {
      class: "button secondary",
      type: "button",
      text: t("error.retry"),
    });
    button.addEventListener("click", retry);
    return el(
      "div",
      { class: "empty-state" },
      el(
        "span",
        { class: "empty-icon", "aria-hidden": "true" },
        icon("warning")
      ),
      el("h2", { text: t("error.title") }),
      el("p", { text: message }),
      button
    );
  }

  function renderTests() {
    clear(dom.testsList);
    const hasTests = state.tests.length > 0;
    dom.testsCount.hidden = !hasTests;
    dom.testsCount.textContent = String(state.tests.length);
    if (state.testsLoading) {
      dom.testsList.append(loadingState(t("tests.loading"), "cards"));
      return;
    }
    if (state.testsError) {
      dom.testsList.append(errorState(state.testsError, loadTests));
      return;
    }
    if (!hasTests) {
      const create = el("button", {
        class: "button primary",
        type: "button",
        text: t("tests.first"),
      });
      create.addEventListener("click", () => navigateTab("create"));
      dom.testsList.append(
        el(
          "div",
          { class: "empty-state" },
          el(
            "span",
            { class: "empty-icon", "aria-hidden": "true" },
            icon("squares-four")
          ),
          el("h2", { text: t("tests.noneTitle") }),
          el("p", { text: t("tests.noneBody") }),
          create
        )
      );
      return;
    }

    state.tests.forEach((test) => {
      const types = Array.isArray(test.question_types)
        ? test.question_types
        : [];
      const start = el("button", {
        class: "button primary start-test",
        type: "button",
        text: t("tests.start"),
      });
      const exportButton = el("button", {
        class: "button ghost small",
        type: "button",
        text: t("tests.export"),
      });
      const remove = el("button", {
        class: "button danger-outline small",
        type: "button",
        text: t("tests.delete"),
      });
      start.addEventListener("click", () => openTest(test.id, start));
      exportButton.addEventListener("click", () =>
        exportTest(test.id, test.title, exportButton)
      );
      remove.addEventListener("click", () => deleteTest(test));
      const card = el(
        "article",
        { class: "card test-card" },
        el(
          "div",
          { class: "test-card-top" },
          el(
            "div",
            {},
            el("h2", { text: test.title || t("tests.untitled") }),
            el("time", {
              class: "test-date",
              datetime: test.created_at || "",
              text: formatDate(test.created_at),
            })
          ),
          el(
            "span",
            { class: "test-symbol", "aria-hidden": "true" },
            icon("sparkle")
          )
        ),
        el(
          "div",
          { class: "test-meta" },
          el("span", {
            class: "meta-badge",
            text: t("tests.count", { n: Number(test.question_count) || 0 }),
          }),
          types.map((type) =>
            el("span", { class: "type-badge", text: typeLabel(type) })
          )
        ),
        el("div", { class: "test-card-actions" }, start, exportButton, remove)
      );
      dom.testsList.append(card);
    });
  }

  async function loadTests() {
    if (state.testsLoading) return;
    state.testsLoading = true;
    state.testsError = "";
    renderTests();
    try {
      const tests = await api("/api/tests");
      state.tests = Array.isArray(tests) ? tests : [];
    } catch (error) {
      state.testsError = error.message;
    } finally {
      state.testsLoading = false;
      renderTests();
    }
  }

  async function fetchTest(id) {
    const test = normalizeTest(
      await api(`/api/tests/${encodeURIComponent(id)}`)
    );
    if (!test.questions.length) throw new ApiError(t("tests.emptyTest"));
    if (test.questions.some((question) => !Number.isFinite(question.id))) {
      throw new ApiError(t("tests.badIds"));
    }
    return test;
  }

  async function openTest(id, button) {
    try {
      const test = await withButtonBusy(button, t("tests.opening"), () =>
        fetchTest(id)
      );
      if (test) showRunnerSetup(test);
    } catch (error) {
      toast(error.message, "error");
    }
  }

  function safeFilename(title) {
    const normalized = String(title || "memory-boy-teste")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
    return (
      normalized
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 70) || "memory-boy-teste"
    );
  }

  async function exportTest(id, title, button) {
    try {
      const test = await withButtonBusy(button, t("tests.exporting"), () =>
        api(`/api/tests/${encodeURIComponent(id)}`)
      );
      const blob = new Blob([JSON.stringify(test, null, 2)], {
        type: "application/json;charset=utf-8",
      });
      const url = URL.createObjectURL(blob);
      const link = el("a", {
        href: url,
        download: `${safeFilename(title)}.json`,
      });
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast(t("tests.exported"), "success");
    } catch (error) {
      toast(error.message, "error");
    }
  }

  async function deleteTest(test) {
    const confirmed = await askConfirm({
      title: t("tests.deleteTitle"),
      message: t("tests.deleteMessage", { title: test.title }),
      confirmLabel: t("tests.deleteConfirm"),
      danger: true,
    });
    if (!confirmed) return;
    try {
      await api(`/api/tests/${encodeURIComponent(test.id)}`, {
        method: "DELETE",
      });
      state.tests = state.tests.filter(
        (item) => Number(item.id) !== Number(test.id)
      );
      renderTests();
      loadAttempts();
      toast(t("tests.deleted"), "success");
    } catch (error) {
      toast(error.message, "error");
    }
  }

  /* ---------- Test runner ---------- */

  function showRunnerSetup(test) {
    stopRunnerTimer();
    state.result = null;
    state.runner = {
      test,
      phase: "setup",
      answers: {},
      startedAt: 0,
      durationLimit: 0,
      durationSeconds: 0,
      timerId: null,
      timerExpired: false,
      error: "",
    };
    renderRunner();
    showView("runner", "tests", true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function leaveRunner() {
    if (!state.runner) {
      showView("tests", "tests");
      return;
    }
    if (state.runner.phase === "submitting") {
      toast(t("runner.waitLeave"), "info");
      return;
    }
    if (state.runner.phase === "running") {
      const confirmed = await askConfirm({
        title: t("runner.abandonTitle"),
        message: t("runner.abandonMessage"),
        confirmLabel: t("runner.abandonConfirm"),
        danger: true,
      });
      if (!confirmed) return;
    }
    stopRunnerTimer();
    state.runner = null;
    showView("tests", "tests");
    loadTests();
  }

  function renderRunner() {
    clear(dom.runnerContent);
    const runner = state.runner;
    if (!runner) return;
    if (runner.phase === "setup") renderRunnerSetup(runner);
    else renderActiveRunner(runner);
  }

  function renderRunnerSetup(runner) {
    const test = runner.test;
    const back = el("button", {
      class: "button ghost back-button",
      type: "button",
      text: t("runner.back"),
    });
    back.addEventListener("click", leaveRunner);
    const timer = el(
      "select",
      { id: "runnerTimerLimit" },
      el("option", { value: "0", text: t("runner.none") }),
      el("option", { value: "180", text: t("runner.min3") }),
      el("option", { value: "300", text: t("runner.min5") }),
      el("option", { value: "600", text: t("runner.min10") })
    );
    const start = el("button", {
      class: "button primary",
      type: "button",
      text: t("runner.start"),
    });
    start.addEventListener("click", () => {
      runner.durationLimit = Number(timer.value) || 0;
      runner.startedAt = Date.now();
      runner.durationSeconds = 0;
      runner.timerExpired = false;
      runner.answers = Object.fromEntries(
        test.questions.map((question) => [String(question.id), ""])
      );
      runner.phase = "running";
      runner.error = "";
      renderRunner();
      startRunnerTimer();
      window.scrollTo({ top: 0, behavior: "smooth" });
    });

    dom.runnerContent.append(
      el(
        "div",
        { class: "runner-wrap" },
        back,
        el(
          "section",
          { class: "card setup-card" },
          el("span", { class: "type-badge", text: t("runner.prep") }),
          el("h1", { text: test.title }),
          el("p", { text: t("runner.intro") }),
          el(
            "div",
            { class: "setup-stats" },
            el(
              "div",
              { class: "setup-stat" },
              el("strong", { text: String(test.questions.length) }),
              el("span", { text: t("runner.questions") })
            ),
            el(
              "div",
              { class: "setup-stat" },
              el("strong", { text: difficultyLabel(test.settings.difficulty) }),
              el("span", { text: t("runner.difficulty") })
            ),
            el(
              "div",
              { class: "setup-stat" },
              el("strong", { text: t("runner.localAi") }),
              el("span", { text: t("runner.gradingLabel") })
            )
          ),
          el(
            "div",
            { class: "field timer-setup" },
            el("label", { for: "runnerTimerLimit", text: t("runner.time") }),
            timer,
            el("p", { class: "hint", text: t("runner.timeHint") })
          ),
          start,
          el("p", { class: "hint", text: t("runner.essayNote") })
        )
      )
    );
  }

  function answeredCount(runner) {
    return runner.test.questions.reduce((count, question) => {
      return (
        count +
        (String(runner.answers[String(question.id)] ?? "").trim() ? 1 : 0)
      );
    }, 0);
  }

  function buildRunnerAnswer(question, runner) {
    const key = String(question.id);
    const value = String(runner.answers[key] ?? "");
    const update = (answer) => {
      runner.answers[key] = answer;
      updateRunnerProgress();
    };

    if (question.type === "essay") {
      const input = el("textarea", {
        class: "essay-input",
        id: `answer-${question.id}`,
        "aria-label": t("runner.essayAria"),
      });
      input.value = value;
      input.placeholder = t("runner.essayPh");
      input.addEventListener("input", () => update(input.value));
      return input;
    }
    if (question.type === "short_answer") {
      const input = el("input", {
        class: "answer-input",
        id: `answer-${question.id}`,
        type: "text",
        autocomplete: "off",
        "aria-label": t("runner.shortAria"),
      });
      input.value = value;
      input.placeholder = t("runner.shortPh");
      input.addEventListener("input", () => update(input.value));
      return input;
    }

    const options =
      question.type === "true_false"
        ? ["Verdadeiro", "Falso"]
        : question.options;
    const choices = el("div", {
      class: "choice-list",
      role: "radiogroup",
      "aria-label": t("runner.choiceAria"),
    });
    options.forEach((option, index) => {
      const input = el("input", {
        type: "radio",
        id: `answer-${question.id}-${index}`,
        name: `answer-${question.id}`,
        value: option,
        checked: value === option,
      });
      input.addEventListener("change", () => {
        if (input.checked) update(option);
      });
      const label = question.type === "true_false" ? tfText(option) : option;
      choices.append(
        el(
          "label",
          { class: "choice-option", for: `answer-${question.id}-${index}` },
          input,
          el("span", { text: label })
        )
      );
    });
    if (!options.length)
      choices.append(
        el("p", { class: "field-error", text: t("runner.noChoices") })
      );
    return choices;
  }

  function renderActiveRunner(runner) {
    const test = runner.test;
    const submitting = runner.phase === "submitting";
    const answered = answeredCount(runner);
    const wrapper = el("div", { class: "runner-wrap" });
    const back = el("button", {
      class: "button ghost back-button",
      type: "button",
      text: t("runner.exit"),
      disabled: submitting,
    });
    back.addEventListener("click", leaveRunner);
    wrapper.append(back);

    const form = el("form", { id: "runnerForm" });
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      submitAttempt(false);
    });

    const progress = el("progress", {
      id: "answeredProgress",
      max: test.questions.length,
      value: answered,
      "aria-label": t("runner.progressAria"),
    });
    const submitTop = el("button", {
      class: "button primary small",
      type: "submit",
      disabled: submitting,
      text: submitting ? t("runner.grading") : t("runner.deliver"),
    });
    const toolbar = el(
      "div",
      { class: "runner-toolbar" },
      el(
        "div",
        { class: "runner-title" },
        el("strong", { text: test.title }),
        el("span", {
          id: "timerCaption",
          text: runner.durationLimit
            ? t("runner.timeLeft")
            : t("runner.timeSpent"),
        })
      ),
      el("span", { class: "spacer" }),
      el("span", {
        class: "timer-display",
        id: "runnerTimerDisplay",
        role: "timer",
        "aria-live": "off",
        text: "00:00",
      }),
      el(
        "div",
        { class: "answered-progress" },
        el("span", {
          id: "answeredProgressText",
          text: t("runner.progress", {
            answered,
            total: test.questions.length,
          }),
        }),
        progress
      ),
      submitTop
    );
    form.append(toolbar);

    if (submitting) {
      form.append(
        el(
          "div",
          {
            class: "ai-progress correction-progress",
            role: "status",
            "aria-live": "polite",
          },
          el(
            "div",
            { class: "skeleton-copy", "aria-hidden": "true" },
            el("span", { class: "skeleton wide" }),
            el("span", { class: "skeleton" }),
            el("span", { class: "skeleton short" })
          ),
          el(
            "p",
            {},
            el("strong", { text: t("runner.gradingTitle") }),
            t("runner.gradingNote")
          )
        )
      );
    }
    if (runner.error)
      form.append(
        el("div", { class: "runner-error", role: "alert", text: runner.error })
      );

    const fieldset = el("fieldset", { disabled: submitting });
    const list = el("div", { class: "runner-questions" });
    test.questions.forEach((question, index) => {
      const isAnswered = Boolean(
        String(runner.answers[String(question.id)] ?? "").trim()
      );
      list.append(
        el(
          "article",
          {
            class: `card runner-question${isAnswered ? " answered" : ""}`,
            id: `runner-question-${question.id}`,
            dataset: { questionId: String(question.id) },
          },
          el(
            "div",
            { class: "runner-question-header" },
            el("span", {
              class: "question-number",
              text: String(index + 1).padStart(2, "0"),
              "aria-hidden": "true",
            }),
            el("span", { class: "type-badge", text: typeLabel(question.type) }),
            el(
              "span",
              { class: "answered-mark" },
              icon("check"),
              t("runner.marked")
            )
          ),
          el("p", { class: "runner-prompt", text: question.prompt }),
          buildRunnerAnswer(question, runner)
        )
      );
    });
    fieldset.append(list);
    form.append(fieldset);

    const submitBottom = el("button", {
      class: "button primary",
      type: "submit",
      disabled: submitting,
      text: submitting ? t("runner.gradingLong") : t("runner.send"),
    });
    form.append(
      el(
        "div",
        { class: "runner-submit-area" },
        el("p", {
          id: "remainingNote",
          text:
            answered === test.questions.length
              ? t("runner.allDone")
              : t("runner.willReview"),
        }),
        submitBottom
      )
    );
    wrapper.append(form);
    dom.runnerContent.append(wrapper);
    updateRunnerTimer();
  }

  function updateRunnerProgress() {
    const runner = state.runner;
    if (!runner) return;
    const answered = answeredCount(runner);
    const total = runner.test.questions.length;
    const progress = document.getElementById("answeredProgress");
    if (progress) progress.value = answered;
    const text = document.getElementById("answeredProgressText");
    if (text) text.textContent = t("runner.progress", { answered, total });
    runner.test.questions.forEach((question) => {
      const card = document.getElementById(`runner-question-${question.id}`);
      card?.classList.toggle(
        "answered",
        Boolean(String(runner.answers[String(question.id)] ?? "").trim())
      );
    });
    const note = document.getElementById("remainingNote");
    const left = total - answered;
    if (note)
      note.textContent =
        answered === total
          ? t("runner.allDone")
          : t(left === 1 ? "runner.leftOne" : "runner.leftMany", { n: left });
  }

  function runnerElapsedSeconds(runner) {
    if (runner.timerExpired && runner.durationLimit)
      return runner.durationLimit;
    return Math.max(0, Math.round((Date.now() - runner.startedAt) / 1000));
  }

  function updateRunnerTimer() {
    const runner = state.runner;
    if (!runner || runner.phase === "setup") return;
    const display = document.getElementById("runnerTimerDisplay");
    if (!display) return;
    const elapsed = runnerElapsedSeconds(runner);
    const remaining = runner.durationLimit
      ? Math.max(0, runner.durationLimit - elapsed)
      : elapsed;
    display.textContent = runner.timerExpired
      ? "00:00"
      : formatDuration(remaining);
    display.classList.toggle(
      "low",
      Boolean(runner.durationLimit && remaining <= 30)
    );
    display.setAttribute(
      "aria-label",
      t(runner.durationLimit ? "runner.timerLeft" : "runner.timerSpent", {
        time: formatDuration(remaining),
      })
    );
    if (
      runner.durationLimit &&
      remaining <= 0 &&
      runner.phase === "running" &&
      !runner.timerExpired
    ) {
      runner.timerExpired = true;
      display.textContent = "00:00";
      submitAttempt(true);
    }
  }

  function startRunnerTimer() {
    stopRunnerTimer();
    const runner = state.runner;
    if (!runner || runner.phase !== "running" || runner.timerExpired) {
      updateRunnerTimer();
      return;
    }
    updateRunnerTimer();
    runner.timerId = window.setInterval(updateRunnerTimer, 1000);
  }

  async function submitAttempt(automatic) {
    const runner = state.runner;
    if (!runner || runner.phase !== "running") return;
    const unanswered = runner.test.questions.length - answeredCount(runner);

    if (!automatic && unanswered > 0) {
      const confirmed = await askConfirm({
        title: t("runner.blankTitle"),
        message: t(unanswered === 1 ? "runner.blankOne" : "runner.blankMany", {
          n: unanswered,
        }),
        confirmLabel: t("runner.blankConfirm"),
      });
      if (!confirmed) return;
    }
    if (state.runner !== runner || runner.phase !== "running") return;

    runner.phase = "submitting";
    runner.durationSeconds = runnerElapsedSeconds(runner);
    runner.error = "";
    stopRunnerTimer();
    renderRunner();

    const payload = {
      test_id: Number(runner.test.id),
      answers: runner.test.questions.map((question) => ({
        question_id: Number(question.id),
        answer: String(runner.answers[String(question.id)] ?? ""),
      })),
      duration_seconds: runner.durationSeconds,
    };

    try {
      const attempt = await api("/api/attempts", {
        method: "POST",
        body: payload,
      });
      runner.phase = "done";
      stopRunnerTimer();
      state.runner = null;
      showAttemptResult(attempt, {
        test: runner.test,
        title: runner.test.title,
        origin: "tests",
      });
      loadAttempts();
      toast(t("runner.corrected"), "success");
    } catch (error) {
      runner.phase = "running";
      runner.error = t("runner.kept", { message: error.message });
      runner.startedAt = Date.now() - runner.durationSeconds * 1000;
      state.runner = runner;
      renderRunner();
      if (!runner.timerExpired) startRunnerTimer();
      toast(error.message, "error");
    }
  }

  /* ---------- Attempt history and detailed results ---------- */

  function renderAttempts() {
    clear(dom.attemptsList);
    if (state.attemptsLoading) {
      dom.attemptsList.append(loadingState(t("attempts.loading"), "rows"));
      return;
    }
    if (state.attemptsError) {
      dom.attemptsList.append(errorState(state.attemptsError, loadAttempts));
      return;
    }
    if (!state.attempts.length) {
      const goTests = el("button", {
        class: "button primary",
        type: "button",
        text: t("attempts.choose"),
      });
      goTests.addEventListener("click", () => navigateTab("tests"));
      dom.attemptsList.append(
        el(
          "div",
          { class: "empty-state" },
          el(
            "span",
            { class: "empty-icon", "aria-hidden": "true" },
            icon("chart-line-up")
          ),
          el("h2", { text: t("attempts.emptyTitle") }),
          el("p", { text: t("attempts.emptyBody") }),
          goTests
        )
      );
      return;
    }

    state.attempts.forEach((attempt) => {
      const open = el("button", {
        class: "button secondary small",
        type: "button",
        text: t("attempts.open"),
      });
      open.addEventListener("click", () => openAttempt(attempt, open));
      const percent = percentage(attempt.score, attempt.max_score);
      dom.attemptsList.append(
        el(
          "article",
          { class: "card attempt-card" },
          el(
            "div",
            {},
            el("h2", {
              text:
                attempt.test_title ||
                t("attempts.fallback", { id: attempt.test_id }),
            }),
            el("time", {
              datetime: attempt.finished_at || "",
              text: formatDate(attempt.finished_at),
            })
          ),
          el(
            "div",
            { class: "attempt-score" },
            el("strong", {
              text: `${formatNumber(attempt.score)} / ${formatNumber(attempt.max_score)}`,
            }),
            el("span", {
              text: t("attempts.percent", { n: formatNumber(percent) }),
            })
          ),
          attempt.needs_review
            ? el("span", { class: "review-badge", text: t("attempts.review") })
            : el("span", { class: "meta-badge", text: t("attempts.done") }),
          open
        )
      );
    });
  }

  async function loadAttempts() {
    if (state.attemptsLoading) return;
    state.attemptsLoading = true;
    state.attemptsError = "";
    renderAttempts();
    try {
      const attempts = await api("/api/attempts");
      state.attempts = Array.isArray(attempts) ? attempts : [];
    } catch (error) {
      state.attemptsError = error.message;
    } finally {
      state.attemptsLoading = false;
      renderAttempts();
    }
  }

  async function openAttempt(summary, button) {
    try {
      const attempt = await withButtonBusy(button, t("tests.opening"), () =>
        api(`/api/attempts/${encodeURIComponent(summary.id)}`)
      );
      if (attempt)
        showAttemptResult(attempt, {
          test: null,
          title:
            summary.test_title ||
            t("attempts.fallback", { id: summary.test_id }),
          origin: "results",
        });
    } catch (error) {
      toast(error.message, "error");
    }
  }

  function showAttemptResult(
    attempt,
    { test = null, title = t("result.fallbackTitle"), origin = "results" } = {}
  ) {
    state.result = { attempt, test, title, origin };
    renderResult();
    showView("result", origin, true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function resultMessage(percent) {
    if (percent >= 90) return t("result.excellent");
    if (percent >= 70) return t("result.good");
    if (percent >= 50) return t("result.mid");
    return t("result.low");
  }

  async function retryResult(button) {
    const result = state.result;
    if (!result) return;
    if (result.test) {
      showRunnerSetup(result.test);
      return;
    }
    try {
      const test = await withButtonBusy(button, t("tests.opening"), () =>
        fetchTest(result.attempt.test_id)
      );
      if (test) showRunnerSetup(test);
    } catch (error) {
      toast(error.message, "error");
    }
  }

  function leaveResult() {
    const origin = state.result?.origin || "results";
    state.result = null;
    showView(origin, origin);
    if (origin === "results") loadAttempts();
    else loadTests();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function detailList(title, items, className = "") {
    return el(
      "section",
      { class: `concept-box ${className}` },
      el("h4", { text: title }),
      el(
        "ul",
        {},
        items.map((item) => el("li", { text: String(item) }))
      )
    );
  }

  function buildCriteria(criteria) {
    return el(
      "section",
      { class: "detail-section" },
      el("h4", { text: t("response.criteria") }),
      el(
        "div",
        { class: "criteria-list" },
        criteria.map((criterion) =>
          el(
            "article",
            { class: "criterion" },
            el(
              "div",
              { class: "criterion-heading" },
              el("strong", {
                text: criterion?.name || t("response.criterion"),
              }),
              el("span", {
                text: t("response.weight", {
                  score: formatNumber(criterion?.score),
                  weight: formatNumber(criterion?.weight),
                }),
              })
            ),
            criterion?.evidence
              ? el(
                  "p",
                  {},
                  el("strong", { text: t("response.evidence") }),
                  String(criterion.evidence)
                )
              : null,
            criterion?.feedback
              ? el(
                  "p",
                  {},
                  el("strong", { text: t("response.criterionFeedback") }),
                  String(criterion.feedback)
                )
              : null
          )
        )
      )
    );
  }

  function applyManualScore(response, input, button) {
    const value = Number(input.value);
    if (
      !input.value.trim() ||
      !Number.isFinite(value) ||
      value < 0 ||
      value > 100
    ) {
      input.setCustomValidity(t("response.badScore"));
      input.reportValidity();
      input.setCustomValidity("");
      return;
    }
    const responseId = Number(response.id);
    if (!Number.isFinite(responseId)) {
      toast(t("response.unknown"), "error");
      return;
    }
    const previousScroll = window.scrollY;
    input.disabled = true;
    withButtonBusy(button, t("draft.saving"), async () => {
      try {
        const updated = await api(
          `/api/responses/${encodeURIComponent(responseId)}`,
          {
            method: "PATCH",
            body: { score: value / 100 },
          }
        );
        if (!state.result) return;
        state.result.attempt = updated;
        renderResult();
        window.scrollTo({ top: previousScroll, behavior: "auto" });
        loadAttempts();
        toast(t("response.saved"), "success");
      } catch (error) {
        input.disabled = false;
        toast(error.message, "error");
      }
    }).catch((error) => toast(error.message, "error"));
  }

  function buildResponseCard(response, index) {
    const question = normalizeQuestion(response?.question || {});
    const details =
      response?.details && typeof response.details === "object"
        ? response.details
        : {};
    const criteria = Array.isArray(details.criterion_results)
      ? details.criterion_results
      : [];
    const missing = listOfStrings(details.missing_concepts);
    const incorrect = listOfStrings(details.incorrect_claims);
    const answer = String(response?.answer ?? "");
    const card = el("article", {
      class: "card response-card",
      id: `response-${response?.id ?? index}`,
    });
    card.append(
      el(
        "div",
        { class: "response-header" },
        el("span", {
          class: "question-number",
          text: String(index + 1).padStart(2, "0"),
          "aria-hidden": "true",
        }),
        el(
          "div",
          { class: "response-heading-copy" },
          el(
            "div",
            { class: "badges" },
            el("span", { class: "type-badge", text: typeLabel(question.type) }),
            response?.needs_review
              ? el("span", {
                  class: "review-badge",
                  text: t("response.review"),
                })
              : null,
            response?.manual_override
              ? el("span", { class: "meta-badge", text: t("response.manual") })
              : null
          ),
          el("h3", {
            class: "response-prompt",
            text: question.prompt || t("response.fallback", { n: index + 1 }),
          })
        ),
        el(
          "div",
          { class: "response-score" },
          el("strong", { text: formatNumber(response?.score) }),
          el("span", {
            text: t("response.points", {
              n: formatNumber(response?.max_score),
            }),
          })
        )
      )
    );

    const shownAnswer =
      question.type === "true_false" && answer.trim() ? tfText(answer) : answer;
    const shownReference =
      question.type === "true_false" && question.reference_answer
        ? tfText(question.reference_answer)
        : question.reference_answer || t("response.expectedMissing");
    const body = el("div", { class: "response-body" });
    body.append(
      el(
        "div",
        { class: "answer-comparison" },
        el(
          "div",
          { class: "answer-box" },
          el("span", { text: t("response.yours") }),
          el("p", {
            class: answer.trim() ? "" : "muted",
            text: answer.trim() ? shownAnswer : t("response.blank"),
          })
        ),
        el(
          "div",
          { class: "answer-box expected" },
          el("span", { text: t("response.expected") }),
          el("p", { text: shownReference })
        )
      )
    );
    body.append(
      el(
        "div",
        { class: "feedback-box" },
        el("strong", { text: t("response.feedback") }),
        el("p", {
          text: String(response?.feedback || t("response.noFeedback")),
        })
      )
    );

    const meta = el("div", { class: "correction-meta" });
    if (response?.engine)
      meta.append(
        el("span", { text: t("response.engine", { engine: response.engine }) })
      );
    if (
      response?.confidence !== null &&
      response?.confidence !== undefined &&
      Number.isFinite(Number(response.confidence))
    ) {
      meta.append(
        el("span", {
          text: t("response.confidence", {
            n: formatNumber(Number(response.confidence) * 100),
          }),
        })
      );
    }
    if (
      details.similarity !== null &&
      details.similarity !== undefined &&
      Number.isFinite(Number(details.similarity))
    ) {
      meta.append(
        el("span", {
          text: t("response.similarity", {
            n: formatNumber(Number(details.similarity) * 100),
          }),
        })
      );
    }
    if (meta.children.length) body.append(meta);

    if (criteria.length) body.append(buildCriteria(criteria));
    if (missing.length || incorrect.length) {
      body.append(
        el(
          "div",
          { class: "detail-section concept-lists" },
          missing.length ? detailList(t("response.missing"), missing) : null,
          incorrect.length
            ? detailList(t("response.incorrect"), incorrect, "incorrect")
            : null
        )
      );
    }
    if (details.matched_reference) {
      body.append(
        el(
          "div",
          { class: "detail-section" },
          el("h4", { text: t("response.closest") }),
          el("p", {
            class: "muted small-text",
            text: String(details.matched_reference),
          })
        )
      );
    }

    if (question.accepted_answers.length || question.options.length) {
      const answerDetails = el(
        "details",
        { class: "answer-details" },
        el("summary", { text: t("response.seeMore") })
      );
      const content = el("div");
      if (question.options.length) {
        content.append(
          el("strong", { text: t("response.alternatives") }),
          el(
            "div",
            { class: "accepted-list" },
            question.options.map((option) =>
              el("span", {
                class: "meta-badge",
                text: question.type === "true_false" ? tfText(option) : option,
              })
            )
          )
        );
      }
      if (question.accepted_answers.length) {
        content.append(
          el("strong", { text: t("response.accepted") }),
          el(
            "div",
            { class: "accepted-list" },
            question.accepted_answers.map((accepted) =>
              el("span", { class: "meta-badge", text: accepted })
            )
          )
        );
      }
      answerDetails.append(content);
      body.append(answerDetails);
    }
    if (question.source_excerpt) {
      body.append(
        el(
          "details",
          { class: "source-details" },
          el("summary", { text: t("response.seeSource") }),
          el("p", { text: question.source_excerpt })
        )
      );
    }

    const scoreInput = el("input", {
      type: "number",
      min: "0",
      max: "100",
      step: "1",
      inputmode: "decimal",
      value: Math.round(Number(response?.score || 0) * 100),
    });
    const inputId = `manual-score-${response?.id ?? index}`;
    scoreInput.id = inputId;
    scoreInput.addEventListener("input", () =>
      scoreInput.setCustomValidity("")
    );
    const apply = el("button", {
      class: "button secondary small",
      type: "button",
      text: t("response.apply"),
    });
    apply.addEventListener("click", () =>
      applyManualScore(response, scoreInput, apply)
    );
    body.append(
      el(
        "div",
        { class: "manual-override" },
        el(
          "div",
          { class: "field" },
          el("label", { for: inputId, text: t("response.revise") }),
          el(
            "div",
            { class: "score-input-wrap" },
            scoreInput,
            el("span", { text: "%" })
          )
        ),
        apply,
        el("p", { text: t("response.reviseHint") })
      )
    );
    card.append(body);
    return card;
  }

  function renderResult() {
    clear(dom.resultContent);
    const result = state.result;
    if (!result?.attempt) return;
    const attempt = result.attempt;
    const responses = Array.isArray(attempt.responses) ? attempt.responses : [];
    const percent = percentage(attempt.score, attempt.max_score);
    const back = el("button", {
      class: "button ghost back-button",
      type: "button",
      text:
        result.origin === "results"
          ? t("result.backResults")
          : t("result.backTests"),
    });
    back.addEventListener("click", leaveResult);
    const retry = el("button", {
      class: "button primary",
      type: "button",
      text: t("result.retry"),
    });
    retry.addEventListener("click", () => retryResult(retry));
    const backSecondary = el("button", {
      class: "button ghost",
      type: "button",
      text: t("result.back"),
    });
    backSecondary.addEventListener("click", leaveResult);

    const score = el(
      "div",
      { class: "result-score" },
      el("strong", { text: `${formatNumber(percent)}%` }),
      el("span", { text: t("result.rate") })
    );
    const hero = el(
      "section",
      { class: "card result-hero" },
      score,
      el(
        "div",
        { class: "result-summary" },
        el("p", { class: "eyebrow", text: t("result.eyebrow") }),
        el("h1", { text: result.title || t("result.fallbackTitle") }),
        el("p", { text: resultMessage(percent) }),
        el(
          "p",
          { class: "result-score-text" },
          el("strong", {
            text: t("result.points", {
              score: formatNumber(attempt.score),
              max: formatNumber(attempt.max_score),
            }),
          })
        )
      ),
      el("div", { class: "result-hero-actions" }, retry, backSecondary)
    );

    const wrapper = el(
      "div",
      { class: "result-wrap" },
      back,
      hero,
      el(
        "div",
        { class: "result-meta" },
        el("span", {
          text: t("result.finished", { date: formatDate(attempt.finished_at) }),
        }),
        el("span", {
          text: t("result.duration", {
            time: formatDuration(attempt.duration_seconds),
          }),
        }),
        el("span", {
          text: t(responses.length === 1 ? "result.one" : "result.many", {
            n: responses.length,
          }),
        })
      )
    );

    if (attempt.needs_review) {
      wrapper.append(
        el(
          "div",
          { class: "review-callout", role: "note" },
          el(
            "span",
            { class: "callout-icon", "aria-hidden": "true" },
            icon("warning")
          ),
          el(
            "div",
            {},
            el("strong", { text: t("result.reviewTitle") }),
            el("p", { text: t("result.reviewBody") })
          )
        )
      );
    }

    wrapper.append(
      el(
        "div",
        { class: "responses-heading" },
        el("h2", { text: t("result.detail") }),
        el("span", { text: t("result.detailHint") })
      )
    );
    const list = el("div", { class: "response-list" });
    responses.forEach((response, index) =>
      list.append(buildResponseCard(response, index))
    );
    if (!responses.length)
      list.append(
        el(
          "div",
          { class: "empty-state" },
          el("p", { text: t("result.noDetail") })
        )
      );
    wrapper.append(list);
    dom.resultContent.append(wrapper);
  }

  /* ---------- Raw memory trainers (inline, same page) ---------- */

  function reduceMotion() {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  function motionOn() {
    return Boolean(globalThis.Motion?.animate) && !reduceMotion();
  }

  function animateGame(element, keyframes, options) {
    if (!globalThis.Motion?.animate) return null;
    return Motion.animate(
      element,
      keyframes,
      reduceMotion() ? { duration: 0 } : options
    );
  }

  let stageAnim = null;
  let stageMotionToken = 0;

  function clearStageMotionStyles(element) {
    if (!element) return;
    element.style.opacity = "";
    element.style.transform = "";
  }

  function stopStageAnim() {
    stageAnim?.stop?.();
    stageAnim = null;
  }

  async function waitStageAnim(animation) {
    if (!animation?.finished) return;
    try {
      await animation.finished;
    } catch {
      /* interrupted */
    }
  }

  async function swapStageView(hideEl, showEl, finalize) {
    const token = ++stageMotionToken;
    stopStageAnim();

    const instant = !motionOn();
    const finish = () => {
      if (token !== stageMotionToken) return;
      stopStageAnim();
      clearStageMotionStyles(hideEl);
      clearStageMotionStyles(showEl);
      finalize();
    };

    if (instant) {
      if (hideEl) hideEl.hidden = true;
      if (showEl) showEl.hidden = false;
      finish();
      return;
    }

    const ease = [0.22, 1, 0.36, 1];

    if (hideEl && !hideEl.hidden) {
      stageAnim = animateGame(
        hideEl,
        { opacity: [1, 0], y: [0, -8] },
        { duration: 0.18, easing: ease }
      );
      await waitStageAnim(stageAnim);
      if (token !== stageMotionToken) return;
      hideEl.hidden = true;
      clearStageMotionStyles(hideEl);
    }

    if (!showEl) {
      finish();
      return;
    }

    showEl.hidden = false;
    stageAnim = animateGame(
      showEl,
      { opacity: [0, 1], y: [10, 0] },
      { duration: 0.26, easing: ease }
    );
    await waitStageAnim(stageAnim);
    finish();
  }

  /* The stage on the right holds one game at a time. Switching games
     cancels whichever round was running. */
  function showTrainerStage(key) {
    const panel = key === "numbers" ? dom.numbersGame : dom.colorsGame;
    const other = key === "numbers" ? dom.colorsGame : dom.numbersGame;
    if (!panel) return;
    if (key === "numbers") resetColorGame();
    else resetDigitGame();

    const hideEl = !dom.stagePlaceholder.hidden
      ? dom.stagePlaceholder
      : !other.hidden
        ? other
        : null;

    void swapStageView(hideEl, panel, () => {
      dom.numbersGame.hidden = key !== "numbers";
      dom.colorsGame.hidden = key !== "colors";
      dom.stagePlaceholder.hidden = true;
      dom.playNumbers.setAttribute("aria-pressed", String(key === "numbers"));
      dom.playColors.setAttribute("aria-pressed", String(key === "colors"));
      if (key === "numbers") {
        syncDigitRecommendation();
        dom.digitLength.focus();
      } else {
        syncColorRecommendation();
        dom.colorStart.focus();
      }
    });
  }

  function closeTrainerStage() {
    resetDigitGame();
    resetColorGame();

    const hideEl = !dom.numbersGame.hidden
      ? dom.numbersGame
      : !dom.colorsGame.hidden
        ? dom.colorsGame
        : null;

    void swapStageView(hideEl, dom.stagePlaceholder, () => {
      dom.numbersGame.hidden = true;
      dom.colorsGame.hidden = true;
      dom.stagePlaceholder.hidden = false;
      dom.playNumbers.setAttribute("aria-pressed", "false");
      dom.playColors.setAttribute("aria-pressed", "false");
    });
  }

  /* --- Long-number memory: memorize for ten seconds, then answer --- */

  const digitTimer = {
    startedAt: 0,
    intervalId: null,
    motion: null,
    useBar: false,
  };

  function syncDigitRecommendation() {
    if (!dom.digitRecommend) return;
    dom.digitRecommend.textContent = t("digit.recommend", {
      n: recommendedLength(stored(DIGIT_LOSS_KEY)),
    });
  }

  function useRecommendedLength() {
    dom.digitLength.value = String(recommendedLength(stored(DIGIT_LOSS_KEY)));
  }

  function renderCountdown(elapsedMs, ownBar = false) {
    const seconds = countdownSeconds(elapsedMs);
    dom.countdownSeconds.textContent = String(seconds);
    dom.countdownSeconds.classList.toggle("low", seconds > 0 && seconds <= 3);
    if (ownBar)
      dom.countdownFill.style.transform = `scaleX(${countdownProgress(
        elapsedMs
      )})`;
  }

  function stopCountdown() {
    digitTimer.motion?.stop?.();
    digitTimer.motion = null;
    if (digitTimer.intervalId !== null) {
      window.clearInterval(digitTimer.intervalId);
      digitTimer.intervalId = null;
    }
  }

  function paintDigitSequence(sequence) {
    clear(dom.digitSequence);
    dom.digitSequence.setAttribute("aria-label", sequence.split("").join(" "));
    const cells = sequence.split("").map((digit) => {
      const cell = el("span", {
        class: "digit-cell",
        text: digit,
        "aria-hidden": "true",
      });
      dom.digitSequence.append(cell);
      return cell;
    });
    if (!motionOn()) return;
    cells.forEach((cell, index) =>
      animateGame(
        cell,
        { opacity: [0, 1], y: [14, 0] },
        { duration: 0.32, delay: index * 0.05, ease: "easeOut" }
      )
    );
  }

  function startCountdown() {
    stopCountdown();
    digitTimer.startedAt = Date.now();
    digitTimer.useBar = !motionOn();
    renderCountdown(0, digitTimer.useBar);
    if (!digitTimer.useBar) {
      dom.countdownFill.style.transform = "scaleX(1)";
      digitTimer.motion = animateGame(
        dom.countdownFill,
        { scaleX: [1, 0] },
        { duration: MEMORIZE_SECONDS, ease: "linear" }
      );
    }
    digitTimer.intervalId = window.setInterval(() => {
      const elapsed = Date.now() - digitTimer.startedAt;
      if (elapsed >= MEMORIZE_SECONDS * 1_000) {
        stopCountdown();
        renderCountdown(MEMORIZE_SECONDS * 1_000, digitTimer.useBar);
        hideSequence(true);
        return;
      }
      renderCountdown(elapsed, digitTimer.useBar);
    }, 250);
  }

  function startDigitRound(length) {
    const size = clampLength(length);
    dom.digitLength.value = String(size);
    state.digit = {
      length: size,
      sequence: generateSequence(size, Math.random),
      outcome: "",
    };
    dom.digitShow.hidden = false;
    paintDigitSequence(state.digit.sequence);
    dom.digitAnswerForm.hidden = true;
    dom.digitAutoNote.hidden = true;
    dom.digitAnswer.value = "";
    dom.digitResult.hidden = true;
    clear(dom.digitResult);
    startCountdown();
    dom.digitHide.focus();
  }

  function hideSequence(auto = false) {
    const round = state.digit;
    if (!round?.sequence || round.outcome) return;
    stopCountdown();
    dom.digitShow.hidden = true;
    clear(dom.digitSequence);
    dom.digitSequence.removeAttribute("aria-label");
    dom.digitAnswerForm.hidden = false;
    dom.digitAnswer.value = "";
    dom.digitAutoNote.hidden = !auto;
    dom.digitAutoNote.textContent = auto ? t("digit.autoHidden") : "";
    dom.digitAnswer.focus();
  }

  function renderDigitResult() {
    const round = state.digit;
    if (!dom.digitResult || !round?.outcome) return;
    dom.digitShow.hidden = true;
    dom.digitAnswerForm.hidden = true;
    dom.digitResult.hidden = false;
    clear(dom.digitResult);
    if (round.outcome === "pass") {
      dom.digitResult.append(el("p", { text: t("digit.right") }));
      const next = Math.min(DIGIT_MAX, round.length + 1);
      if (next > round.length) {
        const button = el("button", {
          class: "button primary",
          type: "button",
          text: t("digit.next", { n: next }),
        });
        button.addEventListener("click", () => startDigitRound(next));
        dom.digitResult.append(button);
      }
      return;
    }
    dom.digitResult.append(
      el("p", {
        text: t("digit.wrong", {
          sequence: round.sequence.split("").join(" "),
        }),
      })
    );
  }

  function gradeDigitRound() {
    const round = state.digit;
    if (!round?.sequence || round.outcome) return;
    const correct = answersMatch(round.sequence, dom.digitAnswer.value);
    round.outcome = correct ? "pass" : "fail";
    if (!correct) {
      store(DIGIT_LOSS_KEY, String(round.length));
      syncDigitRecommendation();
    }
    renderDigitResult();
  }

  function resetDigitGame() {
    stopCountdown();
    state.digit = null;
    dom.digitShow.hidden = true;
    dom.digitAnswerForm.hidden = true;
    dom.digitResult.hidden = true;
    clear(dom.digitResult);
    clear(dom.digitSequence);
    dom.digitSequence.removeAttribute("aria-label");
  }

  /* --- Color sequence: six tiles flash for 400ms, then you repeat --- */

  const colorPlay = { token: 0, lights: [] };

  function stopColorPlayback() {
    colorPlay.token += 1;
    colorPlay.lights.forEach((handle) => window.clearTimeout(handle));
    colorPlay.lights = [];
    dom.colorBoard
      .querySelectorAll(".color-tile.lit")
      .forEach((tile) => tile.classList.remove("lit"));
  }

  function sleep(ms) {
    return new Promise((resolve) => window.setTimeout(resolve, ms));
  }

  function syncColorRecommendation() {
    if (!dom.colorRecommend) return;
    dom.colorRecommend.textContent = t("digit.recommend", {
      n: recommendedSequenceLength(stored(COLOR_LOSS_KEY)),
    });
  }

  function useColorRecommendedLength() {
    dom.colorLength.value = String(
      recommendedSequenceLength(stored(COLOR_LOSS_KEY))
    );
  }

  function setColorTilesDisabled(disabled) {
    dom.colorBoard.querySelectorAll(".color-tile").forEach((tile) => {
      tile.disabled = disabled;
    });
  }

  function lightColorTile(index, holdMs) {
    const tile = dom.colorBoard.querySelector(`[data-tile="${index}"]`);
    if (!tile) return;
    tile.classList.add("lit");
    animateGame(
      tile,
      { scale: [1, 1.08, 1] },
      { duration: 0.4, ease: "easeInOut" }
    );
    colorPlay.lights.push(
      window.setTimeout(() => tile.classList.remove("lit"), holdMs)
    );
  }

  function renderColorPhase() {
    if (!dom.colorPhase) return;
    const game = state.colorGame;
    const key = !game
      ? "color.idle"
      : {
          idle: "color.idle",
          watching: "color.watching",
          grew: "color.grew",
          input: "color.yourTurn",
          pass: "color.right",
          fail: "color.failPhase",
        }[game.phase] || "color.idle";
    dom.colorPhase.textContent = t(key, {
      n: game?.input.length || 0,
      total: game?.sequence.length || 0,
    });
  }

  function renderColorResult() {
    if (!dom.colorResult) return;
    const game = state.colorGame;
    clear(dom.colorResult);
    if (!game || !game.outcome) {
      dom.colorResult.hidden = true;
      return;
    }
    dom.colorResult.hidden = false;
    dom.colorResult.append(
      el("p", {
        text:
          game.outcome === "pass"
            ? t("color.right")
            : t("color.wrong", { sequence: sequenceLabel(game.sequence) }),
      })
    );
    if (game.outcome === "pass") {
      const next = Math.min(COLOR_MAX, game.length + 1);
      if (next > game.length) {
        const button = el("button", {
          class: "button primary",
          type: "button",
          text: t("color.next", { n: next }),
        });
        button.addEventListener("click", continueColorRound);
        dom.colorResult.append(button);
      }
    } else {
      const button = el("button", {
        class: "button secondary",
        type: "button",
        text: t("color.retry"),
      });
      button.addEventListener("click", () =>
        startColorRound(recommendedSequenceLength(stored(COLOR_LOSS_KEY)))
      );
      dom.colorResult.append(button);
    }
  }

  /* Plays the current sequence from the beginning. Fresh rounds and grown
     rounds share this loop; token and game identity cancel superseded runs. */
  function playColorSequence(token, game) {
    game.playing = true;
    setColorTilesDisabled(true);
    dom.colorStart.disabled = true;
    (async () => {
      await sleep(500);
      for (const tile of game.sequence) {
        if (
          token !== colorPlay.token ||
          state.colorGame !== game ||
          !game.playing
        )
          return;
        lightColorTile(tile, COLOR_FLASH_MS);
        await sleep(COLOR_FLASH_MS);
        if (
          token !== colorPlay.token ||
          state.colorGame !== game ||
          !game.playing
        )
          return;
        await sleep(COLOR_GAP_MS);
      }
      if (
        token !== colorPlay.token ||
        state.colorGame !== game ||
        !game.playing
      )
        return;
      game.playing = false;
      game.phase = "input";
      game.input = [];
      renderColorPhase();
      setColorTilesDisabled(false);
      dom.colorStart.disabled = false;
    })();
  }

  function startColorRound(length) {
    stopColorPlayback();
    const size = clampSequenceLength(length);
    dom.colorLength.value = String(size);
    const game = {
      length: size,
      sequence: generateColorSequence(size, Math.random),
      phase: "watching",
      playing: true,
      input: [],
      outcome: "",
    };
    state.colorGame = game;
    dom.colorResult.hidden = true;
    clear(dom.colorResult);
    renderColorPhase();
    playColorSequence(colorPlay.token, game);
  }

  /* A passed round keeps the order: append one tile and replay it all. */
  function continueColorRound() {
    const previous = state.colorGame;
    if (!previous?.sequence || previous.length >= COLOR_MAX) return;
    stopColorPlayback();
    const sequence = extendColorSequence(previous.sequence, Math.random);
    const game = {
      length: sequence.length,
      sequence,
      phase: "grew",
      playing: true,
      input: [],
      outcome: "",
    };
    state.colorGame = game;
    dom.colorLength.value = String(game.length);
    dom.colorResult.hidden = true;
    clear(dom.colorResult);
    renderColorPhase();
    playColorSequence(colorPlay.token, game);
  }

  function handleColorTile(index) {
    const game = state.colorGame;
    if (!game || game.phase !== "input") return;
    lightColorTile(index, 220);
    game.input.push(index);
    if (
      !sequencesMatch(game.sequence.slice(0, game.input.length), game.input)
    ) {
      game.phase = "fail";
      game.outcome = "fail";
      store(COLOR_LOSS_KEY, String(game.length));
      syncColorRecommendation();
      renderColorPhase();
      renderColorResult();
      setColorTilesDisabled(true);
      return;
    }
    renderColorPhase();
    if (game.input.length === game.sequence.length) {
      game.phase = "pass";
      game.outcome = "pass";
      renderColorPhase();
      renderColorResult();
      setColorTilesDisabled(true);
    }
  }

  function resetColorGame() {
    stopColorPlayback();
    state.colorGame = null;
    setColorTilesDisabled(false);
    dom.colorStart.disabled = false;
    dom.colorResult.hidden = true;
    clear(dom.colorResult);
    renderColorPhase();
  }

  function initGames() {
    useRecommendedLength();
    useColorRecommendedLength();
    renderColorPhase();
    dom.playNumbers.addEventListener("click", () => {
      if (!dom.numbersGame.hidden) closeTrainerStage();
      else showTrainerStage("numbers");
    });
    dom.closeNumbers.addEventListener("click", closeTrainerStage);
    dom.digitRecommend.addEventListener("click", () => {
      useRecommendedLength();
      dom.digitLength.focus();
    });
    dom.digitStart.addEventListener("click", () =>
      startDigitRound(dom.digitLength.value)
    );
    dom.digitHide.addEventListener("click", () => hideSequence(false));
    dom.digitAnswerForm.addEventListener("submit", (event) => {
      event.preventDefault();
      gradeDigitRound();
    });
    dom.playColors.addEventListener("click", () => {
      if (!dom.colorsGame.hidden) closeTrainerStage();
      else showTrainerStage("colors");
    });
    dom.closeColors.addEventListener("click", closeTrainerStage);
    dom.colorRecommend.addEventListener("click", () => {
      useColorRecommendedLength();
      dom.colorLength.focus();
    });
    dom.colorStart.addEventListener("click", () =>
      startColorRound(dom.colorLength.value)
    );
    dom.colorBoard.addEventListener("click", (event) => {
      const tile = event.target.closest(".color-tile");
      if (tile) handleColorTile(Number(tile.dataset.tile));
    });
  }

  /* ---------- Startup ---------- */

  function cacheDom() {
    const ids = [
      "healthToggle",
      "healthDot",
      "healthSummary",
      "healthPanel",
      "healthDetails",
      "setupAi",
      "refreshHealth",
      "aiSettingsForm",
      "aiProvider",
      "aiModel",
      "aiKeyField",
      "aiApiKey",
      "aiKeyStatus",
      "aiPrivacyNote",
      "saveAiSettings",
      "clearAiKey",
      "openStudy",
      "trainerStage",
      "stagePlaceholder",
      "playNumbers",
      "closeNumbers",
      "numbersGame",
      "digitLength",
      "digitRecommend",
      "digitStart",
      "digitShow",
      "digitSequence",
      "countdownSeconds",
      "countdownFill",
      "digitHide",
      "digitAnswerForm",
      "digitAnswer",
      "digitAutoNote",
      "digitResult",
      "playColors",
      "closeColors",
      "colorsGame",
      "colorPhase",
      "colorLength",
      "colorRecommend",
      "colorStart",
      "colorBoard",
      "colorResult",
      "modeMaterial",
      "modePrompt",
      "modeManual",
      "generationControls",
      "sourceField",
      "promptField",
      "topicPrompt",
      "generatorForm",
      "generatorFields",
      "testTitle",
      "themeToggle",
      "langToggle",
      "attachButton",
      "attachInput",
      "sourceText",
      "sourceCount",
      "questionCount",
      "difficulty",
      "generateButton",
      "exampleButton",
      "generateProgress",
      "generateMessage",
      "typesError",
      "manualType",
      "addManualQuestion",
      "addGenerated",
      "saveDraft",
      "draftCount",
      "draftStatus",
      "draftWarnings",
      "draftList",
      "testsCount",
      "testsList",
      "refreshTests",
      "attemptsList",
      "refreshAttempts",
      "runnerContent",
      "resultContent",
      "confirmDialog",
      "confirmTitle",
      "confirmMessage",
      "confirmAccept",
      "confirmCancel",
      "dialogIcon",
      "toastRegion",
      "view-create",
      "view-tests",
      "view-results",
      "view-runner",
      "view-result",
    ];
    ids.forEach((id) => {
      dom[id] = document.getElementById(id);
    });
  }

  function initPreferences() {
    dom.themeToggle.addEventListener("click", () => {
      applyTheme(
        document.documentElement.dataset.theme === "light" ? "dark" : "light"
      );
    });
    dom.langToggle.addEventListener("click", () => {
      state.lang = state.lang === "en" ? "pt" : "en";
      store("memory-boy-lang", state.lang);
      applyLanguage();
    });
  }

  function init() {
    cacheDom();
    initReveals();
    initNavigation();
    initConfirmDialog();
    initHealth();
    initCreation();
    initGames();
    initPreferences();
    dom.refreshTests.addEventListener("click", () => loadTests());
    dom.refreshAttempts.addEventListener("click", () => loadAttempts());
    window.addEventListener("beforeunload", (event) => {
      if (
        state.runner &&
        ["running", "submitting"].includes(state.runner.phase)
      ) {
        event.preventDefault();
        event.returnValue = "";
      }
    });
    applyLanguage();
    loadHealth();
    loadTests();
    loadAttempts();
  }

  init();
})();

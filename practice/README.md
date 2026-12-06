# 99 Group AI challenge practice

## Task 1 · Rumah123 Instagram caption

Use [prompt-v2.md](task1-instagram/prompt-v2.md) for the next Claude run. It contains the English brief for a caption in Bahasa Indonesia.

[Why the prompt is built this way](task1-instagram/rationale.md) documents the editorial choices, their sources and the observations behind v2.

| Version | Run status | What changed and why |
| --- | --- | --- |
| [v1](task1-instagram/prompt-v1.md) | First Claude caption shared for review | Introduced the KRL commute and two walking routes. The caption opened at 7 p.m., described the homes as “hipotetis,” and mentioned Rumah123 only in a hashtag. |
| [v2](task1-instagram/prompt-v2.md) | Awaiting a Claude run | Reworded the imagined scenario, worked Rumah123 into the tip about testing the walk home at commuting time, and asked for a closing question commuters can answer from experience. |

For the next revision, copy the current prompt to a new numbered file and add a row here recording the change and what prompted it.

## Run both demos

Start in this `practice` folder. The Instagram demo needs Node.js 20 or later. The chat demo uses the Python standard library. On this Windows machine the Miniconda interpreter is available directly.

```powershell
node .\task2-instagram\demo.mjs
& "$env:USERPROFILE\miniconda3\python.exe" .\task3-transcript-chat\app.py demo
```

The Instagram run writes a [Markdown digest](task2-instagram/output/digest-2026-11-30-demo.md) and a [spreadsheet-ready CSV](task2-instagram/output/digest-2026-11-30-demo.csv) using fictional news and fixed model replies. The chat demo retrieves short, hand-written notes based on the four archive speeches. Each note links to its source page. Use live mode below to generate historical paraphrases from the PDFs.

## Task 2 · Rumah123 weekly Instagram workflow

The importable [n8n workflow](task2-instagram/weekly-instagram.workflow.json) has a manual trigger and a Monday 08.00 Asia/Jakarta schedule. Open [editorial.mjs](task2-instagram/editorial.mjs) to study the ranking, model requests and review rules. [build-workflow.mjs](task2-instagram/build-workflow.mjs) embeds those same functions into standalone n8n Code nodes.

| Stage | Decision and output |
| --- | --- |
| Select | Combine Tempo Bisnis, Detik Properti and CNBC Indonesia Market. Keep dated stories from the past seven days. Remove tracking parameters and duplicate URLs or normalized titles. Give title matches more weight than summary matches and send up to eight candidates to Gemini. |
| Edit | The editor evaluates reader benefit and available evidence. An accepted story needs an angle and an audience. The workflow joins model replies to source records by story ID, even if Gemini changes the order. |
| Write | A second Gemini request creates Indonesian hooks, captions, hashtags, image prompts and supporting excerpts for accepted stories. |
| Review | Check caption length, paragraphs, hashtags, CTA, emoji count, promotional guarantees, numeric claims and source excerpts. The digest records reasons for held or rejected stories. An editor can inspect qualitative claims and their evidence. |
| Save | Write one Markdown digest and one CSV per execution. Empty runs produce a digest too. Failed feeds appear as warnings. Missing model replies are held and remain eligible for retry. Successful scheduled executions remember processed stories within the seven-day window. |

### Run with live feeds and Gemini

1. From `task2-instagram`, run `docker compose up -d` and open [local n8n](http://localhost:5678). The included Compose file mounts `output` at the path used by the workflow.
2. In the n8n workflow editor choose **Import from File** and select `weekly-instagram.workflow.json`.
3. Create a **Header Auth** credential. Enter `x-goog-api-key` as the header name and your Gemini API key as the value. Select that same credential in **Gemini editor** and **Gemini copywriter**. The model ID appears in each node’s request URL.
4. Choose **Execute workflow** and inspect `output/digest-<Jakarta date>-<execution ID>.md` and its CSV. Check feed warnings if the digest is empty. Publisher feed URLs can be edited directly in their RSS nodes.
5. Publish the workflow when you want the weekly schedule to run. n8n persists workflow static data on successful production executions. Manual editor runs can therefore revisit the same stories.

After editing the logic, regenerate the export and check it before reimporting.

```powershell
node build-workflow.mjs
node demo.mjs
node test-workflow.mjs
```

**Practice the review step.** In the sample digest, the apartment tour draft predicts a 20% price rise. Trace the number from the generated copy to the supplied article. The digest records both the unsupported percentage and the promise of a price increase.

## Task 3 · Lee Kuan Yew transcript chatbot

The practice corpus contains four English-language speeches or translations selected from the National Archives of Singapore. The [source manifest](task3-transcript-chat/sources.json) lists the titles, dates and PDF links. Extend it with more archival transcripts to cover additional topics.

| Code | What to follow |
| --- | --- |
| [corpus.py](task3-transcript-chat/corpus.py) | Fetch and cache the PDFs. Extract text by physical PDF page. Split pages into 180-word passages with 35-word overlaps so each passage keeps an unambiguous citation. |
| [retrieval.py](task3-transcript-chat/retrieval.py) | Embed passages in batches and store them in Chroma. Retrieve up to 20 semantic neighbors, rank those candidates by BM25, then combine the two rankings and keep six passages. A successful rebuild switches the active index in one step. |
| [gemini.py](task3-transcript-chat/gemini.py) | Send embedding and structured generation requests. Retry transient provider errors. The default ID for text generation is `gemini-3.5-flash-lite`. The default embedding model is `gemini-embedding-001` with 768 dimensions. |
| [app.py](task3-transcript-chat/app.py) | Resolve follow-up questions, generate a first-person historical paraphrase, check cited passage IDs and exact evidence, then ask Gemini to verify that the cited passages support the answer. Failed evidence checks produce an explicit refusal. The CLI and Gradio share the same live answer function. |

### Run the live chatbot

From `task3-transcript-chat`, use Python 3.12. With `uv` installed, these PowerShell commands create an isolated environment. Enter your Gemini key at the prompt.

```powershell
uv venv --python 3.12 .venv
uv pip install --python .\.venv\Scripts\python.exe -r requirements.txt
$env:GEMINI_API_KEY = [System.Net.NetworkCredential]::new('', (Read-Host 'Gemini API key' -AsSecureString)).Password
.\.venv\Scripts\python.exe app.py ingest
.\.venv\Scripts\python.exe app.py ask "What housing target did Lee describe at Tiong Bahru?"
.\.venv\Scripts\python.exe app.py serve
```

Ingestion fetches each PDF once and stores it under `data/pdfs`. If the archive is inaccessible from your network, download the PDFs using the links in `sources.json` and place each one there as `<id>.pdf`. Repeating ingestion reuses a completed index when the extracted corpus and embedding model match. To use another compatible generation model, set `GEMINI_MODEL` before starting the app. `GEMINI_EMBED_MODEL` accepts text embedding models supporting the same retrieval task types and 768 dimensions.

To try the Gradio interface with the practice notes, run `.\.venv\Scripts\python.exe app.py serve --demo`. For local verification, run `.\.venv\Scripts\python.exe -m unittest -v test_rag`. The integration test builds small PDF fixtures, extracts their text and queries a real Chroma database using deterministic test vectors.

**Practice the evidence check.** Ask “What housing target did Lee describe at Tiong Bahru?” and open the citation on page 2. Then ask “Which cryptocurrency exchange did he recommend in 2024?” The first question has archival support. The second should return the insufficient-evidence response.

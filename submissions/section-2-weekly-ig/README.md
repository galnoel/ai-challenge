# Rumah123 · Properti Minggu Ini

**Section 2 · Option A · Weekly IG Post Generator**

A weekly n8n workflow reads Indonesian property news and produces an Instagram caption and a 1080 × 1350 cover for each accepted story. The December 6, 2026 edition contains two posts based on December 4 reporting by detikProperti. One explains what developers proposed for middle-class mortgages. The other turns a property analyst’s advice about location into a school-run check a family can try during a viewing.

[Mortgage post cover](sample/output/digest-2026-12-06-edition-S1.png) · [School-route post cover](sample/output/digest-2026-12-06-edition-S2.png) · [Edition with evidence and editorial decisions](sample/output/digest-2026-12-06-edition.md)

## Fill in Section 2

Select **Option A — Weekly IG Post Generator**. Open each file below and paste its full contents into the corresponding field. Review the first-person build notes in the third answer so they reflect how you would describe the project.

| Form field | File to copy |
| --- | --- |
| Submit your output | [01-generated-posts.txt](01-generated-posts.txt) contains both complete captions, dated source links and a description of each cover. |
| Submit your repo/workflow | [weekly-instagram.workflow.json](weekly-instagram.workflow.json) is the importable export. It includes the code and deployment instructions for the cover renderer in the **Self-hosting files** note. The challenge accepts this JSON directly. |
| Key prompts and descriptions on AI usage | [03-prompts-and-ai-usage.txt](03-prompts-and-ai-usage.txt) includes both system prompts, the actual user messages for this edition, response schemas, model choice, observed failures and the next evaluation. |

The two optional link fields may be left blank. The form text gives the evaluator the captions and prompts even when the images are only available locally.

## How a week runs

| Stage | What happens |
| --- | --- |
| Collect | Every Monday at 08:00 Asia/Jakarta, or on a manual run, n8n combines RSS items from detikProperti, Tempo Bisnis and CNBC Indonesia Market. The workflow records unavailable feeds and can continue with the others. |
| Select | Keep stories published in the preceding seven days. Strip tracking parameters, deduplicate URLs and normalized headlines, and rank housing terms in titles ahead of matches in snippets. The cap of eight candidates limits the input size for a weekly batch. |
| Edit | Gemini 3.5 Flash-Lite evaluates each candidate’s evidence and value to a buyer, owner or renter. A promotion or a second account of the same event can be rejected. Each accepted ID gets an audience and an angle. |
| Write and check | The writer receives only accepted IDs and their source records. It returns a headline, one or two attributed news sentences with supporting excerpts, a tip, a reader question and hashtags. The checks match by ID, validate excerpts and numbers, and flag common phrases that turn a proposal into an available offer. A human editor reviews meaning and attribution before publication. |
| Deliver | A Markdown digest and CSV record the results. Each ready draft also gets an editable SVG and a PNG. The headline supplies the cover text. A private Node/Sharp service renders the image. Held drafts carry a reason and can be retried while the article is current. |

The practice build used fictional stories and longer hashtag lists. For the application edition, the headline has to work on a cover, the hashtags identify the brand and topic, and the question invites readers to draw on their own housing search. The challenge sets the topic and weekly cadence. Monday morning, the word checks, candidate cap and hashtag range are implementation choices.

## Run the example locally

Run these commands from this folder with Node.js 22.12 or newer.

```sh
node replay.mjs
node test-workflow.mjs
```

The replay uses the publication dates, source notes and recorded Codex responses in [sample](sample/). It fixes the edition date so it will still work next month. It regenerates the two form text files, digest, CSV and both SVGs. The tests exercise the JavaScript embedded in the n8n export, including missing feeds, stale and duplicate articles, reordered responses, unsupported claims and retry behavior.

The following commands regenerate the included PNGs through the same HTTP renderer the live workflow uses.

```sh
npm install --no-save --package-lock=false sharp@0.35.5
node replay.mjs --png
```

## Run with live news and Gemini

1. Start Docker and run `docker compose up --build -d` in this folder. The Compose file mounts `output/` for n8n and makes the renderer available inside the Compose network.
2. Open [local n8n](http://localhost:5678), finish its local account setup if prompted, and import `weekly-instagram.workflow.json` using **Import from File**.
3. Create a **Header Auth** credential named as you prefer. Its header name is `x-goog-api-key` and its value is your Gemini API key. Assign it to **Gemini editor** and **Gemini copywriter**. Both nodes specify `gemini-3.5-flash-lite`. [Google model documentation](https://ai.google.dev/gemini-api/docs/models/gemini-3.5-flash-lite)
4. Choose **Execute workflow** and open the new digest in `output/`. Its filenames carry the Jakarta date and execution ID. Feed warnings, held drafts and rejections remain visible, including on weeks with no ready posts. On Linux, the bind-mounted output directory must be writable by the container’s node user (UID 1000).
5. Publish the workflow in your n8n instance to enable its Monday schedule. Successful scheduled runs remember ready and rejected stories within the lookback window. Manual tests can revisit the same articles. [n8n static data documentation](https://docs.n8n.io/code/cookbook/builtin/get-workflow-static-data/)

The included edition used article notes checked against their publishers and prompted Codex responses. The local replay, PNG renderer and exported code-node checks ran successfully. The full live RSS → n8n → Gemini execution requires network access, a running Docker engine and a Gemini credential. It has not been verified in this workspace.

## Update the workflow

The ranking, prompts and checks live in [editorial.mjs](editorial.mjs). [cover.mjs](cover.mjs) defines the portrait layout. [build-workflow.mjs](build-workflow.mjs) embeds these functions into the export. After editing them, run `node build-workflow.mjs`, `node replay.mjs` and `node test-workflow.mjs`. A prompt change calls for new model responses before the sample can be described as an execution of that prompt.

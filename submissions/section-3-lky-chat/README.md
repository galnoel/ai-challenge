---
title: What would Lee Kuan Yew do?
sdk: gradio
sdk_version: 5.50.0
app_file: app.py
python_version: "3.12.12"
---

# What would Lee Kuan Yew do?

[Try the public chatbot](https://huggingface.co/spaces/galnoel/lee-kuan-yew-chatbot). Ask “How did you get to your grandfather's rubber estate at Chai Chee as a child?” and open the article linked under the answer.

I built an English-language chatbot that answers in Lee Kuan Yew's first person and links each historical paraphrase to the passage behind it. I used retrieval-augmented generation (RAG) with a local language model. The archive supplies the historical evidence at question time. The model weights come from Qwen.

The [recorded evaluation](evaluation-run.json) contains the questions, retrieved passage IDs, final replies and source links.

## What the bot reads

I selected seven sources spanning Lee's early political career and his later writing. The full URLs and extraction boundaries are in the [source manifest](sources.json).

| Material | What I indexed |
| --- | --- |
| Four National Archives of Singapore speeches, 1965–1969 | All 30 physical PDF pages across the Careers Exhibition, Everton Park, Geylang Serai and Tiong Bahru transcripts. The Geylang Serai transcript is an English translation. |
| *The Singapore Story* | One memoir paragraph read into Singapore Hansard on 26 May 2009, column 307. I selected the words attributed to Lee and excluded the surrounding parliamentary argument. The citation date is the date of the reading. |
| S. Rajaratnam Lecture, 2009 | The “Rebalancing the world” section, including Lee's account of how US and Chinese interests differed. |
| “The world is truly a global village,” 2012 | Lee's bylined Forbes Asia article as reprinted by Singapore's consulate in Shanghai. It connects the Greek debt crisis to Singapore's exports and describes a childhood journey to Chai Chee. |

## From question to citation

1. I download each source once and extract it locally. PDF passages retain their physical page number. Web passages retain their section and opening words so the reader can locate the text. The index has 57 passages. A rebuild replaces the active index after all seven sources parse successfully. [Ingestion](ingest.py)
2. I rank all passages using BM25 over the text, title, date and locator. A question such as “Which amenities did that plan include?” also uses terms from the preceding question and gives its cited passage a boost. This is a one-turn heuristic. [Retrieval](retrieval.py)
3. I give Qwen each of the top four passages separately and ask whether it contains enough evidence to answer. I compare its next-token scores for “Yes” and “No” and select the strongest positive result. When the question names a year, I require that year in the source date or passage. [Model interface](model.py)
4. Qwen writes a first-person paraphrase from the selected passage. I ask it to check the proposed answer against the same evidence in a separate pass. My code supplies the citation from the selected record. A failed check returns an insufficient-evidence response. The same model makes both judgments, so a second pass can still miss an error. [Chat and prompts](app.py)

## Run it locally

The Space targets Python 3.12 and PyTorch 2.8.0 with Qwen2.5-1.5B-Instruct. I recorded the evaluation below on my laptop with Python 3.11 and PyTorch 2.5.1. The weights are about 3.1 GB. I chose this model so I could run inference on a laptop with 4 GB of GPU memory. The code also supports CPU inference. Internet access is needed to install dependencies and download the sources and weights. Chat and evaluation run locally after setup.

From this directory, these PowerShell commands create an environment for a fresh checkout. A CUDA-enabled PyTorch 2.8.0 installation enables the GPU path.

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\hf.exe download Qwen/Qwen2.5-1.5B-Instruct config.json generation_config.json model.safetensors tokenizer.json tokenizer_config.json vocab.json merges.txt --revision 989aa7980e4cf806f80c7fef2b1adb7bc71aa306 --local-dir data/model
.\.venv\Scripts\python.exe ingest.py
.\.venv\Scripts\python.exe app.py serve
```

Open the local address printed by Gradio. For a terminal conversation, run `app.py chat` with the same Python executable. This command runs a single question.

```powershell
.\.venv\Scripts\python.exe app.py ask "Why did you want to become a lawyer?"
```

I keep downloaded source files, model weights and the generated index under the ignored `data/` directory. If a source host is unavailable, the ingestion error gives its URL and local filename. A saved copy at that path can be used on the next run. Use `ingest.py --refresh` to fetch new copies.

## Hugging Face Space

I configured this directory as the root of a Gradio ZeroGPU Space. I select ZeroGPU in the Space settings, and the chat callback requests a GPU only while answering. Running `app.py` without a subcommand starts the browser chat. The app builds the passage index on first launch and downloads Qwen from the Hub at the pinned revision if local weights are absent. It binds to the Space interface when `SPACE_ID` is set and keeps the localhost binding for local runs. The first launch needs internet access to fetch the seven sources and model weights.

I keep generated indexes, downloaded source files and model weights out of the Space repository. The `.gitignore` excludes the local `data/` directory; I upload the application files, `requirements.txt`, source manifest and this README instead.

## Reproduce the evaluation

```powershell
.\.venv\Scripts\python.exe -m unittest -v test_archive
.\.venv\Scripts\python.exe evaluate.py --retrieval-only
.\.venv\Scripts\python.exe evaluate.py --report data/my-evaluation.json
```

I labelled the [evaluation questions](cases.json) with expected source pages or paragraphs, answer concepts and cases that should be declined. The [evaluation script](evaluate.py) measures source retrieval, cited answers that contain the expected concepts, and abstention on unsupported questions. The retrieval-only run uses the preceding search's top result for follow-ups. The full run uses the preceding chatbot reply. Source-file hashes accompany the recorded outputs so I can identify a changed download.

| Check | Development questions | Four later holdout questions | Total |
| --- | --- | --- | --- |
| Expected passage in the top four | 9/9 | 3/3 | 12/12 |
| Answer with expected citation and concepts | 7/9 | 2/3 | 9/12 |
| Declined an unsupported question | 3/3 | 1/1 | 4/4 |

## What I learned from the runs

My first prototype asked the 1.5B model to produce structured JSON with an answer and a supporting quotation. On the lawyer question it returned fluent prose and the parser discarded it. I moved citation assembly into Python and split the model's work into passage selection, paraphrasing and a yes/no evidence check.

In another run, a 115-word window at Everton Park ended just as Lee began to explain which audience mattered most. In the Tiong Bahru speech, another window lost the plan's start year. I changed PDF extraction to keep each of these short pages together. In the final run the bot still declined both the annual housing target and the amenities follow-up, even though it retrieved the right page. It also declined the question about US and Chinese consumer spending.

I read the generated replies as well as the scores. On the Everton Park audience question the final reply correctly picked the residents, then reversed the relationship between the residents and the government's survival. The source and keyword checks passed. The US–China answer also added strategic cooperation beyond what its selected paragraph says. I would next label individual claims for support and test an independent verifier on these two errors and the three unnecessary refusals. The small evaluation covers selected topics in this archive.

I also ran a two-turn conversation through the local Gradio endpoint and tested the conversation reset. The first reply correctly described the childhood trip by bullock cart. The follow-up found the ten-minute comparison by car, but recast the comparison as a personal trip. That distinction is another case I would include in a claim-level evaluation.

# 99 Group AI Engineer Intern application

This workspace is for the MagangHub Batch 3B application to the **AI Engineer Intern (Jakarta)** role at 99 Group, listed by PT. Web Marketing Indonesia. Rumah123 is the Indonesian property brand used in the challenge. This is an applicant's project.

- Role listing: https://maganghub.kemnaker.go.id/magang-nasional/lowongan/ai-engineer-intern-jakarta-01a207e9-b08b-73d8-8f7b-1da2d99afbe4
- Assignment: https://challenge.rumah123.com/aic

## Section 1 — Instagram Post Generation

Use AI to create one Instagram post for Rumah123, described in the assignment as Indonesia's leading property platform. Keep its voice professional, trustworthy and relatable to property seekers. Make the post fun to read and give readers a reason to like it or leave a comment.

Choose any audience, such as Gen Z, millennials, first-time buyers or investors, and any relevant topic, such as buying a first home, KPR (mortgage) tips or property trends. Write a prompt, run it through an AI tool and submit the best output. The field descriptions come from [tasks.md](tasks.md).

- **Target Audience & Topic (required).** State who the post is for and what it covers. For example, a post for millennial first-time buyers could explain how KPR works and how to improve their chances of approval.
- **Your AI Prompt.** Paste the exact prompt used to generate the post. A strong prompt specifies the brand voice, audience, tone and any other requirements.
- **Your Generated Instagram Post.** Paste the final AI-generated caption exactly as it would appear on Instagram, including any hashtags and emojis.
- **AI Model / Tools Used.** Name the model and tools used to generate the post.
- **Screenshot of AI Output (optional).** Upload an image of the tool generating the post, such as a screenshot of the ChatGPT conversation.

## Section 2 — Tool/Workflow Building

Choose one project and build a complete solution using AI tools and workflows. The applicant selected **Option A, Weekly IG Post Generator**.

### Project choices

- **Option A — Weekly IG Post Generator (selected).** Automatically generate Instagram posts from the latest property news. n8n and Flowise are suggested tools. Other tools are allowed.
- **Option B — Automated Refinancing Call System.** Build a system that calls 100 users per day to ask whether they are interested in refinancing (“takeover”) to reduce their mortgage interest rate and monthly payments. Consider how the dialogue would establish whether the user has an existing KPR and how long they have had it. Suggested tools include Bland and Retell.
- **Option C — Employee Quiz Builder.** Build a system that takes a topic as input and generates a property-industry knowledge quiz for 99 Group employees. Example topics include “Top skills of a property agent in 2025” and “Property market updates in Jakarta.” Suggested tools include v0, Replit and Manus.

### How the evaluator gives credit

The AI evaluator can read text entered in the form and open public GitHub repositories. Work it cannot access earns no credit. The form identifies inaccessible work as the most common reason good submissions receive lower scores.

- Put code in a public GitHub repository and verify the link while signed out. A private or email-shared repository counts as missing code.
- Google Drive, Google Docs and Dropbox links are inaccessible to the evaluator. A PDF of prompts shared through Drive earns zero credit. Paste the prompts directly into the form so they can be scored.
- Paste actual prompts as text. Screenshots of code or prompts cannot be read. If a link is the only way to share an item, describe what it contains and summarize the important parts in the text box.
- Describe the build in the applicant's own words. Include what went wrong and what the applicant would change. Specific observations from building and running the workflow carry more weight than a polished summary.
- Code and no-code builds both count. For an n8n or Flowise build, export the workflow JSON into the public repository so the evaluator can inspect its logic. The repo/workflow field also accepts the complete export as pasted text.

### Section 2 form fields

| Field | What to enter |
| --- | --- |
| Choose Your Project (required) | Select Option A, Weekly IG Post Generator. |
| Submit your output (required) | For Option A, paste the generated Instagram posts. The field also accepts recorded AI-generated calls for Option B or a quiz-generator link for Option C, and mentions demo links. |
| Submit your repo/workflow (required) | Provide a public GitHub URL or paste the complete exported workflow JSON. Examples include an n8n workflow, a Retell or Bland workflow, or a v0 or Replit repo. A hosted n8n Cloud or Flowise Cloud canvas link alone cannot be opened by the evaluator. |
| Key prompts and descriptions on AI usage (required) | Paste the actual system and user prompts as text, then explain which model was used and why. This field is scored on its text. |
| Any repo (optional) | Link to any additional repository. Human-written, AI-written and hybrid work are all accepted here. |
| Any other documents (optional) | Link to supporting documentation, workflow or architecture diagrams, or other explanatory materials. Summarize essential details in the form. |

## Section 3 — “What Would Lee Kuan Yew Do?” Challenge

**This section is required.** The form includes an “I am attempting this challenge section” checkbox. A blank Section 3 makes the entire submission incomplete and unscored, regardless of the work in Sections 1 and 2. If time is short, submit a partial implementation with notes on what the applicant would do next. A partial attempt can be scored.

Build a chatbot trained on Lee Kuan Yew's speeches, memoirs and articles. Users should be able to ask about life, geopolitics, history or any other topic and receive a response as if Lee Kuan Yew were answering. Text responses are sufficient. Flowise or any other tool may be used. Retrieval-augmented generation (RAG) and evaluation (Eval) are suggested for bonus credit.

The evaluator uses this section to assess the applicant's implementation skills. Describe what was actually implemented so the evaluator can assess the work beyond the choice and assembly of tools.

### Section 3 form fields

- Lee Kuan Yew Chatbot Implementation *
  - Provide demo links, chat examples, or detailed description of your LKY chatbot implementation...
- Repository/Workflow Links
  - https://github.com/your-lky-chatbot — public
- Technical Approach & Implementation Notes
  - Describe your RAG implementation, evaluation methods, data sources, model choices, and technical architecture...

## Working in this folder

- `practice/` contains earlier exercises, fictional demo data and experiments.
- `submissions/section-2-weekly-ig/` contains the final workflow, reproducible example and form materials. Its README is the entry point.
- `submissions/section-3-lky-chat/` contains the Lee Kuan Yew chatbot submission.
- Write each submission project's README in the applicant's first-person voice for the evaluator. Explain what I built, why I made specific choices, what I verified and how a reader can reproduce the result. Keep advice addressed to me, including form-filling instructions, in a separate file with a descriptive name such as `APPLICANT-SUBMISSION-GUIDE.md`.
- Write code comments in the applicant's voice, as a developer maintaining the project. Use comments to explain technical details such as a non-obvious constraint or the reason for an implementation choice. Keep AI-to-applicant explanations, coaching and handoff notes out of source code. Put them in chat or a clearly named applicant guide.
- Write the posts in natural Bahasa Indonesia for Rumah123 readers. Keep technical documentation and prompt rationale in English. Record where editorial choices came from and distinguish them from assignment requirements.
- Before making a project decision, tell the applicant in chat what you propose and why. You may then proceed with in-scope implementation choices. Get the applicant's approval before expanding the assignment, spending money beyond an agreed setup, publishing anything externally, or sending the application.
- After each task, explain in chat what you changed, where to find it, what you verified and any remaining limitations. Give the applicant concrete next steps, with the relevant file or command when helpful. If the task is complete and no action is needed, say so.

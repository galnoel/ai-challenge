# Why the prompt is built this way

The Section 1 brief asks for one Rumah123 Instagram post that feels professional, trustworthy, relatable and fun, and gives people a reason to engage. It leaves the audience and topic open. The form asks for the exact prompt and the generated caption, including hashtags and emojis. The word, emoji and hashtag counts below are editorial choices for this post.

## Decisions behind v1

**Why under 130 words?** The reader needs room for an evening commute, two routes, one viewing tip and a closing question. I chose a round ceiling to keep that small story moving. There was no test behind the precise number 130. The first Claude caption fit all four pieces into 97 words, counting numerals as words and excluding emojis and hashtags. That shows the ceiling was workable for this draft. Its effect on likes or comments is unmeasured.

**Why up to two emojis and three to five hashtags?** Two emojis leave room for a visual cue at the opening and another at the question. A short hashtag line can cover the brand, the housing topic and the commuter audience. The first run used 🚆 and 👇 plus four hashtags. Those counts are flexible defaults. The reason to include #Rumah123 specifically is to identify whose post the reader is seeing.

**Why these buyers and these two routes?** Someone buying a first home and taking the KRL every day has a concrete reason to question a listing that says “dekat stasiun.” Giving both homes a suitable price keeps the choice focused on the walk. A busy crossing and a continuous sidewalk are details a buyer can check at a viewing. The prompt leaves the choice open because reasonable commuters can value those details differently.

**Why an English brief and an Indonesian caption?** English headings and subpoints reflect the author's preferred way to document the instructions. Writing the caption in everyday Indonesian and addressing the reader as “kamu” fits the chosen audience. Separate headings make the audience, scenario and output rules easy to find. Asking for the caption alone gives the author clean text to paste into the form. [OpenAI guidance on prompt structure](https://developers.openai.com/api/docs/guides/prompt-engineering)

## What the first Claude run changed in v2

| What appeared in v1 | Decision in v2 | Why |
| --- | --- | --- |
| “Bayangkan dua rumah hipotetis” | Give a short example of how a friend might introduce the choice. | “Bayangin” already signals an imagined situation. The word “hipotetis” made an otherwise conversational post sound like an exercise. |
| “Dua-duanya masuk akal, tergantung rutinitasmu.” Rumah123 appeared only in a hashtag. | Move directly from the routes to a viewing tip for a home the reader found on Rumah123. | Trying the walk at the usual hour gives the reader something to do with a saved listing. It also gives the brand a useful place in the story. |
| “Pilih Rumah A atau B, dan apa alasanmu?” | Invite a one-sentence reply about the reader’s own walk home. | Tony used a question readers could answer from experience. A commuter can name the crossing or stretch of sidewalk that would decide their choice. |

Tony’s example informed the practical brand mention and the closing question. Anthropic’s guidance supports explaining the reader’s situation and using a short example when tone is hard to describe. The next Claude run will show how those changes affect the wording. [Tony’s Section 1 prompt](https://github.com/Toni2411/99-group-ai-challenge/blob/main/section1-instagram/prompt.md) · [Anthropic’s prompting guide](https://claude.com/resources/articles/best-practices-for-prompt-engineering)

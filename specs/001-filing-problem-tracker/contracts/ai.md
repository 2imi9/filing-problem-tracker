# Contract: AI features

The app calls the Claude API in three places, all through `callClaude` in `src/server/ai/client.ts`. The model is one setting (`AI_MODEL`, default `claude-fable-5-2`). The rule behind all three is constitution principle III: the model chooses and words things, the code computes and checks.

How every request is built: no `thinking`, `temperature`, `top_p` or `budget_tokens`; tools use `tool_choice: auto` with strict schemas, or the reply uses a structured output format; no assistant prefill; `stop_reason` is checked before the content is read; server-side `fallbacks: "default"` with the beta `server-side-fallback-2026-07-01`; `output_config.effort` is set every time (`low` for classify and compose, `medium` for summary).

1. **Classify** imported rejection reasons. Structured output: for each row id, zero or more problems from the fixed list plus `confidence: high | medium | low`. Anything unknown, empty, malformed or low confidence becomes "Needs review". Each distinct wording is sent once, in batches of up to 40. Reasons that fail the personal-data check are never sent, and the keyword rules answer for any row the model does not.
2. **Summary** for court leaders. The input is counts worked out on the server, nothing else. The system prompt says: describe only the numbers given, invent nothing, no legal advice, no advice to filers, and begin with "The sample data shows" in demo mode. The server then discards the summary if it contains a number that was not in its input, reads as advice, or (in demo mode) does not say the numbers are sample data. The page shows "Summary unavailable".
3. **Compose** the workspace. One tool per panel type with a strict JSON schema, plus the reference lists in the system prompt. The model only chooses panel types, filters and short titles. It never writes a number; `computePanel` does. Every tool call is validated with the `PanelSpec` schema and dropped if it fails. At most 6 panels per request. A request that looks like it holds personal data is not sent, and if nothing valid comes back the keyword matcher answers.

**Local classify (prototype).** Classify can run on a decision model served at `POST /v1/systemone` in place of the Claude API: Kev-0.8B, on a Mac or the Hugging Face Space. Keyword rules run first. Each row they cannot sort is one Choice question with one option per problem, described by its fixed reason ("The note says the filing or a page is not signed."), plus "None of these". The top pick is kept only if it is on the list and its confidence is at least Kev's cut-off (0.15, high from 0.5); anything else stays Needs review. The cut-offs come from `scripts/check-space.py` on the made-up notes in `tests/space/notes.csv`. The model never writes free text, so a reason cannot invent facts. The page says which rows the model sorted ("Kev (AI)", or the name of the model the server reports), shows the reason under each ("because the note says the filing or a page is not signed"), and states in its footer where AI is and is not used.

**Live suggestion (prototype).** On Tag a filing, the keyword rules suggest a problem as the clerk types a note, quoting the words they matched. Where the model is served, after typing pauses for 0.7 seconds the page asks it the same Choice question and shows its pick with the fixed reason and a confidence word; if it is unsure, the rules' suggestion stays and says so. Kev writes no text of its own. Nothing is ticked until the clerk clicks Accept; to disagree, the clerk ignores it and ticks other problems. The note is cleaned before it is sent or saved: what looks like a name, case number, phone number or email is replaced with a placeholder, and the page says what it took out. A saved entry records which problems came from an accepted suggestion and why. The page looks for the model only where it is served at the same address as the model: `localhost` (`scripts/serve-local.py`) or a Hugging Face Space (`space/server.py`). A copy opened as a file never calls it. On `localhost` no reason text leaves the machine; on a Space it goes to that Space, so use made-up data there.

Without `ANTHROPIC_API_KEY` every feature uses its fallback: keyword rules for classify, "Summary unavailable" for summary, keyword matching for compose. The app is fully usable with no key.

## What the model sees

| Feature | Sent | Never sent |
|---|---|---|
| Classify | Reason text that passed the personal-data check, and the list of problems | Notes, refused reasons, county, date, form, who imported it |
| Summary | Counts and percentages, the filters in words, today's date and, when a recorded change is picked, its name, date, county, case type and before and after averages | Any single filing, notes, reasons, who is asking |
| Compose | The typed request, today's date, the recorded changes, the order of counties by volume, and the reference lists | Any filing, any count, notes, reasons |

Text from people is placed in the prompt as marked data with angle brackets escaped. The name of a recorded change is written by an admin and is sent as typed. Nothing the model writes is shown to litigants; there is no litigant-facing page. The server logs sizes, the model id, the stop reason and token counts for each call, never prompts or replies.

Rate limit: 20 AI requests per person per minute by default; over it, 429 with `Retry-After`.

# PageLight — Final Hackathon Submission

## Project Name
**PageLight**

## Tagline
*Every Page, A New Possibility.*

## Track
**Track 1 — Read More Books** (Sarvam AI Year-End Hackathon)

## One-Line Description
PageLight is an AI-powered reading companion that helps people read, understand, remember, and enjoy books through personalised AI assistance, persistent book memory, and multilingual voice interaction.

---

## Problem Statement
Millions of people want to read books but face distinct barriers:
- Complex paragraphs and unfamiliar vocabulary interrupt comprehension.
- Readers forget earlier chapters, concepts, and characters after breaks.
- Long books feel intimidating to people who have not built a reading habit.
- Small text, visual fatigue, and cluttered interfaces create accessibility barriers for middle-aged and older readers.
- Younger readers often prefer engaging, bite-sized, or audio-supported digital experiences.

---

## Target Audience
PageLight is built as **one unified platform** for four reader groups:
1. **Aspiring readers** who struggle with comprehension, vocabulary, and reading continuity.
2. **Beginners** building a sustainable reading habit with short, approachable explanations and recaps.
3. **Middle-aged and older readers** who benefit from large fonts (16px–28px), adjustable line spacing, high-contrast/sepia themes, and audio narration.
4. **Young entertainment-oriented readers** who enjoy engaging storytelling, voice Q&A, and accessible discovery.

---

## Solution
PageLight combines a distraction-free browser book reader (PDF & TXT) with local IndexedDB book memory and three Sarvam AI models:
- Upload text-based PDFs (up to 20 MB) or TXT files (up to 2 MB) processed locally in the browser.
- Read comfortably with customizable font size, line spacing, themes (Paper, Warm Sepia, Dark, High Contrast), bookmarks, and automatic progress resumption.
- Highlight any paragraph to get a simple, passage-grounded explanation in English or Telugu.
- Reopen any book to get a spoiler-safe **"Where You Left Off"** recap, **"Summarise This Section"**, **"Ask Your Book"** with `[Page X]` citations, and **Concepts & Characters** notes.
- Speak questions with **Saaras v4** and listen to book pages or AI answers with **Bulbul v4 Flash**.

---

## Sarvam AI Products Used

### 1. Sarvam 105B (`sarvam-105b`)
- **Endpoint:** `POST https://api.sarvam.ai/v2/chat/completions` (via `POST /api/reading-assistant`)
- **Inputs:** Selected passage or locally retrieved visited-page excerpts (≤ 8,000 chars), reader question/task (`explain`, `ask`, `summarize`, `recap`, `extract_notes`), and language (`English` or `Telugu`).
- **Outputs:** Grounded explanations, section summaries, contextual recaps, book Q&A answers with page citations, and extracted concept/character notes rendered in `ReadingAssistant` and `BookCompanionPanel`.

### 2. Sarvam Saaras v4 (`saaras:v4`)
- **Endpoint:** `POST https://api.sarvam.ai/speech-to-text` (via `POST /api/voice/transcribe`)
- **Inputs:** Browser-recorded audio clip (≤ 25s, normalized MIME e.g. `audio/webm` / `audio/mp4`) and language option (`unknown` Auto Detect, `en-IN`, or `te-IN`).
- **Outputs:** Editable speech transcript preserving English and Telugu Unicode script, which populates the question box for review before querying Sarvam 105B.

### 3. Sarvam Bulbul v4 Flash (`bulbul:v4-flash`)
- **Endpoint:** `POST https://api.sarvam.ai/text-to-speech` (via `POST /api/voice/speak`)
- **Inputs:** Book page text, selected passage, or AI response chunked at paragraph/sentence boundaries (≤ 2,200 chars/chunk, hard limit 2,500 chars), `languageCode` (`en-IN` or `te-IN`), validated persona `speaker`, and `pace`.
- **Outputs:** Binary `audio/mpeg` streamed sequentially into the reader's `AudioNarrationBar` with Play, Pause, Resume, Stop, Replay, and speed controls.

---

## Technology Stack
- **Frontend:** Next.js `16.5.3` (App Router, Turbopack), React `19.3.1`, TypeScript, Tailwind CSS `4.3.3`, Lucide React
- **Document Processing:** `pdfjs-dist` (local same-origin worker `/pdf.worker.min.mjs`) + UTF-8 TXT sectioner
- **Persistence:** Browser IndexedDB (`pagelight-books-db` v2: `books` & `book_memories` stores) + `localStorage` (`pagelight:reading-preferences:v1`)
- **Backend & AI:** Next.js Route Handlers, Sarvam `105b`, `saaras:v4`, `bulbul:v4-flash`
- **Testing:** Vitest `5.1.2`, Testing Library, `jsdom`, `fake-indexeddb`

---

## Links & Team
- **Live Demo:** https://page-light-green.vercel.app
- **Public GitHub:** https://github.com/santhoshdesu23/page-light
- **Demo Video:** `[Add recorded demo video URL here]`
- **Team:** `[Add teammate names and roles here]`

---

## Known Limitations
- **Scanned PDFs:** Only text-based PDFs are supported; image-only/scanned PDFs are detected and rejected with an informative message (OCR is planned for future work).
- **Local-Only Storage:** Books, reading history, `BookMemory`, and preferences live in browser IndexedDB/`localStorage` and do not sync across devices.
- **Lexical Retrieval:** "Ask Your Book" uses local BM25-style keyword retrieval over visited pages rather than semantic vector embeddings.
- **Voice Constraints:** Voice questions use clip-based REST transcription (≤ 25s) on browsers supporting `MediaRecorder`, and TTS audio is generated lazily per requested page or AI answer.

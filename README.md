# PageLight
*Every Page, A New Possibility.*

> **Sarvam AI Year-End Hackathon — Track 1: Read More Books**  
> **Live Demo:** https://page-light-green.vercel.app  
> **GitHub:** https://github.com/santhoshdesu23/page-light

---

### 1. Project Overview
PageLight is an AI-powered reading companion designed to make reading accessible, understandable, memorable, and enjoyable. Readers can upload their own PDF or TXT books, customize typography and themes, highlight difficult passages for instant explanations, build persistent per-book reading memory with spoiler protection, speak questions by voice, and listen to pages or AI answers aloud.

### 2. Problem Statement
Millions of people want to read more books but face recurring barriers:
- Complex paragraphs and unfamiliar vocabulary break concentration.
- Readers forget earlier chapters, concepts, and characters after interruptions.
- Long books feel intimidating for people without an established reading habit.
- Small text, visual discomfort, and cluttered interfaces create barriers for middle-aged and older readers.
- Younger readers often prefer engaging, conversational, or audio-supported digital experiences.

### 3. Target Audiences
PageLight is **one unified platform** supporting four reader groups:
1. **Aspiring readers** who struggle with comprehension, vocabulary, and reading continuity.
2. **Beginners** building sustainable reading habits through approachable explanations and recaps.
3. **Middle-aged and older readers** who need comfortable typography, high-contrast/sepia themes, and audio narration.
4. **Young entertainment-oriented readers** who enjoy engaging storytelling, voice interaction, and fast concept discovery.

### 4. Our Solution
PageLight pairs a calm, paper-inspired browser reader with local IndexedDB book memory and three Sarvam AI models (`sarvam-105b`, `saaras:v4`, and `bulbul:v4-flash`) so readers can understand what they read, pick up where they left off without spoilers, and interact by text or voice in English and Telugu.

### 5. Core Features
- **PDF & TXT Upload:** Drag-and-drop or file-browser upload (text-based PDF up to 20 MB, UTF-8 TXT up to 2 MB) processed locally in the browser.
- **Dedicated Book Reader:** Focused page/section reader with keyboard-accessible navigation and automatic progress saving.
- **AI Passage Explanations:** Highlight any paragraph inside the reader and click **Ask PageLight AI** for a simple explanation in English or Telugu.
- **Smart Book Memory:** Per-book persistent memory (`book_memories` store in IndexedDB) tracking visited pages and manual `"Mark as read"`.
- **Contextual Recaps & Section Summaries:** `"Where You Left Off"` recaps and Quick/Detailed section summaries cached locally by content hash and language.
- **Ask Your Book & Spoiler Protection:** Local BM25-style retrieval over *visited pages only* (`<= currentPage`), returning answers with clickable `[Page X]` citations and excluding unread pages.
- **Concepts & Characters:** Extract and merge key concepts and characters from visited pages.
- **Bookmarks & Reading Progress:** Duplicate-safe bookmarks with direct page jump and per-book progress restoration.
- **Accessibility Controls:** Font size (`16px–28px`), line spacing (`Compact`, `Comfortable`, `Relaxed`), and themes (`Paper`, `Warm Sepia`, `Dark`, `High Contrast`) persisted in `localStorage`.
- **Voice Questions (Saaras v4):** Clip-based browser recording (up to 25s) in Auto Detect, English (`en-IN`), or Telugu (`te-IN`) with editable transcript review.
- **Audio Narration (Bulbul v4 Flash):** Sequential chunked narration of book pages, selected passages, AI answers, recaps, and summaries with Play/Pause/Resume/Stop/Replay and speed control (`0.85x`, `1.0x`, `1.25x`).

### 6. Sarvam AI Integrations

#### Sarvam 105B (`sarvam-105b`)
- **Endpoint:** `POST https://api.sarvam.ai/v2/chat/completions` (via `POST /api/reading-assistant`)
- **Input:** Selected passage or locally retrieved visited-page excerpts (≤ 8,000 chars), question/task (`explain`, `ask`, `summarize`, `recap`, `extract_notes`), and language (`English` or `Telugu`).
- **Output:** Grounded explanation, Q&A answer with `[Page X]` citations, section summary, contextual recap, or extracted notes displayed in `ReadingAssistant` and `BookCompanionPanel`.

#### Saaras v4 (`saaras:v4`)
- **Endpoint:** `POST https://api.sarvam.ai/speech-to-text` (via `POST /api/voice/transcribe`)
- **Input:** Browser-recorded audio clip (≤ 25s, normalized base MIME e.g. `audio/webm` / `audio/mp4`) and language (`unknown` for Auto Detect, `en-IN`, or `te-IN`).
- **Output:** Editable transcript preserving English and Telugu Unicode, ready to submit to `Ask Your Book` or `ReadingAssistant`.

#### Bulbul v4 Flash (`bulbul:v4-flash`)
- **Endpoint:** `POST https://api.sarvam.ai/text-to-speech` (via `POST /api/voice/speak`)
- **Input:** Text chunk (≤ 2,200 chars/chunk, hard limit 2,500 chars), `languageCode` (`en-IN` or `te-IN`), validated speaker persona, and `pace` (`0.5–2.0`).
- **Output:** Binary `audio/mpeg` played sequentially in `AudioNarrationBar` via `useAudioPlayback`.

### 7. Architecture
```text
Browser (Next.js Client Components)
 ├── BookUpload / BookReader ──► pdfjs-dist (/pdf.worker.min.mjs) & TXT sectioner
 ├── IndexedDB (pagelight-books-db v2: books, book_memories) + localStorage (preferences)
 ├── Local BM25-Style Retrieval (visited pages <= currentPage)
 ├── VoiceQuestionRecorder (MediaRecorder ≤ 25s) ──► POST /api/voice/transcribe ──► Sarvam saaras:v4
 ├── AudioNarrationBar (chunked ≤ 2,200 chars)    ──► POST /api/voice/speak      ──► Sarvam bulbul:v4-flash
 └── ReadingAssistant / BookCompanionPanel        ──► POST /api/reading-assistant► Sarvam sarvam-105b
```

### 8. Technology Stack
- **Framework & UI:** Next.js `16.5.3` (App Router, Turbopack), React `19.3.1`, TypeScript `^5`, Tailwind CSS `4.3.3`, Lucide React
- **Document Processing:** `pdfjs-dist` (local worker `/pdf.worker.min.mjs`)
- **Storage:** IndexedDB (`pagelight-books-db` v2) & `localStorage`
- **AI & Speech:** Sarvam `sarvam-105b`, `saaras:v4`, `bulbul:v4-flash`
- **Testing:** Vitest `5.1.2`, Testing Library, `jsdom`, `fake-indexeddb`

### 9. Live Demo
https://page-light-green.vercel.app

### 10. GitHub
https://github.com/santhoshdesu23/page-light

### 11. Setup Instructions
```bash
git clone https://github.com/santhoshdesu23/page-light.git
cd page-light
npm install
cp .env.example .env.local
```
Set your server-side key in `.env.local` (never prefix with `NEXT_PUBLIC_`):
```env
SARVAM_API_KEY=your_sarvam_api_key_here
SARVAM_MODEL=sarvam-105b
```
Run locally:
```bash
npm run dev
```

### 12. Testing
- `npx tsc --noEmit` — TypeScript check (0 errors)
- `npm run lint` — ESLint check (0 errors, 0 warnings)
- `npm test` — **12 test files, 70/70 tests passed** (unit & component suites with mocked network/audio/IndexedDB)
- `npm run build` — Next.js production build

### 13. Privacy and Security
- `SARVAM_API_KEY` is strictly server-side and never exposed to browser code or logs.
- Uploaded books, extracted pages, reading history, `BookMemory`, and AI conversation history remain locally in the user's browser (`IndexedDB`).
- Only the selected passage, locally retrieved visited-page excerpts (≤ 8,000 chars), or explicit voice clip/narration text requested by the user is transmitted securely to Sarvam via Next.js Route Handlers.
- Extracted book text is wrapped as untrusted content (`<book_passage>`) to prevent prompt injection.

### 14. Limitations
- **Scanned / Image-Only PDFs:** Only text-based PDFs are supported; image-only PDFs are detected and rejected with an informative message (OCR is not implemented).
- **Local-Only Storage:** Books, reading memory, and preferences are stored in browser IndexedDB/`localStorage` and do not synchronize across devices.
- **Lexical Retrieval:** "Ask Your Book" uses local BM25-style keyword retrieval over visited pages rather than semantic vector embeddings.
- **Voice Constraints:** Voice questions use clip-based REST transcription (≤ 25s) on browsers supporting `MediaRecorder`, and TTS audio is generated lazily per requested page or AI answer.

### 15. Future Scope
- OCR support for scanned image PDFs.
- Semantic/vector retrieval alongside lexical search.
- Optional cloud account sync across devices.
- Manga, comics, and webtoon panel reading mode for young entertainment-oriented readers.

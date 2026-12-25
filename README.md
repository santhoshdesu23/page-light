# PageLight — AI Reading Companion

> **Working Title:** PageLight (Day 1 Foundation)  
> **Hackathon:** Sarvam AI Hackathon  
> **Track:** Track 1 — Read More Books  

**"Make reading accessible, understandable, enjoyable, and sustainable for everyone using AI."**

---

## Problem Statement

Reading should be for everyone, yet millions of potential readers drop off because books feel intimidating, dense, visually uncomfortable, or easy to lose track of after interruptions. PageLight is designed as **one unified intelligent reading platform** serving four distinct reader groups:

1. **People who want to read but face difficulties** — Struggling with complex paragraphs, unfamiliar vocabulary, forgotten context after breaks, and reading fatigue.
2. **People who are not accustomed to reading** — Finding reading like studying, feeling overwhelmed by long books, or lacking momentum and discovery.
3. **Middle-aged and older readers** — Dealing with busy schedules, small text, visual discomfort, complicated interfaces, and language preferences.
4. **Young entertainment-oriented readers** — Competing with short videos and games, preferring visual storytelling (manga, comics, webtoons) and episodic discovery.

---

## Product Vision

One calm, accessible reading platform powered by Sarvam AI that adapts to each reader's needs—combining passage-level AI explanations, multilingual support, contextual reading memory, and voice/audio reading in a single cohesive experience.

---

## Current Status: Implemented vs. Planned

### IMPLEMENTED (Day 1)
- **Next.js App Router + TypeScript + Tailwind CSS Foundation** (`src/app/`).
- **Accessible Landing & AI Reading Companion UI** (`src/components/reading/LandingHero.tsx`, `src/components/reading/ReadingAssistant.tsx`).
- **Sarvam 105B Server-Side Integration** (`src/lib/sarvam/client.ts`) calling `POST https://api.sarvam.ai/v2/chat/completions` with `sarvam-105b` and `api-subscription-key` authentication.
- **Grounded Reading Assistant Prompt** (`src/lib/sarvam/prompts.ts`) treating book passages as untrusted reference content and answering strictly from the supplied passage.
- **Reading Assistant API Route** (`POST /api/reading-assistant`) with server-side input validation (`src/lib/validation/reading-assistant.ts`) and typed error handling.
- **English and Telugu** explanation language selection.
- **Automated Unit & Component Tests** using Vitest and Testing Library (17 tests across Sarvam client, API route, and UI).

### PLANNED (Days 2–5)
- **Day 2:** Book upload & extraction, dedicated book reading interface, reading progress tracking, bookmarks, and accessibility controls (font size, spacing, contrast).
- **Day 3:** Contextual AI reading, full-book question answering, chapter summaries, contextual recaps, and grounded reading memory.
- **Day 4:** Saaras v4 speech-to-text, Bulbul v4 Flash text-to-speech, voice interaction, and audio reading.
- **Day 5:** End-to-end testing, responsive polish, deployment, demo recording, and final submission.

---

## Sarvam AI Integration Details

- **Model:** `sarvam-105b` (configurable via `SARVAM_MODEL`)
- **Endpoint:** `POST https://api.sarvam.ai/v2/chat/completions`
- **Authentication:** `api-subscription-key` HTTP header (server-side only via `SARVAM_API_KEY`)
- **Client Implementation:** `src/lib/sarvam/client.ts`
- **Prompt Builder:** `src/lib/sarvam/prompts.ts`
- **API Route:** `src/app/api/reading-assistant/route.ts`

---

## Architecture Overview

```text
Browser UI (ReadingAssistant.tsx)
   │  POST /api/reading-assistant { passage, question, language }
   ▼
Next.js Route Handler (src/app/api/reading-assistant/route.ts)
   │  1. Validate inputs (src/lib/validation/reading-assistant.ts)
   │  2. Build grounded prompt (src/lib/sarvam/prompts.ts)
   │  3. Call Sarvam client (src/lib/sarvam/client.ts)
   ▼
Sarvam AI API (https://api.sarvam.ai/v2/chat/completions)
   │  Headers: api-subscription-key: <SARVAM_API_KEY>
   │  Model: sarvam-105b
   ▼
Typed JSON Response -> UI Display
```

### Technology Stack
- **Frontend:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, Lucide React
- **Backend:** Next.js Route Handlers (Node.js server-side)
- **AI:** Sarvam AI Chat Completions v2 (`sarvam-105b`)
- **Testing:** Vitest, Testing Library (`@testing-library/react`, `@testing-library/jest-dom`), jsdom
- **Linting & Type Checking:** ESLint, TypeScript (`tsc --noEmit`)

---

## Environment Setup

1. Copy `.env.example` to `.env.local`:
   ```bash
   cp .env.example .env.local
   ```
2. Add your Sarvam AI API key to `.env.local`:
   ```env
   SARVAM_API_KEY=your_sarvam_api_key_here
   SARVAM_MODEL=sarvam-105b
   ```

> **Security Note:** Never prefix `SARVAM_API_KEY` with `NEXT_PUBLIC_`, never commit `.env.local`, and never expose the key in client code or logs. `.gitignore` ignores all `.env*` files except `.env.example`.

---

## Local Installation & Development

```bash
npm install
npm run dev
```

Open `http://localhost:3000` in your browser.

### Available Commands
- `npm run dev` — Start development server
- `npm run build` — Create production build
- `npm run start` — Start production server
- `npm run lint` — Run ESLint
- `npm test` — Run Vitest unit and component tests

---

## API Endpoint Documentation

### `POST /api/reading-assistant`

**Request Body:**
```json
{
  "passage": "The selected passage from the book",
  "question": "Explain this paragraph in simple English",
  "language": "English"
}
```

- `passage`: non-empty string, max `8000` characters
- `question`: non-empty string, max `1000` characters
- `language`: `"English"` or `"Telugu"`

**Success Response (`200 OK`):**
```json
{
  "answer": "...",
  "language": "English",
  "model": "sarvam-105b",
  "usage": {
    "promptTokens": 120,
    "completionTokens": 85,
    "totalTokens": 205
  }
}
```

**Error Responses:**
- `400 Bad Request` (`VALIDATION_ERROR`) — Invalid JSON or invalid fields
- `429 Too Many Requests` (`RATE_LIMIT`) — Upstream Sarvam rate limit
- `502 Bad Gateway` (`AUTH_ERROR`, `UPSTREAM_ERROR`, `INVALID_RESPONSE`) — Upstream Sarvam failure
- `503 Service Unavailable` (`MISSING_API_KEY`) — `SARVAM_API_KEY` not configured
- `504 Gateway Timeout` (`TIMEOUT`) — Request exceeded 30s timeout

---

## Testing & Live Smoke Test

Run all automated tests (mocked Sarvam responses):
```bash
npm test
```

### Live Sarvam Smoke Test (Requires `SARVAM_API_KEY`)
1. Ensure `SARVAM_API_KEY` is set in `.env.local`.
2. Start the app with `npm run dev`.
3. Open `http://localhost:3000`, click **Load sample excerpt** (or paste any book passage), enter a question, select **English** or **Telugu**, and click **Explain with Sarvam AI**.
4. Confirm a genuine Sarvam `sarvam-105b` response renders in the Companion Explanation panel.

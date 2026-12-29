# PageLight — Hackathon Demo Script (2:30–3:00)

> **Product:** PageLight — *Every Page, A New Possibility.*  
> **Track:** Sarvam AI Year-End Hackathon — Track 1: Read More Books  
> **Live URL:** https://page-light-green.vercel.app

---

## Pre-Demo Checklist
- Open `https://page-light-green.vercel.app` in Chrome/Edge with microphone permission ready.
- Have one text-based `.pdf` or `.txt` book file ready on your desktop (e.g., a short chapter or public-domain excerpt).
- Clear browser IndexedDB beforehand if you want to demonstrate the fresh first-time upload flow.

---

## Storyboard & Narration

### 0:00 – 0:15 | Introduction & Problem
- **Screen:** Landing page (`https://page-light-green.vercel.app/`).
- **Narration:** *"Millions of people want to read more books, but dense paragraphs, unfamiliar vocabulary, losing context after a break, and visual fatigue get in the way. We built PageLight — one calm, AI-powered reading companion designed for struggling readers, beginners, older readers, and story-lovers alike."*

### 0:15 – 0:35 | Book Upload & My Books
- **Screen:** Scroll to **Bring Your Next Book to Life** (`#my-books`). Drag and drop or browse for a text-based PDF/TXT book, wait for local extraction, and show it appear in **My Books**.
- **Narration:** *"Books are processed locally in your browser using PDF.js and stored privately in IndexedDB — no full-book server uploads required. Once imported, your library tracks progress, last-read position, and saved bookmarks."*

### 0:35 – 0:55 | Dedicated Reader & Accessibility
- **Screen:** Click **Open Book**. Show clean typography, navigate with **Next**, click **Bookmark**, open **Reading Settings**, and switch between **Paper**, **Warm Sepia**, **Dark**, or **High Contrast** and adjust font size.
- **Narration:** *"Inside the distraction-free reader, readers can adjust font size from 16px to 28px, tune line spacing, and switch between Paper, Warm Sepia, Dark, and High Contrast themes."*

### 0:55 – 1:15 | Passage Selection → Sarvam 105B Explanation
- **Screen:** Highlight a difficult paragraph in the reader and click **Ask PageLight AI**. Choose **English** or **Telugu** and click **Explain with Sarvam AI**.
- **Narration:** *"Whenever a paragraph feels too complex, highlight it and click Ask PageLight AI. Our backend securely sends only that passage to Sarvam 105B, returning a simple, grounded explanation in English or Telugu."*

### 1:15 – 1:35 | Smart Book Memory & Where You Left Off
- **Screen:** In **Your Book Companion**, open the **Recap** tab and click **Generate Recap**.
- **Narration:** *"When you return to a book later, PageLight tracks the exact pages you've actually visited and generates a spoiler-free 'Where You Left Off' recap using Sarvam 105B, cached locally in IndexedDB."*

### 1:35 – 1:55 | Ask Your Book & Spoiler Protection
- **Screen:** Switch to **Ask Book**, ask a question about earlier pages, and point out the clickable `[Page X]` source citations and the `Spoiler-safe` badge.
- **Narration:** *"Ask Your Book uses local BM25-style lexical retrieval over your visited pages only — never unread future pages — so you get grounded answers with page citations and zero spoilers."*

### 1:55 – 2:20 | Saaras v4 Voice Questions
- **Screen:** Click **Ask with Voice**, select **Auto Detect** / **English** / **Telugu**, speak a short question, click **Stop Recording**, review/edit the transcript, and click **Use this question** → **Ask Your Book**.
- **Narration:** *"For hands-free or beginner-friendly interaction, Sarvam Saaras v4 transcribes spoken questions in English or Telugu. You can review the transcript before submitting it to Book Memory and Sarvam 105B."*

### 2:20 – 2:40 | Bulbul v4 Flash Audio Narration
- **Screen:** Click **Listen to This Page** (or **Listen to Answer**), demonstrate **Pause**, **Resume**, and **Stop**, and show the English/Telugu voice selector.
- **Narration:** *"And with Sarvam Bulbul v4 Flash, PageLight narrates book pages and AI answers aloud in English and Telugu, automatically chunking long pages into sequential playback."*

### 2:40 – 3:00 | Closing Vision
- **Screen:** Return to **My Books** showing updated progress and visited pages.
- **Narration:** *"PageLight brings Sarvam 105B, Saaras v4, and Bulbul v4 Flash together in one accessible reading platform — Every Page, A New Possibility."*

---

## Transparency Notes (Avoid Overclaiming)
- Mention that scanned image-only PDFs are detected and not yet OCR-processed.
- Mention that books, memory, and preferences are stored locally in the browser (no cross-device cloud sync yet).
- Mention that retrieval is local BM25-style lexical search over visited pages.

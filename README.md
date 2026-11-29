# Auswertungstool – AI Process & Case Evaluation

## Description

**Auswertungstool** is a client-side, accessible (WCAG 2.1 AA) Dark Mode web application built for evaluating interview transcripts and process case studies against a reference standard or model solution. Running directly in the browser without a custom backend, it connects to the Google Gemini API via a Bring-Your-Own-Key (BYOK) model, displays the structured evaluation alongside automatically drawn flowcharts and swimlanes, and exports the chosen layout 1:1 as a high-resolution JPG image.

> **Important:** Without a connected AI model (your own Gemini API key entered in Settings), no analysis is possible.

---

## Core Idea

Instead of hardcoding brittle offline evaluation rules, the application separates **intelligence** from **presentation**:

1. **AI handles reasoning and structure:** The connected Gemini model analyzes the uploaded interview against the reference and returns a strict JSON payload containing the bulleted executive summary, all completed evaluation sections, a process flowchart graph (`start`, `process`, `decision`, `end` nodes plus labeled edges), and a swimlane matrix (lanes, phases, and activities).
2. **The browser app handles visualization and export:** The frontend validates and sanitizes the JSON, groups sections and diagrams into balanced thematic page containers (typically 1.0 to 1.5 A4 pages per sheet), renders live multi-page previews, and exports each page 1:1 as an individual downloadable high-resolution JPG image.
3. **Zero-secret client architecture:** No API keys, credentials, or private documents are stored in the repository. Every user brings their own key, which stays strictly in volatile browser tab memory (RAM) and is never written to `localStorage`, `sessionStorage`, or HTML attributes.

---

## Motivation

Evaluating qualitative interviews and business-process case studies by hand is time-consuming and inconsistent: analysts repeatedly cross-check requirements, compute effort-versus-benefit figures, redraw flowcharts and swimlane diagrams, and format readable PDF reports.

This project was created to streamline that entire workflow into a single, transparent browser tool that:
- delivers consistent, vertically structured, easy-to-read reports instead of dense walls of text,
- adapts dynamically to any domain or case study rather than relying on static templates,
- remains easy to host on any static webspace or GitHub portfolio while maintaining strict client-side security and accessibility standards.

---

## Tech Stack

- **Frontend:** Vanilla HTML5, CSS3 (Flexbox-only responsive layout, `clamp()` fluid scaling, Dark Mode, WCAG 2.1 AA), Vanilla ES6+ JavaScript following **Arnesto Architecture (`arnesto+`)**
- **AI Engine:** Google Gemini REST API (`generateContent`, JSON output mode, configurable `thinkingLevel`, `x-goog-api-key` header authentication, 120 s `AbortController` timeout)
- **Document Input:** Zero external libraries — Markdown parsed locally and PDFs validated by header (`%PDF-`) and transmitted natively to Gemini via `inlineData` (`application/pdf`)
- **Diagrams & Export:** Custom deterministic layered layout engine (`FlowchartLayout`), HTML5 Canvas 2D renderer (`FlowchartCanvasRenderer`), and a 1:1 high-resolution Canvas JPG layout exporter (`CanvasLayoutPainter` / `ImageExporter`)
- **Storage:** Optional Firebase Realtime Database (HTTPS-validated) with automatic browser `localStorage` fallback for history and up to three reference slots
- **Security Hardening:** Zero external CDN scripts, strict Content Security Policy (`index.html`), sandboxed preview iframes (`<iframe sandbox="">`), XSS escaping, RAM-only BYOK key handling, and Apache security headers (`.htaccess`)

---

## Tutorial

### 1. Start the App
- Open `index.html` directly in a modern browser, serve the repository locally (for example `npx serve .`), or open the deployed live URL.

### 2. Get a Gemini API Key
1. Open [Google AI Studio](https://aistudio.google.com/) and sign in with your Google account.
2. Navigate to **Get API key** / **API keys** and click **Create API key**.
3. Copy the generated key and treat it like a password.

### 3. Connect the Model in Settings
1. Open **Settings** (gear icon in the top navigation bar or **Zu Settings** in the onboarding screen).
2. Paste your key into **Gemini API Key ( RAM ONLY, NOT SAVED)** and optionally choose the Gemini model and `thinkingLevel`.
3. Click **Einstellungen speichern**. *(The key exists only in the volatile memory of the active browser tab and disappears on page reload or tab close.)*

### 4. Run an Evaluation & Export JPG
1. Upload your interview or case file (`.pdf` or `.md`, max. 10 MB) and confirm.
2. Upload a reference or model solution file (`.pdf` or `.md`) or select one of your saved slots, then confirm to start the Gemini analysis. *(Sample fictitious `.md` files are included in `data/demo/` for quick testing.)*
3. Review the original document alongside the three layout variants, refine content or design if desired, and confirm to preview and download the 1:1 JPG image.

> **Privacy Note:** Uploaded document texts are sent directly from your browser to the Google Gemini API for evaluation. Do not upload confidential, proprietary, or personally identifiable data without authorization.

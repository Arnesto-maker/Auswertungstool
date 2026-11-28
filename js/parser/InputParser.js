/**
 * Validates, parses, and normalizes input documents (.pdf and .md) with preview generation.
 */
class InputParser {
    /**
     * Initializes the maximum allowed upload file size limit (10 MB).
     */
    constructor() {
        this.maxBytes = 10485760;
    }

    /**
     * Extracts the lowercase file extension without the leading dot.
     * @param {string} fileName - The full filename including extension.
     * @returns {string} The lowercase file extension or an empty string.
     */
    getFileExtension(fileName) {
        if (!fileName || typeof fileName !== "string") {
            return "";
        }
        const dotIndex = fileName.lastIndexOf(".");
        if (dotIndex < 0) {
            return "";
        }
        return fileName.slice(dotIndex + 1).toLowerCase();
    }

    /**
     * Strips the trailing file extension to derive a clean document title.
     * @param {string} fileName - The full filename.
     * @returns {string} The base filename without extension.
     */
    stripFileExtension(fileName) {
        const dotIndex = fileName.lastIndexOf(".");
        if (dotIndex <= 0) {
            return fileName;
        }
        return fileName.slice(0, dotIndex);
    }

    /**
     * Evaluates decision e2 to check whether the uploaded file is Markdown.
     * @param {Object} file - The uploaded File object.
     * @returns {boolean} True for .md files, otherwise false.
     */
    isMarkdownFile(file) {
        return this.getFileExtension(file.name) === "md";
    }

    /**
     * Checks whether the uploaded file carries a .pdf extension.
     * @param {Object} file - The uploaded File object.
     * @returns {boolean} True for .pdf files, otherwise false.
     */
    isPdfFile(file) {
        return this.getFileExtension(file.name) === "pdf";
    }

    /**
     * Evaluates decision e1 for valid format (.pdf/.md) and size between 1 byte and 10 MB.
     * @param {Object} file - The File object to validate.
     * @returns {Object} Validation result containing valid, errorCode, and message.
     */
    validateFile(file) {
        if (!file || !file.name) {
            return { valid: false, errorCode: "a1", message: "Keine gueltige Datei ausgewaehlt." };
        }
        const ext = this.getFileExtension(file.name);
        if (ext !== "pdf" && ext !== "md") {
            return { valid: false, errorCode: "a1", message: "Ungueltiges Format: Bitte nur .pdf oder .md hochladen." };
        }
        return this.validateFileSize(file.size);
    }

    /**
     * Checks that the file byte size is greater than zero and at most 10 MB.
     * @param {number} size - The file size in bytes.
     * @returns {Object} Validation result containing valid, errorCode, and message.
     */
    validateFileSize(size) {
        if (typeof size !== "number" || size <= 0) {
            return { valid: false, errorCode: "a1", message: "Die ausgewaehlte Datei ist leer (0 Bytes)." };
        }
        if (size > this.maxBytes) {
            return { valid: false, errorCode: "a1", message: "Datei zu gross: Maximal 10 MB erlaubt." };
        }
        return { valid: true, errorCode: "", message: "" };
    }

    /**
     * Evaluates decision e3 to verify that sufficient readable text was extracted.
     * @param {string} text - The extracted document text.
     * @returns {boolean} True when at least 10 visible characters exist, otherwise false.
     */
    hasReadableText(text) {
        if (typeof text !== "string") {
            return false;
        }
        const cleaned = text.replace(/\s+/g, " ").trim();
        return cleaned.length >= 10;
    }

    /**
     * Runs the normalization pipeline (e1, e2, O1/O2, e3) for an uploaded file.
     * @param {Object} file - The input File object.
     * @param {string} canvasId - The DOM ID of the working canvas for PDF previews.
     * @returns {Promise<Object>} Normalized document result or error object.
     */
    async parseFile(file, canvasId) {
        const check = this.validateFile(file);
        if (!check.valid) {
            return { ok: false, errorCode: check.errorCode, message: check.message };
        }
        if (this.isMarkdownFile(file)) {
            return await this.parseMarkdownFile(file);
        }
        return await this.parsePdfFile(file, canvasId);
    }

    /**
     * Executes operation O1: reads a Markdown file and constructs its HTML preview.
     * @param {Object} file - The uploaded Markdown file.
     * @returns {Promise<Object>} The normalized document object.
     */
    async parseMarkdownFile(file) {
        const text = await file.text();
        if (!this.hasReadableText(text)) {
            return { ok: false, errorCode: "a1", message: "Die Markdown-Datei enthaelt keinen lesbaren Text." };
        }
        return this.createParsedResult(file.name, "md", text, this.buildMarkdownPreviewHtml(text), "");
    }

    /**
     * Executes operation O2 and check e3 for an uploaded PDF file.
     * @param {Object} file - The uploaded PDF file.
     * @param {string} canvasId - The DOM ID of the working canvas.
     * @returns {Promise<Object>} The normalized document object or error a2.
     */
    async parsePdfFile(file, canvasId) {
        try {
            const buffer = await file.arrayBuffer();
            const extracted = await this.extractPdfContent(buffer, canvasId);
            if (!this.hasReadableText(extracted.text)) {
                return { ok: false, errorCode: "a2", message: "PDF nicht lesbar: Kein Text-Layer gefunden (z. B. reiner Scan)." };
            }
            const htmlFallback = this.buildMarkdownPreviewHtml(extracted.text);
            return this.createParsedResult(file.name, "pdf", extracted.text, htmlFallback, extracted.previewImage);
        } catch (error) {
            return { ok: false, errorCode: "a2", message: "PDF konnte nicht ausgelesen werden. Bitte gueltige Text-PDF waehlen." };
        }
    }

    /**
     * Extracts text and optional page preview image using PDF.js or offline fallback.
     * @param {ArrayBuffer} buffer - The binary PDF file buffer.
     * @param {string} canvasId - The DOM ID of the page-1 preview canvas.
     * @returns {Promise<Object>} Object containing extracted text and previewImage.
     */
    async extractPdfContent(buffer, canvasId) {
        if (typeof window !== "undefined" && window.pdfjsLib) {
            return await this.extractWithPdfJs(buffer, canvasId);
        }
        const fallbackText = this.extractFallbackPdfText(buffer);
        return { text: fallbackText, previewImage: "" };
    }

    /**
     * Uses PDF.js with worker and eval disabled for local compatibility and CVE-2024-4367 defense.
     * @param {ArrayBuffer} buffer - The binary PDF file buffer.
     * @param {string} canvasId - The DOM ID of the working canvas.
     * @returns {Promise<Object>} Object containing extracted text and previewImage.
     */
    async extractWithPdfJs(buffer, canvasId) {
        const bytes = new Uint8Array(buffer);
        const loadingTask = window.pdfjsLib.getDocument({ data: bytes, disableWorker: true, isEvalSupported: false });
        const pdfDoc = await loadingTask.promise;
        const text = await this.extractAllPdfPages(pdfDoc);
        const previewImage = await this.renderFirstPagePreview(pdfDoc, canvasId);
        return { text: text, previewImage: previewImage };
    }

    /**
     * Extracts text across every page of a loaded PDF.js document proxy.
     * @param {Object} pdfDoc - The loaded PDFDocumentProxy object.
     * @returns {Promise<string>} The concatenated multi-page document text.
     */
    async extractAllPdfPages(pdfDoc) {
        const pageTexts = [];
        for (let pageNum = 1; pageNum <= pdfDoc.numPages; pageNum++) {
            const page = await pdfDoc.getPage(pageNum);
            const content = await page.getTextContent();
            pageTexts.push(this.extractPageStrings(content.items));
        }
        return pageTexts.join("\n\n").trim();
    }

    /**
     * Reconstructs multi-line text from PDF.js text items while preserving line breaks.
     * @param {Array<Object>} items - The PDF.js text content items.
     * @returns {string} The multi-line text for a single page.
     */
    extractPageStrings(items) {
        const state = { lines: [], current: "", lastY: null };
        for (let i = 0; i < items.length; i++) {
            this.consumePdfItem(state, items[i]);
        }
        if (state.current.trim() !== "") { state.lines.push(state.current.trim()); }
        return state.lines.join("\n");
    }

    /**
     * Processes one PDF.js text item and flushes a newline when baseline Y shifts.
     * @param {Object} state - Accumulator state with lines, current, and lastY.
     * @param {Object} item - The current PDF.js text item.
     * @returns {void}
     */
    consumePdfItem(state, item) {
        if (!item || typeof item.str !== "string") { return; }
        let y = state.lastY;
        if (item.transform && item.transform.length > 5) { y = Math.round(item.transform[5]); }
        if (state.lastY !== null && y !== null && Math.abs(y - state.lastY) > 3 && state.current.trim() !== "") {
            state.lines.push(state.current.trim());
            state.current = "";
        }
        state.current = this.appendPdfToken(state.current, item, state.lines);
        state.lastY = y;
    }

    /**
     * Appends a single PDF text token to the current line and closes it on end-of-line flags.
     * @param {string} current - The active line string.
     * @param {Object} item - The current PDF.js text item.
     * @param {Array<string>} lines - The target lines array.
     * @returns {string} The continued or reset active line string.
     */
    appendPdfToken(current, item, lines) {
        const part = item.str.trim();
        let next = current;
        if (part !== "") {
            if (next === "") { next = part; } else { next = `${next} ${part}`; }
        }
        if (item.hasEOL && next.trim() !== "") {
            lines.push(next.trim());
            return "";
        }
        return next;
    }

    /**
     * Renders page 1 of a PDF onto the existing working canvas as a PNG data URL.
     * @param {Object} pdfDoc - The loaded PDFDocumentProxy object.
     * @param {string} canvasId - The DOM ID of the canvas element.
     * @returns {Promise<string>} PNG data URL or an empty string.
     */
    async renderFirstPagePreview(pdfDoc, canvasId) {
        const canvas = document.getElementById(canvasId);
        if (!canvas || pdfDoc.numPages < 1) {
            return "";
        }
        const page = await pdfDoc.getPage(1);
        const viewport = page.getViewport({ scale: 1.25 });
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        const ctx = canvas.getContext("2d");
        await page.render({ canvasContext: ctx, viewport: viewport }).promise;
        return canvas.toDataURL("image/png");
    }

    /**
     * Deterministic offline fallback that reads uncompressed PDF Tj text operators.
     * @param {ArrayBuffer} buffer - The binary PDF buffer.
     * @returns {string} Extracted plain text or an empty string.
     */
    extractFallbackPdfText(buffer) {
        const raw = this.decodeLatin1(new Uint8Array(buffer));
        const matches = raw.match(/\(([^()]{2,240})\)\s*Tj/g);
        if (!matches) {
            return "";
        }
        const chunks = [];
        for (let i = 0; i < matches.length; i++) {
            const cleaned = matches[i].replace(/^\(/, "").replace(/\)\s*Tj$/, "");
            chunks.push(cleaned.replace(/\\\(/g, "(").replace(/\\\)/g, ")"));
        }
        return chunks.join("\n").trim();
    }

    /**
     * Decodes a byte buffer character by character as a Latin-1 string.
     * @param {Uint8Array} bytes - The raw byte array.
     * @returns {string} The decoded Latin-1 string.
     */
    decodeLatin1(bytes) {
        let output = "";
        const limit = Math.min(bytes.length, 400000);
        for (let i = 0; i < limit; i++) {
            output += String.fromCharCode(bytes[i]);
        }
        return output;
    }

    /**
     * Creates the normalized document object returned for a successfully parsed file.
     * @param {string} fileName - The original filename.
     * @param {string} fileType - The normalized file type ("md" or "pdf").
     * @param {string} text - The extracted plain text.
     * @param {string} previewHtml - The XSS-safe preview HTML.
     * @param {string} previewImage - Optional page-1 preview image as PNG data URL.
     * @returns {Object} The complete normalized document object.
     */
    createParsedResult(fileName, fileType, text, previewHtml, previewImage) {
        return {
            ok: true,
            name: fileName,
            title: this.stripFileExtension(fileName),
            fileType: fileType,
            text: text,
            previewHtml: previewHtml,
            previewImage: previewImage
        };
    }

    /**
     * Escapes HTML special characters strictly to prevent XSS injection.
     * @param {string} value - The raw input string.
     * @returns {string} The safely escaped HTML string.
     */
    escapeHtml(value) {
        const text = String(value || "");
        return text
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    }

    /**
     * Converts Markdown or plain text into clean XSS-safe preview HTML.
     * @param {string} markdownText - The raw Markdown or plain text.
     * @returns {string} Rendered HTML markup for the original document preview pane.
     */
    buildMarkdownPreviewHtml(markdownText) {
        const lines = String(markdownText || "").split(/\r?\n/);
        const htmlParts = [];
        for (let i = 0; i < lines.length; i++) {
            const rendered = this.formatPreviewLine(lines[i].trim());
            if (rendered !== "") {
                htmlParts.push(rendered);
            }
        }
        return htmlParts.join("");
    }

    /**
     * Formats a single trimmed Markdown line into a heading or paragraph element.
     * @param {string} line - The trimmed text line.
     * @returns {string} The HTML fragment for this line.
     */
    formatPreviewLine(line) {
        if (line === "") {
            return "";
        }
        const safe = this.escapeHtml(line).replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
        if (line.indexOf("## ") === 0) {
            return `<h4>${safe.slice(3)}</h4>`;
        }
        if (line.indexOf("# ") === 0) {
            return `<h3>${safe.slice(2)}</h3>`;
        }
        return `<p>${safe}</p>`;
    }
}
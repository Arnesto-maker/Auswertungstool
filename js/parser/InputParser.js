/**
 * Validates and prepares uploaded documents (.pdf for native Gemini inlineData and .md as text) with zero external libraries.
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
     * Evaluates decision e3 to verify that a Markdown document has readable text.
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
     * Runs the zero-dependency preparation pipeline (e1, e2, O1/O2, e3) for an uploaded file.
     * @param {Object} file - The input File object.
     * @returns {Promise<Object>} Prepared document object or error object.
     */
    async parseFile(file) {
        const check = this.validateFile(file);
        if (!check.valid) {
            return { ok: false, errorCode: check.errorCode, message: check.message };
        }
        if (this.isMarkdownFile(file)) {
            return await this.parseMarkdownFile(file);
        }
        return await this.parsePdfFile(file);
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
        return this.createParsedResult(file.name, "md", text, "", this.buildMarkdownPreviewHtml(text));
    }

    /**
     * Executes operation O2: validates PDF header and encodes raw bytes as Base64 for Gemini.
     * @param {Object} file - The uploaded PDF file.
     * @returns {Promise<Object>} The prepared PDF document object or error a2.
     */
    async parsePdfFile(file) {
        try {
            const bytes = new Uint8Array(await file.arrayBuffer());
            if (!this.hasValidPdfHeader(bytes)) {
                return { ok: false, errorCode: "a2", message: "Ungueltige PDF-Datei: Kein gueltiger %PDF-Header gefunden." };
            }
            const base64 = this.encodeBytesToBase64(bytes);
            const previewHtml = this.buildPdfInfoPreviewHtml(file.name, bytes.length);
            return this.createParsedResult(file.name, "pdf", "", base64, previewHtml);
        } catch (error) {
            return { ok: false, errorCode: "a2", message: "PDF konnte nicht eingelesen werden. Bitte gueltige PDF waehlen." };
        }
    }

    /**
     * Verifies that the first five bytes match the standard ASCII %PDF- signature.
     * @param {Uint8Array} bytes - Raw binary file bytes.
     * @returns {boolean} True when file starts with %PDF- and has non-trivial length.
     */
    hasValidPdfHeader(bytes) {
        if (!bytes || bytes.length < 32) {
            return false;
        }
        return bytes[0] === 37 && bytes[1] === 80 && bytes[2] === 68 && bytes[3] === 70 && bytes[4] === 45;
    }

    /**
     * Encodes a Uint8Array into a Base64 string safely via a classic byte loop.
     * @param {Uint8Array} bytes - Raw binary buffer.
     * @returns {string} Standard Base64 encoded string.
     */
    encodeBytesToBase64(bytes) {
        const chunks = [];
        const step = 8192;
        for (let i = 0; i < bytes.length; i += step) {
            chunks.push(this.decodeByteSlice(bytes, i, Math.min(bytes.length, i + step)));
        }
        return btoa(chunks.join(""));
    }

    /**
     * Converts a bounded byte range into a binary string slice for btoa encoding.
     * @param {Uint8Array} bytes - Source byte array.
     * @param {number} start - Inclusive start offset.
     * @param {number} end - Exclusive end offset.
     * @returns {string} Binary character slice.
     */
    decodeByteSlice(bytes, start, end) {
        let out = "";
        for (let i = start; i < end; i++) {
            out += String.fromCharCode(bytes[i]);
        }
        return out;
    }

    /**
     * Builds an XSS-safe summary card shown in Frame 6 for natively sent PDF uploads.
     * @param {string} fileName - Uploaded PDF filename.
     * @param {number} byteSize - File size in bytes.
     * @returns {string} Escaped HTML markup for the original preview pane.
     */
    buildPdfInfoPreviewHtml(fileName, byteSize) {
        const kb = Math.max(1, Math.round(byteSize / 1024));
        const safeName = this.escapeHtml(fileName);
        return `<h3>PDF-Dokument bereit</h3><p><strong>Datei:</strong> ${safeName}</p><p><strong>Groesse:</strong> ${kb} KB</p><p>Dieses PDF wird ohne externe Bibliothek direkt nativ von der Gemini API gelesen (inklusive Tabellen, Grafiken und Layout).</p>`;
    }

    /**
     * Creates the normalized document object returned for a successfully prepared file.
     * @param {string} fileName - Original filename.
     * @param {string} fileType - Normalized file type ("md" or "pdf").
     * @param {string} text - Plain text content for Markdown or supplements.
     * @param {string} pdfBase64 - Base64 payload for native Gemini PDF input.
     * @param {string} previewHtml - XSS-safe HTML preview markup.
     * @returns {Object} The complete normalized document object.
     */
    createParsedResult(fileName, fileType, text, pdfBase64, previewHtml) {
        return {
            ok: true,
            name: fileName,
            title: this.stripFileExtension(fileName),
            fileType: fileType,
            text: text,
            pdfBase64: pdfBase64,
            previewHtml: previewHtml,
            previewImage: ""
        };
    }

    /**
     * Escapes HTML special characters strictly to prevent XSS injection.
     * @param {string} value - Raw input string.
     * @returns {string} Safely escaped HTML string.
     */
    escapeHtml(value) {
        return String(value || "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    }

    /**
     * Converts Markdown or plain text into clean XSS-safe preview HTML.
     * @param {string} markdownText - Raw Markdown or plain text.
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
     * @param {string} line - Trimmed text line.
     * @returns {string} HTML fragment for this line.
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

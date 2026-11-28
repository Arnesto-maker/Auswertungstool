/**
 * Generates a valid deterministic A4 PDF-1.4 document in reference style including AI diagram vector pages.
 */
class PdfExporter {
    /**
     * Initializes A4 page dimensions, vertical margins, and the PDF vector drawer helper.
     */
    constructor() {
        this.pageWidth = 595;
        this.pageHeight = 842;
        this.topY = 778;
        this.bottomY = 64;
        this.drawer = new PdfVectorDrawer();
    }

    /**
     * Builds a sanitized PDF download filename derived from the document title.
     * @param {string} documentTitle - The sanitized document title.
     * @returns {string} The safe PDF filename string.
     */
    buildFilename(documentTitle) {
        const cleaned = String(documentTitle || "Interview_Fall").replace(/[^a-zA-Z0-9_-]+/g, "_").replace(/^_+|_+$/g, "");
        if (cleaned === "") { return "Auswertung.pdf"; }
        return `${cleaned}_Auswertung.pdf`;
    }

    /**
     * Executes operation O6 and generates a valid A4 PDF including the vector diagram pages.
     * @param {Object} evaluation - The normalized evaluation JSON object.
     * @param {number} variantIndex - The selected variant index (0 through 2).
     * @param {string} designFeedback - Optional design refinement note.
     * @returns {Object} Export result containing ok, blob, fileName, byteSize, and pdfString.
     */
    generatePdf(evaluation, variantIndex, designFeedback) {
        try {
            const pal = this.drawer.getPdfPalette(variantIndex);
            const pages = this.paginateLines(this.buildContentLines(evaluation, variantIndex, designFeedback));
            const streams = this.buildAllPdfStreams(pages, evaluation, pal);
            const pdfString = this.assemblePdfDocument(streams);
            const bytes = this.toByteArray(pdfString);
            const blob = new Blob([bytes], { type: "application/pdf" });
            return { ok: true, blob: blob, fileName: this.buildFilename(evaluation.documentTitle), byteSize: bytes.length, pdfString: pdfString };
        } catch (error) {
            return { ok: false, blob: null, fileName: "", byteSize: 0, pdfString: "" };
        }
    }

    /**
     * Evaluates decision e7 to confirm that the generated PDF is valid and downloadable.
     * @param {Object} exportResult - The return object produced by generatePdf.
     * @returns {boolean} True when header and byte size indicate a valid PDF document.
     */
    validatePdfOutput(exportResult) {
        return Boolean(exportResult && exportResult.ok && exportResult.byteSize >= 200 && exportResult.pdfString.indexOf("%PDF-1.4") === 0);
    }

    /**
     * Converts the evaluation JSON into printable vertical lines without status badges or gaps.
     * @param {Object} evaluation - The evaluation JSON object.
     * @param {number} variantIndex - The selected variant index.
     * @param {string} designFeedback - Optional design feedback note.
     * @returns {Array<Object>} Ordered list of print lines with kind, text, and height.
     */
    buildContentLines(evaluation, variantIndex, designFeedback) {
        const lines = [];
        this.pushWrappedLines(lines, evaluation.documentTitle || "Auswertung", "title", 44, 26);
        this.pushWrappedLines(lines, `Methode: ${evaluation.analysisMethod} | Variante ${variantIndex + 1}`, "meta", 82, 18);
        this.pushWrappedLines(lines, this.formatSummaryForPdf(evaluation.summary), "highlight", 78, 17);
        lines.push({ kind: "spacer", text: "", height: 12 });
        for (let i = 0; i < evaluation.sections.length; i++) {
            this.appendSectionLines(lines, evaluation.sections[i]);
        }
        if (String(designFeedback || "").trim() !== "") {
            this.pushWrappedLines(lines, `Design-Hinweis: ${String(designFeedback).trim()}`, "meta", 82, 16);
        }
        return lines;
    }

    /**
     * Normalizes summary separators into clean line-by-line bullets for stacked PDF highlight bars.
     * @param {string} text - The raw summary string.
     * @returns {string} Line-separated summary text.
     */
    formatSummaryForPdf(text) {
        return String(text || "")
            .replace(/\s+\|\s+/g, "\n- ")
            .replace(/;\s+/g, "\n- ")
            .replace(/\s+->\s+/g, "\n- ")
            .replace(/\s+(\d+\.\s+)/g, "\n$1");
    }

    /**
     * Appends a single evaluation section cleanly without red or green status markers.
     * @param {Array<Object>} lines - The target array of printable lines.
     * @param {Object} section - The evaluation section object.
     * @returns {void}
     */
    appendSectionLines(lines, section) {
        this.pushWrappedLines(lines, String(section.criterion || "").toUpperCase(), "heading", 70, 20);
        const formatted = String(section.findings || "").replace(/\s+\|\s+/g, "\n").replace(/\s+(\d+\.\s+)/g, "\n$1");
        this.pushWrappedLines(lines, formatted, "body", 76, 15);
        this.pushWrappedLines(lines, section.recommendation, "meta", 78, 15);
        lines.push({ kind: "spacer", text: "", height: 14 });
    }

    /**
     * Deterministically wraps a text block and appends each resulting line object.
     * @param {Array<Object>} target - The destination line array.
     * @param {string} text - The input text to wrap.
     * @param {string} kind - Line style kind (title, heading, highlight, meta, body).
     * @param {number} maxChars - Maximum characters allowed per line.
     * @param {number} height - Line advance height in PDF points.
     * @returns {void}
     */
    pushWrappedLines(target, text, kind, maxChars, height) {
        const wrapped = this.wrapText(text, maxChars);
        for (let i = 0; i < wrapped.length; i++) {
            target.push({ kind: kind, text: wrapped[i], height: height });
        }
    }

    /**
     * Wraps text line by line respecting explicit newlines and word boundaries.
     * @param {string} text - The input text.
     * @param {number} maxChars - Maximum character limit per line.
     * @returns {Array<string>} Array of wrapped lines.
     */
    wrapText(text, maxChars) {
        const paragraphs = String(text || "").split(/\r?\n/);
        const lines = [];
        for (let p = 0; p < paragraphs.length; p++) {
            const words = paragraphs[p].replace(/\s+/g, " ").trim().split(" ");
            let current = "";
            for (let i = 0; i < words.length; i++) {
                current = this.appendWrapWord(lines, current, words[i], maxChars);
            }
            if (current !== "") { lines.push(current); }
        }
        return lines;
    }

    /**
     * Appends one word to the active line or flushes it to start a new wrapped line.
     * @param {Array<string>} lines - Completed wrapped lines list.
     * @param {string} current - The active line buffer.
     * @param {string} word - The next word token.
     * @param {number} maxChars - Maximum character width.
     * @returns {string} The updated active line buffer.
     */
    appendWrapWord(lines, current, word, maxChars) {
        if (current === "") { return word; }
        if (current.length + 1 + word.length > maxChars) { lines.push(current); return word; }
        return `${current} ${word}`;
    }

    /**
     * Splits all printable lines across A4 pages without clipping content.
     * @param {Array<Object>} lines - All generated printable lines.
     * @returns {Array<Array<Object>>} Paginated list of page line arrays.
     */
    paginateLines(lines) {
        const state = { pages: [], current: [], cursorY: this.topY };
        for (let i = 0; i < lines.length; i++) {
            this.placeLineOnPage(state, lines[i]);
        }
        state.pages.push(state.current);
        return state.pages;
    }

    /**
     * Places a line on the current page or starts a new page when vertical space runs out.
     * @param {Object} state - Pagination state object holding pages, current, and cursorY.
     * @param {Object} lineObj - The printable line descriptor.
     * @returns {void}
     */
    placeLineOnPage(state, lineObj) {
        if (state.cursorY - lineObj.height < this.bottomY && state.current.length > 0) {
            state.pages.push(state.current);
            state.current = [];
            state.cursorY = this.topY;
        }
        state.current.push(lineObj);
        state.cursorY -= lineObj.height;
    }

    /**
     * Renders all text pages plus the vector pages for the AI-provided flowchart and swimlane.
     * @param {Array<Array<Object>>} pages - The paginated text pages.
     * @param {Object} evaluation - The evaluation object including flowchart and swimlane.
     * @param {Object} pal - The active PDF color palette.
     * @returns {Array<string>} All assembled PDF page content streams.
     */
    buildAllPdfStreams(pages, evaluation, pal) {
        const safeTitle = this.escapePdfText(evaluation.documentTitle || "Auswertung");
        const totalPages = pages.length + this.drawer.countDiagramPages(evaluation);
        const streams = [];
        for (let i = 0; i < pages.length; i++) {
            streams.push(this.renderTextPageStream(pages[i], i + 1, totalPages, safeTitle, pal));
        }
        const diagrams = this.drawer.buildDiagramPages(evaluation, pal, safeTitle, pages.length + 1, totalPages, this.escapePdfText.bind(this));
        for (let i = 0; i < diagrams.length; i++) { streams.push(diagrams[i]); }
        return streams;
    }

    /**
     * Renders the PDF stream for a single styled reference text page with card framing.
     * @param {Array<Object>} pageLines - The lines placed on this page.
     * @param {number} pageNum - Current 1-based page number.
     * @param {number} totalPages - Total page count.
     * @param {string} safeTitle - The PDF-escaped document title.
     * @param {Object} pal - The active PDF color palette.
     * @returns {string} The complete PDF content stream for this page.
     */
    renderTextPageStream(pageLines, pageNum, totalPages, safeTitle, pal) {
        const ops = [this.drawer.buildPageChromeOps(pal, safeTitle, pageNum, totalPages)];
        ops.push(this.drawer.buildCardFrameOp(792, 58, pal));
        let yPos = this.topY;
        for (let i = 0; i < pageLines.length; i++) {
            if (pageLines[i].kind !== "spacer") {
                ops.push(this.drawer.buildStyledTextOp(pageLines[i], yPos, pal, this.escapePdfText(pageLines[i].text)));
            }
            yPos -= pageLines[i].height;
        }
        return ops.join("\n");
    }

    /**
     * Encodes plain text safely for PDF string literals including WinAnsi umlauts and Euro.
     * @param {string} text - The plain input text.
     * @returns {string} The safely escaped PDF string.
     */
    escapePdfText(text) {
        const str = String(text || "");
        let out = "";
        for (let i = 0; i < str.length; i++) {
            out += this.encodePdfChar(str.charAt(i));
        }
        return out;
    }

    /**
     * Encodes a single character into PDF-safe ASCII or WinAnsi octal escape sequence.
     * @param {string} ch - The single character to encode.
     * @returns {string} The PDF string representation of the character.
     */
    encodePdfChar(ch) {
        if (ch === "\\" || ch === "(" || ch === ")") { return `\\${ch}`; }
        if (ch === "€") { return "\\200"; }
        const code = ch.charCodeAt(0);
        if (code >= 32 && code <= 126) { return ch; }
        if (code >= 160 && code <= 255) { return `\\${code.toString(8)}`; }
        return " ";
    }

    /**
     * Assembles all PDF objects, cross-reference table, and trailer into a valid PDF 1.4 file.
     * @param {Array<string>} pageStreams - Content streams for all pages.
     * @returns {string} The complete PDF-1.4 byte string.
     */
    assemblePdfDocument(pageStreams) {
        const state = { parts: ["%PDF-1.4\n"], offsets: [0], byteLen: 9 };
        const kids = this.buildPageKidsList(pageStreams.length);
        this.appendPdfObject(state, 1, "<< /Type /Catalog /Pages 2 0 R >>");
        this.appendPdfObject(state, 2, `<< /Type /Pages /Kids [${kids}] /Count ${pageStreams.length} >>`);
        this.appendPdfObject(state, 3, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
        this.appendPdfObject(state, 4, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
        this.appendAllPageObjects(state, pageStreams);
        state.parts.push(this.buildXrefTable(state.offsets, state.byteLen));
        return state.parts.join("");
    }

    /**
     * Builds the space-separated object reference list for the PDF /Kids array.
     * @param {number} pageCount - Total number of document pages.
     * @returns {string} Space-separated PDF indirect object references.
     */
    buildPageKidsList(pageCount) {
        const refs = [];
        for (let i = 0; i < pageCount; i++) { refs.push(`${5 + i * 2} 0 R`); }
        return refs.join(" ");
    }

    /**
     * Appends the Page dictionary object and its matching stream object for each page.
     * @param {Object} state - The document assembler state.
     * @param {Array<string>} pageStreams - Content streams for all pages.
     * @returns {void}
     */
    appendAllPageObjects(state, pageStreams) {
        for (let i = 0; i < pageStreams.length; i++) {
            const pageId = 5 + i * 2;
            const streamId = pageId + 1;
            this.appendPdfObject(state, pageId, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${this.pageWidth} ${this.pageHeight}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${streamId} 0 R >>`);
            this.appendPdfObject(state, streamId, `<< /Length ${pageStreams[i].length} >>\nstream\n${pageStreams[i]}\nendstream`);
        }
    }

    /**
     * Appends one numbered PDF indirect object and records its exact byte offset.
     * @param {Object} state - The document assembler state.
     * @param {number} objNum - The indirect object number.
     * @param {string} body - The serialized object body.
     * @returns {void}
     */
    appendPdfObject(state, objNum, body) {
        const block = `${objNum} 0 obj\n${body}\nendobj\n`;
        state.offsets.push(state.byteLen);
        state.parts.push(block);
        state.byteLen += block.length;
    }

    /**
     * Builds the PDF cross-reference table, trailer dictionary, and EOF marker.
     * @param {Array<number>} offsets - Recorded byte offsets for all objects.
     * @param {number} xrefStart - Byte offset where the xref table begins.
     * @returns {string} The complete xref and trailer block.
     */
    buildXrefTable(offsets, xrefStart) {
        const lines = [`xref\n0 ${offsets.length}`, "0000000000 65535 f "];
        for (let i = 1; i < offsets.length; i++) {
            lines.push(`${String(offsets[i]).padStart(10, "0")} 00000 n `);
        }
        lines.push(`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`);
        return lines.join("\n");
    }

    /**
     * Converts the ASCII PDF string into a Uint8Array ready for Blob export.
     * @param {string} pdfString - The assembled PDF string.
     * @returns {Uint8Array} The binary PDF byte buffer.
     */
    toByteArray(pdfString) {
        const bytes = new Uint8Array(pdfString.length);
        for (let i = 0; i < pdfString.length; i++) {
            bytes[i] = pdfString.charCodeAt(i) & 255;
        }
        return bytes;
    }
}
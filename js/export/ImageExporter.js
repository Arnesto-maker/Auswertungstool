/**
 * Renders every thematic evaluation page 1:1 as an individual high-resolution JPG image.
 */
class ImageExporter {
    /**
     * Initializes canvas ID, JPEG quality, max page height guard, painter, diagram renderer, and variant builder.
     */
    constructor() {
        this.canvasId = "pdfWorkCanvas";
        this.quality = 0.94;
        this.maxPageHeight = 3200;
        this.painter = new CanvasLayoutPainter();
        this.diagramRenderer = new FlowchartCanvasRenderer();
        this.variantBuilder = new VariantBuilder();
    }

    /**
     * Builds a sanitized per-page JPG download filename derived from title and page number.
     * @param {string} documentTitle - Document title string.
     * @param {number} pageNum - 1-based page number.
     * @param {number} totalPages - Total count of generated pages.
     * @returns {string} Safe JPG filename string.
     */
    buildPageFilename(documentTitle, pageNum, totalPages) {
        const cleaned = String(documentTitle || "Interview_Fall").replace(/[^a-zA-Z0-9_-]+/g, "_").replace(/^_+|_+$/g, "") || "Auswertung";
        if (totalPages <= 1) { return `${cleaned}_Auswertung.jpg`; }
        return `${cleaned}_Seite_${String(pageNum).padStart(2, "0")}.jpg`;
    }

    /**
     * Selects the matching styling profile from VariantBuilder for the active tab index.
     * @param {number} variantIndex - Zero-based variant index (0 through 2).
     * @returns {Object} Resolved variant profile object.
     */
    resolveProfile(variantIndex) {
        const profiles = this.variantBuilder.profiles;
        if (variantIndex >= 0 && variantIndex < profiles.length) { return profiles[variantIndex]; }
        return profiles[0];
    }

    /**
     * Executes operation O6 and renders every thematic page 1:1 into separate downloadable JPGs.
     * @param {Object} evaluation - Normalized evaluation JSON object.
     * @param {number} variantIndex - Selected variant index (0 through 2).
     * @param {string} designFeedback - Optional design refinement note.
     * @returns {Object} Export bundle with ok, pages array, totalPages, and aggregate byteSize.
     */
    generateImage(evaluation, variantIndex, designFeedback) {
        try {
            const target = this.getExportCanvas();
            if (!target) { return this.buildErrorResult(); }
            const profile = this.resolveProfile(variantIndex);
            const grouped = this.variantBuilder.groupEvaluationPages(evaluation);
            const pages = this.renderAllPages(target, evaluation, grouped, profile, designFeedback);
            return this.buildSuccessBundle(pages);
        } catch (error) {
            return this.buildErrorResult();
        }
    }

    /**
     * Iterates over all grouped pages and encodes each page canvas to an individual JPG object.
     * @param {Object} target - Object with canvas and ctx.
     * @param {Object} evaluation - Normalized evaluation JSON.
     * @param {Array<Object>} grouped - Page descriptors from VariantBuilder.
     * @param {Object} profile - Variant color and font profile.
     * @param {string} designFeedback - Optional design feedback string.
     * @returns {Array<Object>} Array of rendered page JPG export objects.
     */
    renderAllPages(target, evaluation, grouped, profile, designFeedback) {
        const pages = [];
        for (let i = 0; i < grouped.length; i++) {
            const plan = this.buildPageRenderPlan(target.ctx, evaluation, grouped[i], profile, designFeedback);
            target.canvas.width = plan.width;
            target.canvas.height = Math.min(this.maxPageHeight, Math.ceil(plan.canvasHeight));
            this.painter.paintPage(target.ctx, plan, profile, this.diagramRenderer);
            pages.push(this.encodePageCanvasToJpg(target.canvas, evaluation.documentTitle, grouped[i]));
        }
        return pages;
    }

    /**
     * Wraps all rendered page JPGs into the normalized multi-page export bundle.
     * @param {Array<Object>} pages - Rendered page JPG objects.
     * @returns {Object} Complete multi-page export bundle.
     */
    buildSuccessBundle(pages) {
        let totalBytes = 0;
        for (let i = 0; i < pages.length; i++) { totalBytes += pages[i].byteSize; }
        const first = pages[0];
        return { ok: true, pages: pages, totalPages: pages.length, fileName: first.fileName, dataUrl: first.dataUrl, blob: first.blob, byteSize: totalBytes, width: first.width, height: first.height };
    }

    /**
     * Retrieves the shared workspace canvas element and its 2D context.
     * @returns {Object|null} Object with canvas and ctx, or null if unavailable.
     */
    getExportCanvas() {
        if (typeof document === "undefined") { return null; }
        const canvas = document.getElementById(this.canvasId);
        if (!canvas || typeof canvas.getContext !== "function") { return null; }
        const ctx = canvas.getContext("2d");
        if (!ctx) { return null; }
        return { canvas: canvas, ctx: ctx };
    }

    /**
     * Encodes the currently painted page canvas into a JPEG data URL and Blob.
     * @param {HTMLCanvasElement} canvas - Rendered workspace canvas.
     * @param {string} documentTitle - Document title for filename creation.
     * @param {Object} page - Page descriptor containing pageNum, totalPages, and pageTitle.
     * @returns {Object} Single page JPG descriptor.
     */
    encodePageCanvasToJpg(canvas, documentTitle, page) {
        const dataUrl = canvas.toDataURL("image/jpeg", this.quality);
        const bytes = this.decodeDataUrlBytes(dataUrl);
        const blob = new Blob([bytes], { type: "image/jpeg" });
        return { pageNum: page.pageNum, totalPages: page.totalPages, pageTitle: page.pageTitle, blob: blob, dataUrl: dataUrl, fileName: this.buildPageFilename(documentTitle, page.pageNum, page.totalPages), byteSize: bytes.length, width: canvas.width, height: canvas.height };
    }

    /**
     * Decodes a base64 JPEG data URL into a binary Uint8Array without external libraries.
     * @param {string} dataUrl - Base64 JPEG data URL string.
     * @returns {Uint8Array} Decoded binary JPEG byte buffer.
     */
    decodeDataUrlBytes(dataUrl) {
        const commaIdx = String(dataUrl || "").indexOf(",");
        if (commaIdx === -1) { return new Uint8Array(0); }
        const raw = atob(dataUrl.slice(commaIdx + 1));
        const bytes = new Uint8Array(raw.length);
        for (let i = 0; i < raw.length; i++) { bytes[i] = raw.charCodeAt(i) & 255; }
        return bytes;
    }

    /**
     * Evaluates decision e7 to confirm that every generated page JPG is valid and downloadable.
     * @param {Object} exportResult - Return bundle produced by generateImage.
     * @returns {boolean} True when at least one valid JPG page exists and all pages pass checks.
     */
    validateImageOutput(exportResult) {
        if (!exportResult || !exportResult.ok || !Array.isArray(exportResult.pages) || exportResult.pages.length === 0) { return false; }
        for (let i = 0; i < exportResult.pages.length; i++) {
            const p = exportResult.pages[i];
            if (!p || p.byteSize < 100 || String(p.dataUrl || "").indexOf("data:image/jpeg;base64,") !== 0 || String(p.fileName || "").slice(-4) !== ".jpg") { return false; }
        }
        return true;
    }

    /**
     * Builds a normalized empty error result returned when image export fails.
     * @returns {Object} Failed export result object.
     */
    buildErrorResult() {
        return { ok: false, pages: [], totalPages: 0, blob: null, dataUrl: "", fileName: "", byteSize: 0, width: 0, height: 0 };
    }

    /**
     * Resolves typography sizes matching optional design feedback from modal i3.
     * @param {string} designFeedback - Optional design refinement text.
     * @returns {Object} Pixel font sizes, line heights, and target diagram width.
     */
    resolveMetrics(designFeedback) {
        const lower = String(designFeedback || "").toLowerCase();
        if (lower.indexOf("kompakt") !== -1 || lower.indexOf("klein") !== -1) {
            return { body: 18, lineH: 27, title: 34, kicker: 19, meta: 17, diagramW: 860 };
        }
        if (lower.indexOf("gross") !== -1 || lower.indexOf("groß") !== -1) {
            return { body: 23, lineH: 34, title: 40, kicker: 22, meta: 20, diagramW: 940 };
        }
        return { body: 20, lineH: 30, title: 36, kicker: 20, meta: 18, diagramW: 900 };
    }

    /**
     * Measures all blocks belonging to a single thematic page before painting it.
     * @param {CanvasRenderingContext2D} ctx - 2D canvas context.
     * @param {Object} evaluation - Evaluation JSON object.
     * @param {Object} page - Grouped page descriptor.
     * @param {Object} profile - Variant color and font profile.
     * @param {string} designFeedback - Optional design refinement string.
     * @returns {Object} Complete measured render plan for one page.
     */
    buildPageRenderPlan(ctx, evaluation, page, profile, designFeedback) {
        const m = this.resolveMetrics(designFeedback);
        const header = this.planPageHeader(ctx, evaluation, page, profile, m);
        let summary = null;
        if (page.includeSummary) { summary = this.planSummary(ctx, evaluation.summary, profile, m); }
        const cards = this.planPageCards(ctx, evaluation, page.items, profile, m);
        const footer = this.planFooter(evaluation, profile, designFeedback, page, m);
        const canvasHeight = this.sumPageHeight(header, summary, cards, footer);
        return { width: this.painter.width, canvasHeight: canvasHeight, metrics: m, header: header, summary: summary, cards: cards, footer: footer };
    }

    /**
     * Computes vertical height of one page respecting the minimum A4 sheet proportion.
     * @param {Object} header - Planned header block.
     * @param {Object|null} summary - Planned summary block or null.
     * @param {Array<Object>} cards - Planned section cards for this page.
     * @param {Object} footer - Planned footer block.
     * @returns {number} Required page canvas height in pixels.
     */
    sumPageHeight(header, summary, cards, footer) {
        let total = this.painter.padY + header.height + 26;
        if (summary) { total += summary.height + 26; }
        for (let i = 0; i < cards.length; i++) { total += cards[i].totalHeight + 24; }
        return Math.max(this.painter.minPageHeight, total + footer.height + this.painter.padY);
    }

    /**
     * Plans cover or continuation header lines and height for one page.
     * @param {CanvasRenderingContext2D} ctx - 2D canvas context.
     * @param {Object} evaluation - Evaluation JSON object.
     * @param {Object} page - Grouped page descriptor.
     * @param {Object} profile - Variant design profile.
     * @param {Object} m - Typography metrics.
     * @returns {Object} Planned header geometry and text lines.
     */
    planPageHeader(ctx, evaluation, page, profile, m) {
        const kicker = `ERGEBNISSE ZUM FALL · SEITE ${page.pageNum} / ${page.totalPages}`;
        if (!page.includeHeader) {
            const subLines = this.painter.wrapCanvasText(ctx, `Loesungen: ${evaluation.documentTitle || "Auswertung"} – ${page.pageTitle}`, this.painter.contentW, `400 ${m.meta}px ${profile.font}`);
            return { kicker: kicker, titleLines: [], subLines: subLines, height: 28 + subLines.length * (m.meta + 8) + 20 };
        }
        const titleLines = this.painter.wrapCanvasText(ctx, `Loesungen: ${evaluation.documentTitle || "Auswertung"}`, this.painter.contentW, `700 ${m.title}px ${profile.font}`);
        const subLines = this.painter.wrapCanvasText(ctx, `${profile.name} – ${profile.subtitle} | ${evaluation.analysisMethod}`, this.painter.contentW, `400 ${m.meta}px ${profile.font}`);
        return { kicker: kicker, titleLines: titleLines, subLines: subLines, height: 28 + titleLines.length * (m.title + 8) + subLines.length * (m.meta + 8) + 22 };
    }

    /**
     * Plans wrapped vertical rows and height for the highlighted result summary box.
     * @param {CanvasRenderingContext2D} ctx - 2D canvas context.
     * @param {string} summaryText - Raw summary text from evaluation.
     * @param {Object} profile - Variant design profile.
     * @param {Object} m - Typography metrics.
     * @returns {Object} Planned summary items and box height.
     */
    planSummary(ctx, summaryText, profile, m) {
        const rawLines = this.variantBuilder.splitLines(summaryText, true);
        const items = [];
        let h = 36;
        for (let i = 0; i < rawLines.length; i++) {
            const isHead = this.isHeadingLine(rawLines[i]);
            let weight = "600";
            if (isHead) { weight = "700"; }
            const wrapped = this.painter.wrapCanvasText(ctx, rawLines[i], this.painter.contentW - 64, `${weight} ${m.body}px ${profile.font}`);
            items.push({ isHead: isHead, lines: wrapped });
            h += wrapped.length * m.lineH + 10;
        }
        return { items: items, height: Math.max(76, h) };
    }

    /**
     * Checks whether a list line represents a subheading ending with a colon.
     * @param {string} line - Trimmed single line.
     * @returns {boolean} True for subheading lines, otherwise false.
     */
    isHeadingLine(line) {
        return line.charAt(line.length - 1) === ":" && line.indexOf("- ") !== 0 && !/^\d+\./.test(line);
    }

    /**
     * Plans all section or standalone diagram cards assigned to a single page.
     * @param {CanvasRenderingContext2D} ctx - 2D canvas context.
     * @param {Object} evaluation - Evaluation JSON object.
     * @param {Array<Object>} items - Page items from VariantBuilder.
     * @param {Object} profile - Variant design profile.
     * @param {Object} m - Typography metrics.
     * @returns {Array<Object>} Planned card descriptors for this page.
     */
    planPageCards(ctx, evaluation, items, profile, m) {
        const cards = [];
        for (let i = 0; i < items.length; i++) {
            const diag = this.buildDiagramPlan(items[i].diagramKind, evaluation, m.diagramW);
            if (items[i].kind === "diagram") {
                cards.push({ kicker: items[i].title, diagram: diag, rows: [], noteLines: [], cardHeight: diag.h + 44, totalHeight: diag.h + 78 });
            } else {
                cards.push(this.planSingleCard(ctx, items[i].section, diag, profile, m));
            }
        }
        return cards;
    }

    /**
     * Measures a matched flowchart or swimlane diagram box for canvas placement.
     * @param {string} kind - Diagram kind ("flow", "swim", or "").
     * @param {Object} evaluation - Evaluation JSON holding flowchart and swimlane.
     * @param {number} diagramW - Target diagram width in pixels.
     * @returns {Object|null} Measured diagram placement object or null.
     */
    buildDiagramPlan(kind, evaluation, diagramW) {
        if (kind === "flow" && evaluation.flowchart) {
            return { kind: "flow", data: evaluation.flowchart, w: diagramW, h: this.diagramRenderer.measureFlowchartHeight(evaluation.flowchart, diagramW) };
        }
        if (kind === "swim" && evaluation.swimlane) {
            return { kind: "swim", data: evaluation.swimlane, w: diagramW, h: this.diagramRenderer.measureSwimlaneHeight(evaluation.swimlane, diagramW) };
        }
        return null;
    }

    /**
     * Plans wrapped lines, optional diagram box, and card height for one section.
     * @param {CanvasRenderingContext2D} ctx - 2D canvas context.
     * @param {Object} section - Evaluation section object.
     * @param {Object|null} diagram - Matched diagram descriptor or null.
     * @param {Object} profile - Variant design profile.
     * @param {Object} m - Typography metrics.
     * @returns {Object} Planned section card geometry and lines.
     */
    planSingleCard(ctx, section, diagram, profile, m) {
        const rows = this.planCardRows(ctx, section.findings, profile, m);
        const noteLines = this.painter.wrapCanvasText(ctx, section.recommendation || "", this.painter.contentW - 48, `400 ${m.meta}px ${profile.font}`);
        let cardH = 40;
        if (diagram) { cardH += diagram.h + 22; }
        for (let i = 0; i < rows.length; i++) { cardH += rows[i].height; }
        if (noteLines.length > 0) { cardH += 22 + noteLines.length * (m.meta + 8); }
        return { kicker: String(section.criterion || "").toUpperCase(), diagram: diagram, rows: rows, noteLines: noteLines, cardHeight: cardH, totalHeight: 34 + cardH };
    }

    /**
     * Plans wrapped list rows and subheadings for a section findings text.
     * @param {CanvasRenderingContext2D} ctx - 2D canvas context.
     * @param {string} findingsText - Raw findings text.
     * @param {Object} profile - Variant design profile.
     * @param {Object} m - Typography metrics.
     * @returns {Array<Object>} Planned row descriptors with text lines and heights.
     */
    planCardRows(ctx, findingsText, profile, m) {
        const raw = this.variantBuilder.splitLines(findingsText, false);
        const rows = [];
        for (let i = 0; i < raw.length; i++) {
            const isHead = this.isHeadingLine(raw[i]);
            let font = `400 ${m.body}px ${profile.font}`;
            let extra = 10;
            if (isHead) { font = `700 ${m.body}px ${profile.font}`; extra = 16; }
            const wrapped = this.painter.wrapCanvasText(ctx, raw[i], this.painter.contentW - 72, font);
            rows.push({ isHead: isHead, lines: wrapped, height: wrapped.length * m.lineH + extra });
        }
        return rows;
    }

    /**
     * Plans left and right labels for a numbered page footer bar.
     * @param {Object} evaluation - Evaluation JSON object.
     * @param {Object} profile - Variant design profile.
     * @param {string} designFeedback - Optional design refinement string.
     * @param {Object} page - Grouped page descriptor.
     * @param {Object} m - Typography metrics.
     * @returns {Object} Planned footer text strings and height.
     */
    planFooter(evaluation, profile, designFeedback, page, m) {
        const note = String(designFeedback || "").trim();
        let right = `Seite ${page.pageNum} / ${page.totalPages} | ${profile.subtitle}`;
        if (note !== "") { right += ` | Design-Hinweis: ${note}`; }
        return { left: `Loesungen: ${evaluation.documentTitle || "Auswertung"}`, right: right, height: m.meta + 30 };
    }
}

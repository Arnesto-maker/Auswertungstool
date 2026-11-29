/**
 * Measures and renders a 1:1 high-resolution JPG image matching the selected evaluation layout variant.
 */
class ImageExporter {
    /**
     * Initializes canvas ID, JPEG quality, max height guard, painter, and diagram renderer.
     */
    constructor() {
        this.canvasId = "pdfWorkCanvas";
        this.quality = 0.94;
        this.maxHeight = 12000;
        this.painter = new CanvasLayoutPainter();
        this.diagramRenderer = new FlowchartCanvasRenderer();
        this.variantBuilder = new VariantBuilder();
    }

    /**
     * Builds a sanitized JPG download filename derived from the document title.
     * @param {string} documentTitle - The document title string.
     * @returns {string} The safe JPG filename string.
     */
    buildFilename(documentTitle) {
        const cleaned = String(documentTitle || "Interview_Fall").replace(/[^a-zA-Z0-9_-]+/g, "_").replace(/^_+|_+$/g, "");
        if (cleaned === "") { return "Auswertung.jpg"; }
        return `${cleaned}_Auswertung.jpg`;
    }

    /**
     * Selects the matching styling profile from VariantBuilder for the active tab index.
     * @param {number} variantIndex - Zero-based variant index (0 through 2).
     * @returns {Object} The resolved variant profile object.
     */
    resolveProfile(variantIndex) {
        const profiles = this.variantBuilder.profiles;
        if (variantIndex >= 0 && variantIndex < profiles.length) { return profiles[variantIndex]; }
        return profiles[0];
    }

    /**
     * Executes operation O6 and renders the chosen layout variant 1:1 into a JPG Blob and data URL.
     * @param {Object} evaluation - The normalized evaluation JSON object.
     * @param {number} variantIndex - The selected variant index (0 through 2).
     * @param {string} designFeedback - Optional design refinement note.
     * @returns {Object} Export result containing ok, blob, dataUrl, fileName, byteSize, width, and height.
     */
    generateImage(evaluation, variantIndex, designFeedback) {
        try {
            const target = this.getExportCanvas();
            if (!target) { return this.buildErrorResult(); }
            const profile = this.resolveProfile(variantIndex);
            const plan = this.buildRenderPlan(target.ctx, evaluation, profile, designFeedback);
            target.canvas.width = plan.width;
            target.canvas.height = Math.min(this.maxHeight, Math.ceil(plan.totalHeight));
            this.painter.paintFullDocument(target.ctx, plan, profile, this.diagramRenderer);
            return this.encodeCanvasToJpg(target.canvas, evaluation.documentTitle);
        } catch (error) {
            return this.buildErrorResult();
        }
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
     * Encodes the painted canvas into a JPEG data URL and downloadable Blob object.
     * @param {HTMLCanvasElement} canvas - The rendered workspace canvas.
     * @param {string} documentTitle - The document title for filename creation.
     * @returns {Object} Completed image export result object.
     */
    encodeCanvasToJpg(canvas, documentTitle) {
        const dataUrl = canvas.toDataURL("image/jpeg", this.quality);
        const bytes = this.decodeDataUrlBytes(dataUrl);
        const blob = new Blob([bytes], { type: "image/jpeg" });
        return { ok: true, blob: blob, dataUrl: dataUrl, fileName: this.buildFilename(documentTitle), byteSize: bytes.length, width: canvas.width, height: canvas.height };
    }

    /**
     * Decodes a base64 JPEG data URL into a binary Uint8Array without external libraries.
     * @param {string} dataUrl - The data:image/jpeg;base64 string.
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
     * Evaluates decision e7 to confirm that the generated JPG image is valid and downloadable.
     * @param {Object} exportResult - Return object produced by generateImage.
     * @returns {boolean} True when status, JPEG data URL, filename, and byte size are valid.
     */
    validateImageOutput(exportResult) {
        const validUrl = Boolean(exportResult && typeof exportResult.dataUrl === "string" && exportResult.dataUrl.indexOf("data:image/jpeg;base64,") === 0);
        const validName = Boolean(exportResult && typeof exportResult.fileName === "string" && exportResult.fileName.slice(-4) === ".jpg");
        return Boolean(validUrl && validName && exportResult.ok && exportResult.byteSize >= 100);
    }

    /**
     * Builds a normalized empty error result returned when image export fails.
     * @returns {Object} Failed export result object.
     */
    buildErrorResult() {
        return { ok: false, blob: null, dataUrl: "", fileName: "", byteSize: 0, width: 0, height: 0 };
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
     * Measures every visual block ahead of time so canvas height fits content accurately.
     * @param {CanvasRenderingContext2D} ctx - 2D canvas context used for text measurement.
     * @param {Object} evaluation - Normalized evaluation JSON object.
     * @param {Object} profile - Active variant color and font profile.
     * @param {string} designFeedback - Optional design refinement string.
     * @returns {Object} Complete measured render plan with exact total height.
     */
    buildRenderPlan(ctx, evaluation, profile, designFeedback) {
        const m = this.resolveMetrics(designFeedback);
        const header = this.planHeader(ctx, evaluation, profile, m);
        const summary = this.planSummary(ctx, evaluation.summary, profile, m);
        const cards = this.planAllCards(ctx, evaluation, profile, m);
        const footer = this.planFooter(evaluation, profile, designFeedback, m);
        const totalHeight = this.sumPlanHeight(header, summary, cards, footer);
        return { width: this.painter.width, totalHeight: totalHeight, metrics: m, header: header, summary: summary, cards: cards, footer: footer };
    }

    /**
     * Sums vertical heights of all planned document blocks plus outer margins.
     * @param {Object} header - Planned header block.
     * @param {Object} summary - Planned summary block.
     * @param {Array<Object>} cards - Planned section card blocks.
     * @param {Object} footer - Planned footer block.
     * @returns {number} Total required canvas height in pixels.
     */
    sumPlanHeight(header, summary, cards, footer) {
        let total = this.painter.padY + header.height + 24 + summary.height + 28;
        for (let i = 0; i < cards.length; i++) { total += cards[i].totalHeight + 24; }
        return total + footer.height + this.painter.padY;
    }

    /**
     * Plans wrapped lines and height for the top document header block.
     * @param {CanvasRenderingContext2D} ctx - 2D canvas context.
     * @param {Object} evaluation - Evaluation JSON object.
     * @param {Object} profile - Variant design profile.
     * @param {Object} m - Active typography metrics.
     * @returns {Object} Planned header geometry and lines.
     */
    planHeader(ctx, evaluation, profile, m) {
        const titleLines = this.painter.wrapCanvasText(ctx, `Loesungen: ${evaluation.documentTitle || "Auswertung"}`, this.painter.contentW, `700 ${m.title}px ${profile.font}`);
        const subText = `${profile.name} – ${profile.subtitle} | ${evaluation.analysisMethod}`;
        const subLines = this.painter.wrapCanvasText(ctx, subText, this.painter.contentW, `400 ${m.meta}px ${profile.font}`);
        return { titleLines: titleLines, subLines: subLines, height: 28 + titleLines.length * (m.title + 8) + subLines.length * (m.meta + 8) + 22 };
    }

    /**
     * Plans wrapped vertical rows and height for the highlighted result summary box.
     * @param {CanvasRenderingContext2D} ctx - 2D canvas context.
     * @param {string} summaryText - Raw summary text from evaluation.
     * @param {Object} profile - Variant design profile.
     * @param {Object} m - Active typography metrics.
     * @returns {Object} Planned summary items and box height.
     */
    planSummary(ctx, summaryText, profile, m) {
        const rawLines = this.splitStructuredLines(summaryText, true);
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
     * Splits inline list separators into trimmed non-empty lines via a classic loop.
     * @param {string} text - Raw summary or findings string.
     * @param {boolean} isSummary - True to apply summary-specific separators.
     * @returns {Array<string>} Array of trimmed non-empty lines.
     */
    splitStructuredLines(text, isSummary) {
        let norm = String(text || "");
        if (isSummary) { norm = norm.replace(/\s+\|\s+/g, "\n- ").replace(/;\s+/g, "\n- ").replace(/\s+->\s+/g, "\n- "); }
        else { norm = norm.replace(/\s+\|\s+/g, "\n"); }
        const parts = norm.replace(/\s+(\d+\.\s+)/g, "\n$1").split(/\r?\n/);
        const out = [];
        for (let i = 0; i < parts.length; i++) {
            const t = parts[i].trim();
            if (t !== "") { out.push(t); }
        }
        return out;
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
     * Plans all evaluation section cards plus any unplaced standalone diagram cards.
     * @param {CanvasRenderingContext2D} ctx - 2D canvas context.
     * @param {Object} evaluation - Normalized evaluation JSON object.
     * @param {Object} profile - Variant design profile.
     * @param {Object} m - Active typography metrics.
     * @returns {Array<Object>} Ordered list of planned section cards.
     */
    planAllCards(ctx, evaluation, profile, m) {
        const cards = [];
        const placed = { flow: false, swim: false };
        for (let i = 0; i < evaluation.sections.length; i++) {
            const sec = evaluation.sections[i];
            const diag = this.matchSectionDiagram(sec.criterion, evaluation, placed, m.diagramW);
            cards.push(this.planSingleCard(ctx, sec, diag, profile, m));
        }
        this.appendUnplacedDiagramCards(cards, evaluation, placed, m);
        return cards;
    }

    /**
     * Matches an evaluation section heading to the AI flowchart or swimlane once.
     * @param {string} criterion - Section heading text.
     * @param {Object} evaluation - Evaluation JSON with flowchart and swimlane.
     * @param {Object} placed - Placement tracker object.
     * @param {number} diagramW - Target diagram width inside cards.
     * @returns {Object|null} Diagram placement object or null.
     */
    matchSectionDiagram(criterion, evaluation, placed, diagramW) {
        const lower = String(criterion || "").toLowerCase();
        if (lower.indexOf("fluss") !== -1 && !placed.flow && evaluation.flowchart) {
            placed.flow = true;
            return { kind: "flow", data: evaluation.flowchart, w: diagramW, h: this.diagramRenderer.measureFlowchartHeight(evaluation.flowchart, diagramW) };
        }
        if (lower.indexOf("swimlane") !== -1 && !placed.swim && evaluation.swimlane) {
            placed.swim = true;
            return { kind: "swim", data: evaluation.swimlane, w: diagramW, h: this.diagramRenderer.measureSwimlaneHeight(evaluation.swimlane, diagramW) };
        }
        return null;
    }

    /**
     * Appends standalone diagram cards when no section title matched flowchart or swimlane.
     * @param {Array<Object>} cards - Target card plan array.
     * @param {Object} evaluation - Evaluation JSON with flowchart and swimlane.
     * @param {Object} placed - Placement tracker object.
     * @param {Object} m - Active typography metrics.
     * @returns {void}
     */
    appendUnplacedDiagramCards(cards, evaluation, placed, m) {
        if (!placed.flow && evaluation.flowchart) {
            const h = this.diagramRenderer.measureFlowchartHeight(evaluation.flowchart, m.diagramW);
            cards.push({ kicker: "FLUSSDIAGRAMM", diagram: { kind: "flow", data: evaluation.flowchart, w: m.diagramW, h: h }, rows: [], noteLines: [], cardHeight: h + 44, totalHeight: h + 80 });
        }
        if (!placed.swim && evaluation.swimlane) {
            const h = this.diagramRenderer.measureSwimlaneHeight(evaluation.swimlane, m.diagramW);
            cards.push({ kicker: "SWIMLANE", diagram: { kind: "swim", data: evaluation.swimlane, w: m.diagramW, h: h }, rows: [], noteLines: [], cardHeight: h + 44, totalHeight: h + 80 });
        }
    }

    /**
     * Plans wrapped lines, optional diagram box, and card height for one section.
     * @param {CanvasRenderingContext2D} ctx - 2D canvas context.
     * @param {Object} section - Evaluation section object.
     * @param {Object|null} diagram - Matched diagram descriptor or null.
     * @param {Object} profile - Variant design profile.
     * @param {Object} m - Active typography metrics.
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
     * @param {Object} m - Active typography metrics.
     * @returns {Array<Object>} Planned row descriptors with text lines and heights.
     */
    planCardRows(ctx, findingsText, profile, m) {
        const raw = this.splitStructuredLines(findingsText, false);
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
     * Plans left and right labels for the document footer bar.
     * @param {Object} evaluation - Evaluation JSON object.
     * @param {Object} profile - Variant design profile.
     * @param {string} designFeedback - Optional design refinement string.
     * @param {Object} m - Active typography metrics.
     * @returns {Object} Planned footer text strings and height.
     */
    planFooter(evaluation, profile, designFeedback, m) {
        const note = String(designFeedback || "").trim();
        let right = profile.subtitle;
        if (note !== "") { right += ` | Design-Hinweis: ${note}`; }
        return { left: `Loesungen: ${evaluation.documentTitle || "Auswertung"}`, right: right, height: m.meta + 30 };
    }
}

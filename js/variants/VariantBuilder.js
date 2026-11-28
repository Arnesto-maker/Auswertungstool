/**
 * Generates three XSS-safe A4 HTML/CSS layout variants that display the AI evaluation and its drawn diagrams.
 */
class VariantBuilder {
    /**
     * Initializes the three layout variant profiles and the canvas diagram renderer.
     */
    constructor() {
        this.diagramRenderer = new FlowchartCanvasRenderer();
        this.profiles = [
            { id: "v1", name: "Variante 1", subtitle: "Referenz Dark Petrol", isDark: true, bg: "#0B222D", cardBg: "#103445", border: "#387A96", accent: "#E05A47", text: "#E6F1F6", muted: "#9EC2D4", hlBg: "#D7ECF7", hlText: "#0B222D", font: "Segoe UI, Arial, sans-serif" },
            { id: "v2", name: "Variante 2", subtitle: "Editorial Classic", isDark: false, bg: "#FFFFFF", cardBg: "#F8FAFC", border: "#CBD5E1", accent: "#E05A47", text: "#0F172A", muted: "#475569", hlBg: "#EFF6FF", hlText: "#0F172A", font: "Georgia, Times New Roman, serif" },
            { id: "v3", name: "Variante 3", subtitle: "Executive Blue", isDark: false, bg: "#FFFFFF", cardBg: "#F8FAFC", border: "#CBD5E1", accent: "#1D4ED8", text: "#0F172A", muted: "#475569", hlBg: "#DBEAFE", hlText: "#0F172A", font: "Segoe UI, Roboto, sans-serif" }
        ];
    }

    /**
     * Escapes dynamic strings strictly to prevent XSS and HTML injection.
     * @param {string} value - The raw dynamic text.
     * @returns {string} The safely escaped HTML string.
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
     * Builds all three layout variants for operation O5 including the drawn AI diagrams.
     * @param {Object} evaluation - The normalized evaluation JSON from O4.
     * @param {string} designFeedback - Optional design refinement feedback from input i3.
     * @returns {Array<Object>} List of three variant objects including srcdoc HTML.
     */
    buildAllVariants(evaluation, designFeedback) {
        const darkSet = this.renderDiagramSet(evaluation, true);
        const lightSet = this.renderDiagramSet(evaluation, false);
        const variants = [];
        for (let i = 0; i < this.profiles.length; i++) {
            const p = this.profiles[i];
            let images = lightSet;
            if (p.isDark) { images = darkSet; }
            variants.push({ id: p.id, name: p.name, subtitle: p.subtitle, srcdoc: this.buildSingleVariantDoc(evaluation, p, designFeedback, images) });
        }
        return variants;
    }

    /**
     * Renders the AI flowchart and swimlane structures as PNG data URLs for one theme.
     * @param {Object} evaluation - The normalized evaluation JSON.
     * @param {boolean} isDark - True for Dark Petrol styling.
     * @returns {Object} Image set with flow and swim data URLs (empty when unavailable).
     */
    renderDiagramSet(evaluation, isDark) {
        return { flow: this.diagramRenderer.renderDiagramDataUrl(evaluation.flowchart, isDark), swim: this.diagramRenderer.renderSwimlaneDataUrl(evaluation.swimlane, isDark) };
    }

    /**
     * Builds the complete isolated A4 HTML document for a single layout variant.
     * @param {Object} evaluation - The evaluation JSON object.
     * @param {Object} profile - The selected variant styling profile.
     * @param {string} designFeedback - Optional design feedback text.
     * @param {Object} images - Image set with flow and swim data URLs.
     * @returns {string} Complete HTML string suitable for iframe srcdoc.
     */
    buildSingleVariantDoc(evaluation, profile, designFeedback, images) {
        const css = this.buildVariantCss(profile, designFeedback);
        const body = this.buildVariantBody(evaluation, profile, designFeedback, images);
        return `<!DOCTYPE html><html lang="de"><head><meta charset="UTF-8"><style>${css}</style></head><body>${body}</body></html>`;
    }

    /**
     * Generates the isolated A4 stylesheet for dark reference or light editorial variants.
     * @param {Object} p - The variant design profile.
     * @param {string} designFeedback - Optional design feedback text.
     * @returns {string} The isolated CSS string for srcdoc.
     */
    buildVariantCss(p, designFeedback) {
        const fs = this.resolveDocumentFontSize(designFeedback);
        const base = `*{box-sizing:border-box;margin:0;padding:0;}body{font-family:${p.font};font-size:${fs};line-height:1.45;color:${p.text};background:${p.bg};padding:18pt;overflow-wrap:anywhere;overflow-x:hidden;}.doc-kicker{font-size:8.5pt;letter-spacing:0.08em;text-transform:uppercase;color:${p.accent};font-weight:700;}.doc-head{display:flex;flex-direction:column;gap:4pt;padding-bottom:10pt;border-bottom:1.5pt solid ${p.accent};margin-bottom:12pt;}.doc-title{font-size:17pt;font-weight:700;color:${p.text};}.doc-meta{font-size:9.5pt;color:${p.muted};}`;
        return `${base}${this.buildVariantCardCss(p)}`;
    }

    /**
     * Generates CSS rules for summary list, topic cards, structured lists, and diagram images.
     * @param {Object} p - The variant design profile.
     * @returns {string} The card and list CSS rules.
     */
    buildVariantCardCss(p) {
        return `.summary-box{display:flex;flex-direction:column;gap:4pt;padding:10pt 12pt;border-radius:6pt;background:${p.hlBg};color:${p.hlText};margin-bottom:14pt;}.summary-head{font-weight:700;margin-bottom:2pt;}.summary-row{padding:2pt 0 2pt 8pt;border-left:2pt solid ${p.accent};font-weight:600;}.section-list{display:flex;flex-direction:column;gap:12pt;}.sec-block{display:flex;flex-direction:column;gap:5pt;}.sec-kicker{font-size:10pt;font-weight:700;letter-spacing:0.05em;text-transform:uppercase;color:${p.accent};}.sec-card{display:flex;flex-direction:column;gap:5pt;padding:10pt 12pt;border-radius:6pt;border:1pt solid ${p.border};background:${p.cardBg};}.list-stack{display:flex;flex-direction:column;gap:4pt;}.list-subhead{margin-top:6pt;font-weight:700;color:${p.accent};}.list-row{padding:3pt 0 3pt 8pt;border-left:2pt solid ${p.border};}.sec-note{margin-top:6pt;padding-top:5pt;border-top:1pt solid ${p.border};color:${p.muted};font-size:9.5pt;}.flowchart-img{display:flex;width:100%;max-width:520px;height:auto;margin:6pt auto;border-radius:6pt;border:1pt solid ${p.border};}.doc-foot{display:flex;justify-content:space-between;margin-top:16pt;padding-top:6pt;border-top:1.5pt solid ${p.accent};font-size:8.5pt;color:${p.muted};}`;
    }

    /**
     * Deterministically adapts the A4 document font size based on optional design feedback.
     * @param {string} designFeedback - Feedback text from modal input i3.
     * @returns {string} The resolved A4 font size between 10pt and 12pt.
     */
    resolveDocumentFontSize(designFeedback) {
        const lower = String(designFeedback || "").toLowerCase();
        if (lower.indexOf("kompakt") !== -1 || lower.indexOf("klein") !== -1) { return "10pt"; }
        if (lower.indexOf("gross") !== -1 || lower.indexOf("groß") !== -1) { return "12pt"; }
        return "10.5pt";
    }

    /**
     * Assembles the complete HTML body of a single A4 evaluation variant.
     * @param {Object} evaluation - The evaluation JSON object.
     * @param {Object} profile - The variant design profile.
     * @param {string} designFeedback - Optional design feedback.
     * @param {Object} images - Image set with flow and swim data URLs.
     * @returns {string} The safely escaped body HTML markup.
     */
    buildVariantBody(evaluation, profile, designFeedback, images) {
        const head = this.buildHeaderBlock(evaluation, profile);
        const sum = `<section class="summary-box">${this.buildSummaryListHtml(evaluation.summary)}</section>`;
        const sections = this.buildSectionsHtml(evaluation.sections, images);
        const foot = this.buildFooterBlock(evaluation, profile, designFeedback);
        return `${head}${sum}<section class="section-list">${sections}</section>${foot}`;
    }

    /**
     * Formats the overall result summary vertically as stacked heading and bullet rows.
     * @param {string} summaryText - The raw summary text from the AI model.
     * @returns {string} XSS-safe HTML rows for the summary container.
     */
    buildSummaryListHtml(summaryText) {
        const normalized = this.splitSummaryItems(summaryText);
        const lines = normalized.split(/\r?\n/);
        let out = "";
        for (let i = 0; i < lines.length; i++) {
            const line = lines[i].trim();
            if (line !== "") { out += this.renderSingleSummaryLine(line); }
        }
        return out;
    }

    /**
     * Splits inline summary separators into distinct vertical lines for clean readability.
     * @param {string} text - The raw summary string.
     * @returns {string} Line-separated summary text.
     */
    splitSummaryItems(text) {
        return String(text || "")
            .replace(/\s+\|\s+/g, "\n- ")
            .replace(/;\s+/g, "\n- ")
            .replace(/\s+->\s+/g, "\n- ")
            .replace(/\s+(\d+\.\s+)/g, "\n$1");
    }

    /**
     * Renders a single result summary line as either a header row or a bulleted row.
     * @param {string} line - The trimmed summary line.
     * @returns {string} XSS-safe HTML div element.
     */
    renderSingleSummaryLine(line) {
        const safe = this.escapeHtml(line);
        if (line.charAt(line.length - 1) === ":" && line.indexOf("- ") !== 0 && !/^\d+\./.test(line)) {
            return `<div class="summary-head">${safe}</div>`;
        }
        return `<div class="summary-row">${safe}</div>`;
    }

    /**
     * Builds the document header section matching the reference solution layout.
     * @param {Object} evaluation - The evaluation JSON object.
     * @param {Object} profile - The variant profile object.
     * @returns {string} HTML markup for the document header.
     */
    buildHeaderBlock(evaluation, profile) {
        const title = this.escapeHtml(evaluation.documentTitle);
        const sub = this.escapeHtml(`${profile.name} – ${profile.subtitle} | ${evaluation.analysisMethod}`);
        return `<header class="doc-head"><span class="doc-kicker">ERGEBNISSE ZUM FALL</span><h1 class="doc-title">Loesungen: ${title}</h1><p class="doc-meta">${sub}</p></header>`;
    }

    /**
     * Renders all evaluation sections and embeds each diagram in its matching section.
     * @param {Array<Object>} sections - The evaluated topic blocks.
     * @param {Object} images - Image set with flow and swim data URLs.
     * @returns {string} HTML markup for all topic blocks.
     */
    buildSectionsHtml(sections, images) {
        let html = "";
        const placed = { flow: false, swim: false };
        for (let i = 0; i < sections.length; i++) {
            const imgHtml = this.resolveSectionImage(sections[i].criterion, images, placed);
            html += `<article class="sec-block"><h2 class="sec-kicker">${this.escapeHtml(sections[i].criterion)}</h2><div class="sec-card">${imgHtml}<div class="list-stack">${this.buildStructuredListHtml(sections[i].findings)}</div><p class="sec-note">${this.escapeHtml(sections[i].recommendation)}</p></div></article>`;
        }
        return `${html}${this.buildUnplacedDiagrams(images, placed)}`;
    }

    /**
     * Returns the diagram image belonging to a section title and marks it as placed.
     * @param {string} criterion - The section title.
     * @param {Object} images - Image set with flow and swim data URLs.
     * @param {Object} placed - Tracker of already placed diagrams.
     * @returns {string} The img tag HTML or an empty string.
     */
    resolveSectionImage(criterion, images, placed) {
        const lower = String(criterion || "").toLowerCase();
        if (lower.indexOf("fluss") !== -1 && !placed.flow && images.flow !== "") { placed.flow = true; return this.buildDiagramImg(images.flow, "Gezeichnetes Flussdiagramm"); }
        if (lower.indexOf("swimlane") !== -1 && !placed.swim && images.swim !== "") { placed.swim = true; return this.buildDiagramImg(images.swim, "Gezeichnete Swimlane"); }
        return "";
    }

    /**
     * Appends dedicated blocks for diagrams that did not match any section title.
     * @param {Object} images - Image set with flow and swim data URLs.
     * @param {Object} placed - Tracker of already placed diagrams.
     * @returns {string} HTML markup for remaining diagram blocks.
     */
    buildUnplacedDiagrams(images, placed) {
        let html = "";
        if (!placed.flow && images.flow !== "") { html += this.buildDiagramArticle("FLUSSDIAGRAMM", images.flow, "Gezeichnetes Flussdiagramm"); }
        if (!placed.swim && images.swim !== "") { html += this.buildDiagramArticle("SWIMLANE", images.swim, "Gezeichnete Swimlane"); }
        return html;
    }

    /**
     * Builds an image tag for a canvas-rendered diagram data URL.
     * @param {string} url - The PNG data URL produced by the canvas renderer.
     * @param {string} alt - Accessible alternative text.
     * @returns {string} The img tag HTML.
     */
    buildDiagramImg(url, alt) {
        return `<img class="flowchart-img" src="${url}" alt="${alt}">`;
    }

    /**
     * Builds a standalone section block that only contains a diagram image.
     * @param {string} title - The section title.
     * @param {string} url - The PNG data URL.
     * @param {string} alt - Accessible alternative text.
     * @returns {string} HTML markup for the diagram block.
     */
    buildDiagramArticle(title, url, alt) {
        return `<article class="sec-block"><h2 class="sec-kicker">${title}</h2><div class="sec-card">${this.buildDiagramImg(url, alt)}</div></article>`;
    }

    /**
     * Formats container text cleanly as a vertical bulleted and numbered list.
     * @param {string} rawText - The raw findings text from the AI model.
     * @returns {string} HTML markup with stacked line blocks.
     */
    buildStructuredListHtml(rawText) {
        const normalized = this.splitInlineListItems(rawText);
        const lines = normalized.split(/\r?\n/);
        let out = "";
        for (let i = 0; i < lines.length; i++) {
            const line = lines[i].trim();
            if (line !== "") { out += this.renderSingleListLine(line); }
        }
        return out;
    }

    /**
     * Breaks inline pipe-separated or numbered items onto individual lines.
     * @param {string} text - The input text string.
     * @returns {string} The line-separated text string.
     */
    splitInlineListItems(text) {
        return String(text || "")
            .replace(/\s+\|\s+/g, "\n")
            .replace(/\s+(\d+\.\s+)/g, "\n$1");
    }

    /**
     * Renders a single container list line or subheading safely against XSS.
     * @param {string} line - The trimmed line of text.
     * @returns {string} HTML row element for the container list.
     */
    renderSingleListLine(line) {
        const safe = this.escapeHtml(line);
        if (line.charAt(line.length - 1) === ":" && !/^\d+\./.test(line) && line.indexOf("- ") !== 0) {
            return `<div class="list-subhead">${safe}</div>`;
        }
        return `<div class="list-row">${safe}</div>`;
    }

    /**
     * Generates the document footer matching the reference PDF with optional design note.
     * @param {Object} evaluation - The evaluation JSON object.
     * @param {Object} profile - The variant profile object.
     * @param {string} designFeedback - Optional design feedback string.
     * @returns {string} HTML markup for the document footer.
     */
    buildFooterBlock(evaluation, profile, designFeedback) {
        const note = String(designFeedback || "").trim();
        let right = this.escapeHtml(profile.subtitle);
        if (note !== "") { right += ` | Design-Hinweis: ${this.escapeHtml(note)}`; }
        return `<footer class="doc-foot"><span>Loesungen: ${this.escapeHtml(evaluation.documentTitle)}</span><span>${right}</span></footer>`;
    }

    /**
     * Builds XSS-safe HTML for the isolated A4 browser print container without status tags.
     * @param {Object} evaluation - The evaluation JSON object.
     * @returns {string} Safely escaped HTML markup for the print container.
     */
    buildPrintHostHtml(evaluation) {
        let cards = "";
        for (let i = 0; i < evaluation.sections.length; i++) {
            const sec = evaluation.sections[i];
            cards += `<div class="print-section-card"><div class="print-section-title">${this.escapeHtml(sec.criterion)}</div><div class="list-stack">${this.buildStructuredListHtml(sec.findings)}</div><p>${this.escapeHtml(sec.recommendation)}</p></div>`;
        }
        return `<div class="print-doc-header"><h1 class="print-doc-title">Loesungen: ${this.escapeHtml(evaluation.documentTitle)}</h1><p class="print-doc-meta">Methode: ${this.escapeHtml(evaluation.analysisMethod)}</p></div><div class="summary-box">${this.buildSummaryListHtml(evaluation.summary)}</div>${cards}`;
    }
}

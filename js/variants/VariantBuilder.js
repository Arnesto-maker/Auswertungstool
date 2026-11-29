/**
 * Groups evaluations into thematic page containers and generates three XSS-safe multi-page HTML/CSS layout variants.
 */
class VariantBuilder {
    /**
     * Initializes the three layout variant profiles and the canvas diagram renderer.
     */
    constructor() {
        this.diagramRenderer = new FlowchartCanvasRenderer();
        this.profiles = [
            { id: "v1", name: "Variante 1", subtitle: "Referenz Dark Petrol", isDark: true, bg: "#0B222D", sheetGapBg: "#06151D", cardBg: "#103445", border: "#387A96", accent: "#E05A47", text: "#E6F1F6", muted: "#9EC2D4", hlBg: "#D7ECF7", hlText: "#0B222D", font: "Segoe UI, Arial, sans-serif" },
            { id: "v2", name: "Variante 2", subtitle: "Editorial Classic", isDark: false, bg: "#FFFFFF", sheetGapBg: "#CBD5E1", cardBg: "#F8FAFC", border: "#CBD5E1", accent: "#E05A47", text: "#0F172A", muted: "#475569", hlBg: "#EFF6FF", hlText: "#0F172A", font: "Georgia, Times New Roman, serif" },
            { id: "v3", name: "Variante 3", subtitle: "Executive Blue", isDark: false, bg: "#FFFFFF", sheetGapBg: "#CBD5E1", cardBg: "#F8FAFC", border: "#CBD5E1", accent: "#1D4ED8", text: "#0F172A", muted: "#475569", hlBg: "#DBEAFE", hlText: "#0F172A", font: "Segoe UI, Roboto, sans-serif" }
        ];
    }

    /**
     * Escapes dynamic strings strictly to prevent XSS and HTML injection.
     * @param {string} value - Raw dynamic text.
     * @returns {string} Safely escaped HTML string.
     */
    escapeHtml(value) {
        return String(value || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
    }

    /**
     * Groups all sections and diagrams into balanced thematic pages (target 1.0 to 1.5 A4 pages).
     * @param {Object} evaluation - Normalized evaluation JSON object.
     * @returns {Array<Object>} Ordered list of page descriptors shared by HTML preview and JPG export.
     */
    groupEvaluationPages(evaluation) {
        const items = this.collectThematicItems(evaluation);
        const sumWeight = 460 + this.splitLines(evaluation.summary, true).length * 42;
        const pages = [{ includeHeader: true, includeSummary: true, weight: sumWeight, items: [] }];
        for (let i = 0; i < items.length; i++) {
            this.assignItemToPage(pages, items[i]);
        }
        return this.finalizePageMetadata(pages);
    }

    /**
     * Collects all sections with matched diagrams plus any standalone unplaced diagrams.
     * @param {Object} evaluation - Normalized evaluation JSON object.
     * @returns {Array<Object>} Ordered thematic item descriptors with estimated visual weights.
     */
    collectThematicItems(evaluation) {
        const items = [];
        const placed = { flow: false, swim: false };
        const secs = evaluation.sections || [];
        for (let i = 0; i < secs.length; i++) {
            const diagKind = this.resolveItemDiagramKind(secs[i].criterion, evaluation, placed);
            items.push({ kind: "section", title: secs[i].criterion, section: secs[i], diagramKind: diagKind, weight: this.estimateItemWeight(secs[i], diagKind) });
        }
        if (!placed.flow && evaluation.flowchart) { items.push({ kind: "diagram", title: "FLUSSDIAGRAMM", section: null, diagramKind: "flow", weight: 1200 }); }
        if (!placed.swim && evaluation.swimlane) { items.push({ kind: "diagram", title: "SWIMLANE", section: null, diagramKind: "swim", weight: 900 }); }
        return items;
    }

    /**
     * Matches a section heading to either the flowchart or swimlane diagram once.
     * @param {string} criterion - Section heading text.
     * @param {Object} evaluation - Normalized evaluation JSON object.
     * @param {Object} placed - Placement tracker object.
     * @returns {string} Diagram kind ("flow", "swim", or "").
     */
    resolveItemDiagramKind(criterion, evaluation, placed) {
        const lower = String(criterion || "").toLowerCase();
        if (lower.indexOf("fluss") !== -1 && !placed.flow && evaluation.flowchart) { placed.flow = true; return "flow"; }
        if (lower.indexOf("swimlane") !== -1 && !placed.swim && evaluation.swimlane) { placed.swim = true; return "swim"; }
        return "";
    }

    /**
     * Estimates visual page height units for a section item including optional diagram height.
     * @param {Object} section - Evaluation section object.
     * @param {string} diagramKind - Matched diagram kind or empty string.
     * @returns {number} Estimated height weight in page units.
     */
    estimateItemWeight(section, diagramKind) {
        const lines = this.splitLines(section.findings, false);
        let weight = 190 + Math.ceil(String(section.recommendation || "").length / 78) * 32;
        for (let i = 0; i < lines.length; i++) { weight += Math.max(1, Math.ceil(lines[i].length / 70)) * 34 + 10; }
        if (diagramKind === "flow") { weight += 1020; }
        if (diagramKind === "swim") { weight += 680; }
        return weight;
    }

    /**
     * Places a thematic item onto the active page or opens a fresh page when limits are reached.
     * @param {Array<Object>} pages - Mutable array of page buckets.
     * @param {Object} item - Thematic item descriptor with weight and diagramKind.
     * @returns {void}
     */
    assignItemToPage(pages, item) {
        const cur = pages[pages.length - 1];
        const hasOwnDiagram = item.diagramKind !== "";
        const fitsCurrent = !hasOwnDiagram && cur.items.length < 2 && cur.weight + item.weight <= 1780;
        const canJoinFirst = cur.includeSummary && cur.items.length === 0 && !hasOwnDiagram && cur.weight + item.weight <= 1920;
        if (canJoinFirst || (fitsCurrent && !this.pageHasDiagram(cur))) {
            cur.items.push(item);
            cur.weight += item.weight;
            return;
        }
        pages.push({ includeHeader: false, includeSummary: false, weight: 120 + item.weight, items: [item] });
    }

    /**
     * Checks whether a page bucket already holds an embedded flowchart or swimlane diagram.
     * @param {Object} page - Page bucket descriptor.
     * @returns {boolean} True if any item on the page contains a diagram.
     */
    pageHasDiagram(page) {
        for (let i = 0; i < page.items.length; i++) {
            if (page.items[i].diagramKind !== "") { return true; }
        }
        return false;
    }

    /**
     * Assigns 1-based page numbers, total page count, and concise thematic page titles.
     * @param {Array<Object>} pages - Populated page buckets.
     * @returns {Array<Object>} Finalized page descriptor list.
     */
    finalizePageMetadata(pages) {
        for (let i = 0; i < pages.length; i++) {
            pages[i].pageNum = i + 1;
            pages[i].totalPages = pages.length;
            pages[i].pageTitle = this.buildPageLabel(pages[i]);
        }
        return pages;
    }

    /**
     * Builds a short human-readable topic caption for a single page card.
     * @param {Object} page - Finalized page descriptor.
     * @returns {string} Concise thematic page title.
     */
    buildPageLabel(page) {
        if (page.includeSummary && page.items.length === 0) { return "Ergebnis & Ueberblick"; }
        if (page.includeSummary) { return `Ergebnis & ${page.items[0].title}`; }
        if (page.items.length > 1) { return `${page.items[0].title} & ${page.items[1].title}`; }
        if (page.items.length === 1) { return page.items[0].title; }
        return `Seite ${page.pageNum}`;
    }

    /**
     * Builds all three multi-page layout variants for operation O5 including drawn diagrams.
     * @param {Object} evaluation - Normalized evaluation JSON from O4.
     * @param {string} designFeedback - Optional design refinement feedback from input i3.
     * @returns {Array<Object>} List of three variant objects including srcdoc HTML.
     */
    buildAllVariants(evaluation, designFeedback) {
        const darkSet = this.renderDiagramSet(evaluation, true);
        const lightSet = this.renderDiagramSet(evaluation, false);
        const pages = this.groupEvaluationPages(evaluation);
        const variants = [];
        for (let i = 0; i < this.profiles.length; i++) {
            const p = this.profiles[i];
            let images = lightSet;
            if (p.isDark) { images = darkSet; }
            variants.push({ id: p.id, name: p.name, subtitle: p.subtitle, pageCount: pages.length, srcdoc: this.buildSingleVariantDoc(evaluation, p, designFeedback, images, pages) });
        }
        return variants;
    }

    /**
     * Renders AI flowchart and swimlane structures as PNG data URLs for one theme.
     * @param {Object} evaluation - Normalized evaluation JSON.
     * @param {boolean} isDark - True for Dark Petrol styling.
     * @returns {Object} Image set containing flow and swim data URLs.
     */
    renderDiagramSet(evaluation, isDark) {
        return { flow: this.diagramRenderer.renderDiagramDataUrl(evaluation.flowchart, isDark), swim: this.diagramRenderer.renderSwimlaneDataUrl(evaluation.swimlane, isDark) };
    }

    /**
     * Builds the complete isolated multi-page HTML document for a single layout variant.
     * @param {Object} evaluation - Evaluation JSON object.
     * @param {Object} profile - Selected variant styling profile.
     * @param {string} designFeedback - Optional design feedback text.
     * @param {Object} images - Image set with flow and swim data URLs.
     * @param {Array<Object>} pages - Pre-grouped thematic page descriptors.
     * @returns {string} Complete HTML string suitable for iframe srcdoc.
     */
    buildSingleVariantDoc(evaluation, profile, designFeedback, images, pages) {
        const css = this.buildVariantCss(profile, designFeedback);
        const body = this.buildAllPagesHtml(evaluation, profile, designFeedback, images, pages);
        return `<!DOCTYPE html><html lang="de"><head><meta charset="UTF-8"><style>${css}</style></head><body><main class="pages-stack">${body}</main></body></html>`;
    }

    /**
     * Generates the isolated multi-page stylesheet for dark reference or light editorial variants.
     * @param {Object} p - Variant design profile.
     * @param {string} designFeedback - Optional design feedback text.
     * @returns {string} Isolated CSS string for srcdoc.
     */
    buildVariantCss(p, designFeedback) {
        const fs = this.resolveDocumentFontSize(designFeedback);
        const base = `*{box-sizing:border-box;margin:0;padding:0;}body{font-family:${p.font};font-size:${fs};line-height:1.45;color:${p.text};background:${p.sheetGapBg};padding:12pt;overflow-wrap:anywhere;overflow-x:hidden;}.pages-stack{display:flex;flex-direction:column;gap:14pt;}.page-sheet{display:flex;flex-direction:column;gap:10pt;padding:16pt;border-radius:8pt;border:1pt solid ${p.border};background:${p.bg};}.doc-kicker{font-size:8.5pt;letter-spacing:0.08em;text-transform:uppercase;color:${p.accent};font-weight:700;}.doc-head{display:flex;flex-direction:column;gap:4pt;padding-bottom:9pt;border-bottom:1.5pt solid ${p.accent};}.doc-title{font-size:16.5pt;font-weight:700;color:${p.text};}.doc-meta{font-size:9.5pt;color:${p.muted};}`;
        return `${base}${this.buildVariantCardCss(p)}`;
    }

    /**
     * Generates CSS rules for summary box, section cards, vertical lists, diagrams, and page footers.
     * @param {Object} p - Variant design profile.
     * @returns {string} Card and list CSS rules.
     */
    buildVariantCardCss(p) {
        return `.summary-box{display:flex;flex-direction:column;gap:4pt;padding:10pt 12pt;border-radius:6pt;background:${p.hlBg};color:${p.hlText};}.summary-head{font-weight:700;margin-bottom:2pt;}.summary-row{padding:2pt 0 2pt 8pt;border-left:2pt solid ${p.accent};font-weight:600;}.section-list{display:flex;flex-direction:column;gap:11pt;}.sec-block{display:flex;flex-direction:column;gap:5pt;}.sec-kicker{font-size:10pt;font-weight:700;letter-spacing:0.05em;text-transform:uppercase;color:${p.accent};}.sec-card{display:flex;flex-direction:column;gap:5pt;padding:10pt 12pt;border-radius:6pt;border:1pt solid ${p.border};background:${p.cardBg};}.list-stack{display:flex;flex-direction:column;gap:4pt;}.list-subhead{margin-top:6pt;font-weight:700;color:${p.accent};}.list-row{padding:3pt 0 3pt 8pt;border-left:2pt solid ${p.border};}.sec-note{margin-top:6pt;padding-top:5pt;border-top:1pt solid ${p.border};color:${p.muted};font-size:9.5pt;}.flowchart-img{display:flex;width:100%;max-width:520px;height:auto;margin:6pt auto;border-radius:6pt;border:1pt solid ${p.border};}.doc-foot{display:flex;justify-content:space-between;gap:8pt;margin-top:auto;padding-top:6pt;border-top:1.5pt solid ${p.accent};font-size:8.5pt;color:${p.muted};}`;
    }

    /**
     * Deterministically adapts document font size based on optional design feedback.
     * @param {string} designFeedback - Feedback text from modal input i3.
     * @returns {string} Resolved font size between 10pt and 12pt.
     */
    resolveDocumentFontSize(designFeedback) {
        const lower = String(designFeedback || "").toLowerCase();
        if (lower.indexOf("kompakt") !== -1 || lower.indexOf("klein") !== -1) { return "10pt"; }
        if (lower.indexOf("gross") !== -1 || lower.indexOf("groß") !== -1) { return "12pt"; }
        return "10.5pt";
    }

    /**
     * Renders every grouped thematic page as an independent visual sheet container.
     * @param {Object} evaluation - Evaluation JSON object.
     * @param {Object} profile - Variant design profile.
     * @param {string} designFeedback - Optional design feedback.
     * @param {Object} images - Image set with flow and swim data URLs.
     * @param {Array<Object>} pages - Grouped page descriptors.
     * @returns {string} Escaped HTML markup for all visual pages.
     */
    buildAllPagesHtml(evaluation, profile, designFeedback, images, pages) {
        let html = "";
        for (let i = 0; i < pages.length; i++) {
            html += this.buildSinglePageSheetHtml(evaluation, profile, designFeedback, images, pages[i]);
        }
        return html;
    }

    /**
     * Renders a single page container including header, optional summary, cards, and numbered footer.
     * @param {Object} evaluation - Evaluation JSON object.
     * @param {Object} profile - Variant design profile.
     * @param {string} designFeedback - Optional design feedback.
     * @param {Object} images - Image set with flow and swim data URLs.
     * @param {Object} page - Page descriptor object.
     * @returns {string} Escaped HTML markup for one page sheet.
     */
    buildSinglePageSheetHtml(evaluation, profile, designFeedback, images, page) {
        const head = this.buildPageHeaderHtml(evaluation, profile, page);
        let sum = "";
        if (page.includeSummary) { sum = `<section class="summary-box">${this.buildListHtml(evaluation.summary, true)}</section>`; }
        const cards = this.buildPageItemsHtml(page.items, images);
        const foot = this.buildFooterBlock(evaluation, profile, designFeedback, page);
        return `<section class="page-sheet" data-page="${page.pageNum}">${head}${sum}<div class="section-list">${cards}</div>${foot}</section>`;
    }

    /**
     * Builds the full cover header for page 1 or a compact continuation header for later pages.
     * @param {Object} evaluation - Evaluation JSON object.
     * @param {Object} profile - Variant profile object.
     * @param {Object} page - Page descriptor object.
     * @returns {string} HTML markup for the page header.
     */
    buildPageHeaderHtml(evaluation, profile, page) {
        const title = this.escapeHtml(evaluation.documentTitle);
        if (page.includeHeader) {
            const sub = this.escapeHtml(`${profile.name} – ${profile.subtitle} | ${evaluation.analysisMethod}`);
            return `<header class="doc-head"><span class="doc-kicker">ERGEBNISSE ZUM FALL · SEITE ${page.pageNum} / ${page.totalPages}</span><h1 class="doc-title">Loesungen: ${title}</h1><p class="doc-meta">${sub}</p></header>`;
        }
        return `<header class="doc-head"><span class="doc-kicker">ERGEBNISSE ZUM FALL · SEITE ${page.pageNum} / ${page.totalPages}</span><p class="doc-meta">Loesungen: ${title} – ${this.escapeHtml(page.pageTitle)}</p></header>`;
    }

    /**
     * Renders all thematic section or standalone diagram cards assigned to a single page.
     * @param {Array<Object>} items - Page item descriptors.
     * @param {Object} images - Image set with flow and swim data URLs.
     * @returns {string} HTML markup for all cards on this page.
     */
    buildPageItemsHtml(items, images) {
        let html = "";
        for (let i = 0; i < items.length; i++) {
            const imgHtml = this.buildDiagramImgHtml(items[i].diagramKind, images);
            if (items[i].kind === "diagram") {
                html += `<article class="sec-block"><h2 class="sec-kicker">${this.escapeHtml(items[i].title)}</h2><div class="sec-card">${imgHtml}</div></article>`;
            } else {
                const sec = items[i].section;
                html += `<article class="sec-block"><h2 class="sec-kicker">${this.escapeHtml(sec.criterion)}</h2><div class="sec-card">${imgHtml}<div class="list-stack">${this.buildListHtml(sec.findings, false)}</div><p class="sec-note">${this.escapeHtml(sec.recommendation)}</p></div></article>`;
            }
        }
        return html;
    }

    /**
     * Returns an image element matching a diagram kind when a data URL is available.
     * @param {string} kind - Diagram kind ("flow", "swim", or "").
     * @param {Object} images - Image set with flow and swim data URLs.
     * @returns {string} Image tag HTML or an empty string.
     */
    buildDiagramImgHtml(kind, images) {
        if (kind === "flow" && images.flow !== "") { return `<img class="flowchart-img" src="${images.flow}" alt="Gezeichnetes Flussdiagramm">`; }
        if (kind === "swim" && images.swim !== "") { return `<img class="flowchart-img" src="${images.swim}" alt="Gezeichnete Swimlane">`; }
        return "";
    }

    /**
     * Splits summary or findings text into clean trimmed lines without inline clutter.
     * @param {string} rawText - Raw text from the AI model.
     * @param {boolean} isSummary - True to apply summary-specific separators.
     * @returns {Array<string>} Ordered non-empty lines.
     */
    splitLines(rawText, isSummary) {
        let norm = String(rawText || "");
        if (isSummary) { norm = norm.replace(/\s+\|\s+/g, "\n- ").replace(/;\s+/g, "\n- ").replace(/\s+->\s+/g, "\n- "); }
        else { norm = norm.replace(/\s+\|\s+/g, "\n"); }
        const parts = norm.replace(/\s+(\d+\.\s+)/g, "\n$1").split(/\r?\n/);
        const out = [];
        for (let i = 0; i < parts.length; i++) {
            const line = parts[i].trim();
            if (line !== "") { out.push(line); }
        }
        return out;
    }

    /**
     * Formats summary or section findings vertically as stacked XSS-safe HTML rows.
     * @param {string} rawText - Raw text from the AI model.
     * @param {boolean} isSummary - True for summary styling, false for card list styling.
     * @returns {string} HTML markup with heading and bullet rows.
     */
    buildListHtml(rawText, isSummary) {
        const lines = this.splitLines(rawText, isSummary);
        let headCls = "list-subhead";
        let rowCls = "list-row";
        if (isSummary) { headCls = "summary-head"; rowCls = "summary-row"; }
        let out = "";
        for (let i = 0; i < lines.length; i++) {
            const isHead = lines[i].charAt(lines[i].length - 1) === ":" && lines[i].indexOf("- ") !== 0 && !/^\d+\./.test(lines[i]);
            let cls = rowCls;
            if (isHead) { cls = headCls; }
            out += `<div class="${cls}">${this.escapeHtml(lines[i])}</div>`;
        }
        return out;
    }

    /**
     * Generates the numbered page footer including optional design note.
     * @param {Object} evaluation - Evaluation JSON object.
     * @param {Object} profile - Variant profile object.
     * @param {string} designFeedback - Optional design feedback string.
     * @param {Object} page - Page descriptor object.
     * @returns {string} HTML markup for the page footer.
     */
    buildFooterBlock(evaluation, profile, designFeedback, page) {
        const note = String(designFeedback || "").trim();
        let right = `Seite ${page.pageNum} / ${page.totalPages} | ${this.escapeHtml(profile.subtitle)}`;
        if (note !== "") { right += ` | Design-Hinweis: ${this.escapeHtml(note)}`; }
        return `<footer class="doc-foot"><span>Loesungen: ${this.escapeHtml(evaluation.documentTitle)}</span><span>${right}</span></footer>`;
    }

    /**
     * Builds XSS-safe HTML for the isolated A4 browser print container.
     * @param {Object} evaluation - Evaluation JSON object.
     * @returns {string} Safely escaped HTML markup for the print container.
     */
    buildPrintHostHtml(evaluation) {
        let cards = "";
        for (let i = 0; i < evaluation.sections.length; i++) {
            const sec = evaluation.sections[i];
            cards += `<div class="print-section-card"><div class="print-section-title">${this.escapeHtml(sec.criterion)}</div><div class="list-stack">${this.buildListHtml(sec.findings, false)}</div><p>${this.escapeHtml(sec.recommendation)}</p></div>`;
        }
        return `<div class="print-doc-header"><h1 class="print-doc-title">Loesungen: ${this.escapeHtml(evaluation.documentTitle)}</h1><p class="print-doc-meta">Methode: ${this.escapeHtml(evaluation.analysisMethod)}</p></div><div class="summary-box">${this.buildListHtml(evaluation.summary, true)}</div>${cards}`;
    }
}

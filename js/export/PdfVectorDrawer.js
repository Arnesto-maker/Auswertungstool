/**
 * Draws reference Dark Petrol styling plus AI-provided flowchart and swimlane vector pages inside PDF-1.4 streams.
 */
class PdfVectorDrawer {
    /**
     * Initializes standard A4 page dimensions, horizontal margin, and the shared layout engine.
     */
    constructor() {
        this.pageWidth = 595;
        this.pageHeight = 842;
        this.marginX = 46;
        this.layout = new FlowchartLayout();
    }

    /**
     * Returns the PDF RGB color palette matching the selected layout variant index.
     * @param {number} variantIndex - Selected variant index (0 = Dark Petrol, 1 = Classic, 2 = Blue).
     * @returns {Object} PDF RGB color triplets for background, cards, accents, and text.
     */
    getPdfPalette(variantIndex) {
        if (variantIndex === 1) {
            return { isDark: false, bg: "1 1 1", card: "0.97 0.98 0.99", border: "0.75 0.80 0.86", accent: "0.88 0.35 0.28", text: "0.06 0.09 0.16", muted: "0.35 0.42 0.50", hlBg: "0.92 0.96 0.99", hlText: "0.06 0.09 0.16" };
        }
        if (variantIndex === 2) {
            return { isDark: false, bg: "1 1 1", card: "0.97 0.98 1", border: "0.72 0.80 0.92", accent: "0.11 0.31 0.85", text: "0.06 0.09 0.16", muted: "0.35 0.42 0.50", hlBg: "0.86 0.92 0.99", hlText: "0.06 0.09 0.16" };
        }
        return { isDark: true, bg: "0.043 0.133 0.176", card: "0.063 0.204 0.271", border: "0.220 0.478 0.588", accent: "0.878 0.353 0.278", text: "0.902 0.945 0.965", muted: "0.620 0.761 0.831", hlBg: "0.843 0.925 0.969", hlText: "0.043 0.133 0.176" };
    }

    /**
     * Builds page background fill, coral divider rules, and page-numbered footer operators.
     * @param {Object} pal - The active PDF color palette.
     * @param {string} safeTitle - The PDF-escaped document title.
     * @param {number} pageNum - Current 1-based page number.
     * @param {number} totalPages - Total number of pages in the document.
     * @returns {string} PDF graphics and text operators for page chrome.
     */
    buildPageChromeOps(pal, safeTitle, pageNum, totalPages) {
        const bgOp = `${pal.bg} rg 0 0 ${this.pageWidth} ${this.pageHeight} re f`;
        const topLine = `${pal.accent} RG 1.2 w 46 804 m 549 804 l S`;
        const botLine = `${pal.accent} RG 1.2 w 46 46 m 549 46 l S`;
        const footL = `${pal.muted} rg BT /F1 9 Tf 46 30 Td (Loesungen: ${safeTitle}) Tj ET`;
        const footC = `${pal.muted} rg BT /F1 9 Tf 286 30 Td (${pageNum}/${totalPages}) Tj ET`;
        return `${bgOp}\n${topLine}\n${botLine}\n${footL}\n${footC}`;
    }

    /**
     * Builds the styled PDF text operator for a single content line in reference design.
     * @param {Object} lineObj - Line descriptor containing kind and text.
     * @param {number} yPos - Baseline Y coordinate in PDF points.
     * @param {Object} pal - The active PDF color palette.
     * @param {string} encoded - The PDF-escaped line text.
     * @returns {string} The PDF drawing operator sequence.
     */
    buildStyledTextOp(lineObj, yPos, pal, encoded) {
        if (lineObj.kind === "title") { return `${pal.text} rg BT /F2 17 Tf ${this.marginX} ${yPos} Td (Loesungen: ${encoded}) Tj ET`; }
        if (lineObj.kind === "heading") { return `${pal.accent} rg BT /F2 11 Tf ${this.marginX} ${yPos} Td (${encoded}) Tj ET`; }
        if (lineObj.kind === "highlight") { return `${pal.hlBg} rg 46 ${yPos - 5} 503 18 re f\n${pal.hlText} rg BT /F2 9.5 Tf 54 ${yPos} Td (${encoded}) Tj ET`; }
        if (lineObj.kind === "meta") { return `${pal.muted} rg BT /F1 9.5 Tf ${this.marginX} ${yPos} Td (${encoded}) Tj ET`; }
        return `${pal.text} rg BT /F1 10 Tf 54 ${yPos} Td (${encoded}) Tj ET`;
    }

    /**
     * Draws a bordered reference card rectangle around content.
     * @param {number} topY - Upper Y coordinate in points.
     * @param {number} botY - Lower Y coordinate in points.
     * @param {Object} pal - The active PDF color palette.
     * @returns {string} PDF rectangle fill-and-stroke operator.
     */
    buildCardFrameOp(topY, botY, pal) {
        const height = Math.max(24, topY - botY);
        return `${pal.card} rg ${pal.border} RG 0.9 w 46 ${botY} 503 ${height} re B`;
    }

    /**
     * Counts how many diagram pages the evaluation requires.
     * @param {Object} evaluation - The normalized evaluation object.
     * @returns {number} Number of diagram pages (0 to 2).
     */
    countDiagramPages(evaluation) {
        let count = 0;
        if (evaluation.flowchart) { count += 1; }
        if (evaluation.swimlane) { count += 1; }
        return count;
    }

    /**
     * Builds the flowchart page and the swimlane page when their structures are present.
     * @param {Object} evaluation - The normalized evaluation object.
     * @param {Object} pal - The active PDF color palette.
     * @param {string} safeTitle - The PDF-escaped document title.
     * @param {number} firstPage - Page number of the first diagram page.
     * @param {number} totalPages - Total page count of the document.
     * @param {Function} escFn - Text-escaping callback from PdfExporter.
     * @returns {Array<string>} PDF content streams for all diagram pages.
     */
    buildDiagramPages(evaluation, pal, safeTitle, firstPage, totalPages, escFn) {
        const streams = [];
        let pageNum = firstPage;
        if (evaluation.flowchart) {
            streams.push(this.buildFlowchartPage(evaluation.flowchart, pal, this.buildPageChromeOps(pal, safeTitle, pageNum, totalPages), escFn));
            pageNum += 1;
        }
        if (evaluation.swimlane) {
            streams.push(this.buildSwimlanePage(evaluation.swimlane, pal, this.buildPageChromeOps(pal, safeTitle, pageNum, totalPages), escFn));
        }
        return streams;
    }

    /**
     * Builds a full A4 vector page that redraws the AI-provided flowchart 1:1.
     * @param {Object} flowchart - Normalized flowchart with nodes and edges.
     * @param {Object} pal - The active PDF color palette.
     * @param {string} chrome - Prebuilt page chrome operators.
     * @param {Function} esc - Text-escaping function.
     * @returns {string} Complete PDF content stream for the flowchart page.
     */
    buildFlowchartPage(flowchart, pal, chrome, esc) {
        const lay = this.layout.computeLayout(flowchart);
        const tf = this.buildTransform(lay.width, lay.height, 768, 66);
        const ops = [chrome, `${pal.accent} rg BT /F2 12 Tf 46 782 Td (FLUSSDIAGRAMM) Tj ET`, this.buildCardFrameOp(774, 58, pal)];
        for (let i = 0; i < lay.edges.length; i++) { ops.push(this.buildEdgeOps(lay.edges[i], tf, pal, esc)); }
        for (let i = 0; i < lay.nodes.length; i++) { ops.push(this.buildNodeOps(lay.nodes[i], tf, pal, esc)); }
        return ops.join("\n");
    }

    /**
     * Computes the scale and offsets that fit a layout into a vertical page region.
     * @param {number} width - Layout width in layout units.
     * @param {number} height - Layout height in layout units.
     * @param {number} top - Upper Y coordinate of the region in points.
     * @param {number} bottom - Lower Y coordinate of the region in points.
     * @returns {Object} Transform with scale s and origin offsets ox and oy.
     */
    buildTransform(width, height, top, bottom) {
        const s = Math.min(503 / width, (top - bottom) / height, 1);
        return { s: s, ox: 46 + (503 - width * s) / 2, oy: top };
    }

    /**
     * Maps a layout point into rounded PDF page coordinates.
     * @param {Object} tf - The active layout-to-page transform.
     * @param {Array<number>} pt - Layout point [x, y].
     * @returns {Array<number>} PDF point [x, y].
     */
    mapPoint(tf, pt) {
        return [this.round(tf.ox + pt[0] * tf.s), this.round(tf.oy - pt[1] * tf.s)];
    }

    /**
     * Rounds a coordinate to one decimal place for compact PDF operators.
     * @param {number} value - The raw coordinate value.
     * @returns {number} The rounded value.
     */
    round(value) {
        return Math.round(value * 10) / 10;
    }

    /**
     * Builds the PDF path operators for a polyline in page coordinates.
     * @param {Array<Array<number>>} points - Layout polyline points.
     * @param {Object} tf - The active layout-to-page transform.
     * @returns {string} PDF move and line operators.
     */
    buildPolylinePath(points, tf) {
        let path = "";
        for (let i = 0; i < points.length; i++) {
            const p = this.mapPoint(tf, points[i]);
            let op = "l";
            if (i === 0) { op = "m"; }
            path += `${p[0]} ${p[1]} ${op} `;
        }
        return path;
    }

    /**
     * Builds the connector line, arrowhead, and optional branch label for one edge.
     * @param {Object} edge - Routed edge with points and label anchor.
     * @param {Object} tf - The active layout-to-page transform.
     * @param {Object} pal - The active PDF color palette.
     * @param {Function} esc - Text-escaping function.
     * @returns {string} PDF operators for the edge.
     */
    buildEdgeOps(edge, tf, pal, esc) {
        const tip = this.mapPoint(tf, edge.points[edge.points.length - 1]);
        const prev = this.mapPoint(tf, edge.points[edge.points.length - 2]);
        const head = this.layout.arrowHeadPoints(tip, prev, Math.max(0.7, tf.s));
        const line = `${pal.border} RG 1.1 w ${this.buildPolylinePath(edge.points, tf)}S`;
        const arrow = `${pal.border} rg ${tip[0]} ${tip[1]} m ${this.round(head[0][0])} ${this.round(head[0][1])} l ${this.round(head[1][0])} ${this.round(head[1][1])} l h f`;
        return `${line}\n${arrow}${this.buildEdgeLabelOps(edge, tf, pal, esc)}`;
    }

    /**
     * Builds the optional branch label text operator of an edge.
     * @param {Object} edge - Routed edge with label and label anchor.
     * @param {Object} tf - The active layout-to-page transform.
     * @param {Object} pal - The active PDF color palette.
     * @param {Function} esc - Text-escaping function.
     * @returns {string} PDF text operator or an empty string.
     */
    buildEdgeLabelOps(edge, tf, pal, esc) {
        if (!edge.label) { return ""; }
        const fs = this.round(Math.max(6, 10 * tf.s));
        const p = this.mapPoint(tf, [edge.labelX, edge.labelY]);
        return `\n${pal.muted} rg BT /F2 ${fs} Tf ${p[0]} ${this.round(p[1] - fs * 0.35)} Td (${esc(edge.label)}) Tj ET`;
    }

    /**
     * Builds the shape and centered text operators for one flowchart node.
     * @param {Object} node - Placed node with center, size, type, and lines.
     * @param {Object} tf - The active layout-to-page transform.
     * @param {Object} pal - The active PDF color palette.
     * @param {Function} esc - Text-escaping function.
     * @returns {string} PDF operators for the node.
     */
    buildNodeOps(node, tf, pal, esc) {
        const c = this.mapPoint(tf, [node.x, node.y]);
        const w = this.round(node.w * tf.s);
        const h = this.round(node.h * tf.s);
        let stroke = pal.accent;
        if (node.type === "process") { stroke = pal.border; }
        const shape = `${pal.bg} rg ${stroke} RG 1.1 w ${this.buildShapePath(node.type, c, w, h)} B`;
        return `${shape}\n${this.buildTextLinesOps(node, tf, { color: pal.text, font: "/F1", size: 10 }, esc)}`;
    }

    /**
     * Selects the PDF path for a node type (diamond, capsule, or rectangle).
     * @param {string} type - Node type identifier.
     * @param {Array<number>} c - Node center in page coordinates.
     * @param {number} w - Node width in points.
     * @param {number} h - Node height in points.
     * @returns {string} PDF path operators without paint operator.
     */
    buildShapePath(type, c, w, h) {
        if (type === "decision") { return this.buildDiamondPath(c, w / 2, h / 2); }
        if (type === "start" || type === "end") { return this.buildCapsulePath(c, w, h); }
        return `${this.round(c[0] - w / 2)} ${this.round(c[1] - h / 2)} ${w} ${h} re`;
    }

    /**
     * Builds a closed diamond path around a center point.
     * @param {Array<number>} c - Center in page coordinates.
     * @param {number} rx - Horizontal half-width.
     * @param {number} ry - Vertical half-height.
     * @returns {string} PDF path operators.
     */
    buildDiamondPath(c, rx, ry) {
        return `${c[0]} ${this.round(c[1] + ry)} m ${this.round(c[0] + rx)} ${c[1]} l ${c[0]} ${this.round(c[1] - ry)} l ${this.round(c[0] - rx)} ${c[1]} l h`;
    }

    /**
     * Builds a closed capsule path with Bezier-approximated round ends.
     * @param {Array<number>} c - Center in page coordinates.
     * @param {number} w - Capsule width in points.
     * @param {number} h - Capsule height in points.
     * @returns {string} PDF path operators.
     */
    buildCapsulePath(c, w, h) {
        const n = this.round.bind(this);
        const r = h / 2;
        const k = r * 0.5523;
        const left = c[0] - w / 2 + r;
        const right = c[0] + w / 2 - r;
        const top = c[1] + r;
        const bot = c[1] - r;
        return `${n(left)} ${n(bot)} m ${n(right)} ${n(bot)} l ${n(right + k)} ${n(bot)} ${n(right + r)} ${n(c[1] - k)} ${n(right + r)} ${n(c[1])} c ${n(right + r)} ${n(c[1] + k)} ${n(right + k)} ${n(top)} ${n(right)} ${n(top)} c ${n(left)} ${n(top)} l ${n(left - k)} ${n(top)} ${n(left - r)} ${n(c[1] + k)} ${n(left - r)} ${n(c[1])} c ${n(left - r)} ${n(c[1] - k)} ${n(left - k)} ${n(bot)} ${n(left)} ${n(bot)} c h`;
    }

    /**
     * Builds centered multi-line text operators for a placed item.
     * @param {Object} item - Placed item with x, y, and lines.
     * @param {Object} tf - The active layout-to-page transform.
     * @param {Object} style - Text style with color, font, and size.
     * @param {Function} esc - Text-escaping function.
     * @returns {string} PDF text operators.
     */
    buildTextLinesOps(item, tf, style, esc) {
        const c = this.mapPoint(tf, [item.x, item.y]);
        const fs = this.round(Math.max(6, style.size * tf.s));
        const gap = 16 * tf.s;
        let ops = `${style.color} rg`;
        for (let i = 0; i < item.lines.length; i++) {
            const x = this.round(c[0] - item.lines[i].length * fs * 0.27);
            const y = this.round(c[1] - fs * 0.35 + ((item.lines.length - 1) / 2 - i) * gap);
            ops += ` BT ${style.font} ${fs} Tf ${x} ${y} Td (${esc(item.lines[i])}) Tj ET`;
        }
        return ops;
    }

    /**
     * Builds a full A4 vector page that redraws the AI-provided swimlane 1:1.
     * @param {Object} swimlane - Normalized swimlane with lanes, phases, and cells.
     * @param {Object} pal - The active PDF color palette.
     * @param {string} chrome - Prebuilt page chrome operators.
     * @param {Function} esc - Text-escaping function.
     * @returns {string} Complete PDF content stream for the swimlane page.
     */
    buildSwimlanePage(swimlane, pal, chrome, esc) {
        const geom = this.layout.computeSwimlaneGeometry(swimlane);
        const tf = this.buildTransform(geom.width, geom.height, 768, 66);
        const ops = [chrome, `${pal.accent} rg BT /F2 12 Tf 46 782 Td (SWIMLANE) Tj ET`, this.buildSwimlaneGridOps(geom, tf, pal)];
        for (let i = 0; i < geom.phases.length; i++) { ops.push(this.buildTextLinesOps(geom.phases[i], tf, { color: pal.accent, font: "/F2", size: 10 }, esc)); }
        for (let i = 0; i < geom.lanes.length; i++) { ops.push(this.buildTextLinesOps(geom.lanes[i], tf, { color: pal.text, font: "/F2", size: 10 }, esc)); }
        for (let i = 0; i < geom.cells.length; i++) { ops.push(this.buildCellOps(geom.cells[i], tf, pal, esc)); }
        return ops.join("\n");
    }

    /**
     * Builds the swimlane card frame, lane separators, and label column divider.
     * @param {Object} geom - Computed swimlane geometry.
     * @param {Object} tf - The active layout-to-page transform.
     * @param {Object} pal - The active PDF color palette.
     * @returns {string} PDF operators for the grid.
     */
    buildSwimlaneGridOps(geom, tf, pal) {
        const tl = this.mapPoint(tf, [geom.left, geom.top]);
        const br = this.mapPoint(tf, [geom.rightX, geom.bottomY]);
        const ops = [`${pal.card} rg ${pal.border} RG 0.9 w ${tl[0]} ${br[1]} ${this.round(br[0] - tl[0])} ${this.round(tl[1] - br[1])} re B`];
        for (let i = 0; i <= geom.lanes.length; i++) {
            const y = this.mapPoint(tf, [0, geom.top + geom.headerH + geom.rowH * i])[1];
            ops.push(`${pal.border} RG 0.6 w ${tl[0]} ${y} m ${br[0]} ${y} l S`);
        }
        const vx = this.mapPoint(tf, [geom.left + geom.labelCol, 0])[0];
        ops.push(`${pal.border} RG 0.6 w ${vx} ${tl[1]} m ${vx} ${br[1]} l S`);
        return ops.join("\n");
    }

    /**
     * Builds the highlighted box and centered text for one swimlane activity cell.
     * @param {Object} cell - Placed cell with center, size, and lines.
     * @param {Object} tf - The active layout-to-page transform.
     * @param {Object} pal - The active PDF color palette.
     * @param {Function} esc - Text-escaping function.
     * @returns {string} PDF operators for the cell.
     */
    buildCellOps(cell, tf, pal, esc) {
        const c = this.mapPoint(tf, [cell.x, cell.y]);
        const w = this.round(cell.w * tf.s);
        const h = this.round(cell.h * tf.s);
        const rect = `${pal.hlBg} rg ${pal.accent} RG 0.9 w ${this.round(c[0] - w / 2)} ${this.round(c[1] - h / 2)} ${w} ${h} re B`;
        return `${rect}\n${this.buildTextLinesOps(cell, tf, { color: pal.hlText, font: "/F1", size: 9 }, esc)}`;
    }
}

/**
 * Draws AI-provided flowchart and swimlane structures as PNG images on the shared workspace canvas.
 */
class FlowchartCanvasRenderer {
    /**
     * Initializes the target canvas identifier and the shared layout engine.
     */
    constructor() {
        this.canvasId = "pdfWorkCanvas";
        this.layout = new FlowchartLayout();
    }

    /**
     * Renders the flowchart structure to a PNG data URL for embedding inside layout variants.
     * @param {Object|null} flowchart - Normalized flowchart with nodes and edges.
     * @param {boolean} isDark - True for Dark Petrol styling, false for light styling.
     * @returns {string} PNG data URL or an empty string when no structure or canvas exists.
     */
    renderDiagramDataUrl(flowchart, isDark) {
        if (!flowchart) { return ""; }
        const lay = this.layout.computeLayout(flowchart);
        const target = this.prepareCanvas(lay.width, lay.height);
        if (!target) { return ""; }
        const pal = this.getPalette(isDark);
        this.drawBackground(target.ctx, pal, lay.width, lay.height);
        for (let i = 0; i < lay.edges.length; i++) { this.drawEdge(target.ctx, lay.edges[i], pal); }
        for (let i = 0; i < lay.nodes.length; i++) { this.drawNode(target.ctx, lay.nodes[i], pal); }
        return target.canvas.toDataURL("image/png");
    }

    /**
     * Renders the swimlane structure to a PNG data URL for embedding inside layout variants.
     * @param {Object|null} swimlane - Normalized swimlane with lanes, phases, and cells.
     * @param {boolean} isDark - True for Dark Petrol styling, false for light styling.
     * @returns {string} PNG data URL or an empty string when no structure or canvas exists.
     */
    renderSwimlaneDataUrl(swimlane, isDark) {
        if (!swimlane) { return ""; }
        const geom = this.layout.computeSwimlaneGeometry(swimlane);
        const target = this.prepareCanvas(geom.width, geom.height);
        if (!target) { return ""; }
        const pal = this.getPalette(isDark);
        this.drawBackground(target.ctx, pal, geom.width, geom.height);
        this.drawSwimlaneGrid(target.ctx, geom, pal);
        this.drawSwimlaneLabels(target.ctx, geom.phases, pal.accent, "700 13px Consolas, monospace");
        this.drawSwimlaneLabels(target.ctx, geom.lanes, pal.text, "700 13px Consolas, monospace");
        this.drawSwimlaneCells(target.ctx, geom.cells, pal);
        return target.canvas.toDataURL("image/png");
    }

    /**
     * Resizes the shared canvas and returns it together with its 2D context.
     * @param {number} width - Target canvas width in pixels.
     * @param {number} height - Target canvas height in pixels.
     * @returns {Object|null} Object with canvas and ctx, or null without browser canvas support.
     */
    prepareCanvas(width, height) {
        if (typeof document === "undefined") { return null; }
        const canvas = document.getElementById(this.canvasId);
        if (!canvas || typeof canvas.getContext !== "function") { return null; }
        canvas.width = Math.ceil(width);
        canvas.height = Math.ceil(height);
        const ctx = canvas.getContext("2d");
        if (!ctx) { return null; }
        return { canvas: canvas, ctx: ctx };
    }

    /**
     * Returns the color palette matching the selected light or dark layout theme.
     * @param {boolean} isDark - Whether Dark Petrol styling is active.
     * @returns {Object} Color tokens for background, shapes, accents, labels, and cells.
     */
    getPalette(isDark) {
        if (isDark) {
            return { bg: "#0D2531", boxFill: "#103445", stroke: "#5EA3BF", accent: "#E05A47", text: "#E6F1F6", label: "#93C5FD", cellFill: "#D7ECF7", cellText: "#0B222D" };
        }
        return { bg: "#F8FAFC", boxFill: "#FFFFFF", stroke: "#1E3A5F", accent: "#E05A47", text: "#0F172A", label: "#1D4ED8", cellFill: "#EFF6FF", cellText: "#0F172A" };
    }

    /**
     * Draws the framed diagram backdrop and resets default text alignment.
     * @param {CanvasRenderingContext2D} ctx - The 2D canvas rendering context.
     * @param {Object} pal - The active color palette.
     * @param {number} width - Drawing width in pixels.
     * @param {number} height - Drawing height in pixels.
     * @returns {void}
     */
    drawBackground(ctx, pal, width, height) {
        ctx.fillStyle = pal.bg;
        ctx.fillRect(0, 0, width, height);
        ctx.strokeStyle = pal.stroke;
        ctx.lineWidth = 2;
        ctx.strokeRect(4, 4, width - 8, height - 8);
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
    }

    /**
     * Draws one flowchart node with the shape matching its type and centered text lines.
     * @param {CanvasRenderingContext2D} ctx - The 2D canvas rendering context.
     * @param {Object} node - Placed node with center, size, type, and lines.
     * @param {Object} pal - The active color palette.
     * @returns {void}
     */
    drawNode(ctx, node, pal) {
        let stroke = pal.accent;
        if (node.type === "process") { stroke = pal.stroke; }
        if (node.type === "decision") { this.traceDiamond(ctx, node); } else if (node.type === "process") { this.traceRect(ctx, node); } else { this.traceCapsule(ctx, node); }
        this.fillAndStrokeShape(ctx, pal.boxFill, stroke);
        ctx.font = "600 13px Consolas, monospace";
        ctx.fillStyle = pal.text;
        this.drawTextLines(ctx, node.lines, node.x, node.y, 16);
    }

    /**
     * Traces a rounded terminal capsule path for start and end nodes.
     * @param {CanvasRenderingContext2D} ctx - The 2D canvas rendering context.
     * @param {Object} node - Placed node with center and size.
     * @returns {void}
     */
    traceCapsule(ctx, node) {
        const r = node.h / 2;
        const left = node.x - node.w / 2;
        const top = node.y - r;
        ctx.beginPath();
        ctx.moveTo(left + r, top);
        ctx.lineTo(left + node.w - r, top);
        ctx.arc(left + node.w - r, node.y, r, -Math.PI / 2, Math.PI / 2);
        ctx.lineTo(left + r, top + node.h);
        ctx.arc(left + r, node.y, r, Math.PI / 2, (Math.PI * 3) / 2);
        ctx.closePath();
    }

    /**
     * Traces a decision diamond path around the node center.
     * @param {CanvasRenderingContext2D} ctx - The 2D canvas rendering context.
     * @param {Object} node - Placed node with center and size.
     * @returns {void}
     */
    traceDiamond(ctx, node) {
        ctx.beginPath();
        ctx.moveTo(node.x, node.y - node.h / 2);
        ctx.lineTo(node.x + node.w / 2, node.y);
        ctx.lineTo(node.x, node.y + node.h / 2);
        ctx.lineTo(node.x - node.w / 2, node.y);
        ctx.closePath();
    }

    /**
     * Traces a rectangular process-step path around the node center.
     * @param {CanvasRenderingContext2D} ctx - The 2D canvas rendering context.
     * @param {Object} node - Placed node with center and size.
     * @returns {void}
     */
    traceRect(ctx, node) {
        ctx.beginPath();
        ctx.rect(node.x - node.w / 2, node.y - node.h / 2, node.w, node.h);
    }

    /**
     * Deterministically fills and strokes the currently open canvas path.
     * @param {CanvasRenderingContext2D} ctx - The 2D canvas rendering context.
     * @param {string} fill - Fill color hex string.
     * @param {string} stroke - Stroke color hex string.
     * @returns {void}
     */
    fillAndStrokeShape(ctx, fill, stroke) {
        ctx.fillStyle = fill;
        ctx.fill();
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 2;
        ctx.stroke();
    }

    /**
     * Draws vertically centered text lines around a given anchor point.
     * @param {CanvasRenderingContext2D} ctx - The 2D canvas rendering context.
     * @param {Array<string>} lines - Text lines to draw.
     * @param {number} x - Horizontal center coordinate.
     * @param {number} y - Vertical center coordinate.
     * @param {number} gap - Line spacing in pixels.
     * @returns {void}
     */
    drawTextLines(ctx, lines, x, y, gap) {
        for (let i = 0; i < lines.length; i++) {
            ctx.fillText(lines[i], x, y + (i - (lines.length - 1) / 2) * gap);
        }
    }

    /**
     * Draws one routed connector with arrowhead and optional branch label.
     * @param {CanvasRenderingContext2D} ctx - The 2D canvas rendering context.
     * @param {Object} edge - Routed edge with points and label anchor.
     * @param {Object} pal - The active color palette.
     * @returns {void}
     */
    drawEdge(ctx, edge, pal) {
        const pts = edge.points;
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i++) { ctx.lineTo(pts[i][0], pts[i][1]); }
        ctx.strokeStyle = pal.stroke;
        ctx.lineWidth = 2;
        ctx.stroke();
        this.drawArrowHead(ctx, pts[pts.length - 1], pts[pts.length - 2], pal.stroke);
        this.drawEdgeLabel(ctx, edge, pal);
    }

    /**
     * Draws a filled triangular arrowhead pointing in the direction of the last segment.
     * @param {CanvasRenderingContext2D} ctx - The 2D canvas rendering context.
     * @param {Array<number>} tip - Arrow tip coordinates.
     * @param {Array<number>} prev - Previous polyline point.
     * @param {string} color - Fill color hex string.
     * @returns {void}
     */
    drawArrowHead(ctx, tip, prev, color) {
        const head = this.layout.arrowHeadPoints(tip, prev, 1);
        ctx.beginPath();
        ctx.moveTo(tip[0], tip[1]);
        ctx.lineTo(head[0][0], head[0][1]);
        ctx.lineTo(head[1][0], head[1][1]);
        ctx.closePath();
        ctx.fillStyle = color;
        ctx.fill();
    }

    /**
     * Draws the optional branch label of an edge next to its anchor point.
     * @param {CanvasRenderingContext2D} ctx - The 2D canvas rendering context.
     * @param {Object} edge - Routed edge with label and label anchor.
     * @param {Object} pal - The active color palette.
     * @returns {void}
     */
    drawEdgeLabel(ctx, edge, pal) {
        if (!edge.label) { return; }
        ctx.font = "600 13px Consolas, monospace";
        ctx.fillStyle = pal.label;
        ctx.textAlign = "left";
        ctx.fillText(edge.label, edge.labelX, edge.labelY);
        ctx.textAlign = "center";
    }

    /**
     * Draws the swimlane frame, lane separators, and the label column divider.
     * @param {CanvasRenderingContext2D} ctx - The 2D canvas rendering context.
     * @param {Object} geom - Computed swimlane geometry.
     * @param {Object} pal - The active color palette.
     * @returns {void}
     */
    drawSwimlaneGrid(ctx, geom, pal) {
        ctx.strokeStyle = pal.stroke;
        ctx.lineWidth = 1;
        ctx.strokeRect(geom.left, geom.top, geom.rightX - geom.left, geom.bottomY - geom.top);
        for (let i = 0; i <= geom.lanes.length; i++) {
            const y = geom.top + geom.headerH + geom.rowH * i;
            this.strokeLine(ctx, [geom.left, y], [geom.rightX, y]);
        }
        this.strokeLine(ctx, [geom.left + geom.labelCol, geom.top], [geom.left + geom.labelCol, geom.bottomY]);
    }

    /**
     * Strokes a single straight line between two points.
     * @param {CanvasRenderingContext2D} ctx - The 2D canvas rendering context.
     * @param {Array<number>} a - Start point.
     * @param {Array<number>} b - End point.
     * @returns {void}
     */
    strokeLine(ctx, a, b) {
        ctx.beginPath();
        ctx.moveTo(a[0], a[1]);
        ctx.lineTo(b[0], b[1]);
        ctx.stroke();
    }

    /**
     * Draws placed swimlane header or lane labels in the given color and font.
     * @param {CanvasRenderingContext2D} ctx - The 2D canvas rendering context.
     * @param {Array<Object>} items - Placed labels with x, y, and lines.
     * @param {string} color - Text color hex string.
     * @param {string} font - CSS font shorthand.
     * @returns {void}
     */
    drawSwimlaneLabels(ctx, items, color, font) {
        ctx.font = font;
        ctx.fillStyle = color;
        for (let i = 0; i < items.length; i++) {
            this.drawTextLines(ctx, items[i].lines, items[i].x, items[i].y, 15);
        }
    }

    /**
     * Draws every swimlane activity cell as a highlighted box with centered text.
     * @param {CanvasRenderingContext2D} ctx - The 2D canvas rendering context.
     * @param {Array<Object>} cells - Placed cells with center, size, and lines.
     * @param {Object} pal - The active color palette.
     * @returns {void}
     */
    drawSwimlaneCells(ctx, cells, pal) {
        for (let i = 0; i < cells.length; i++) {
            const c = cells[i];
            ctx.beginPath();
            ctx.rect(c.x - c.w / 2, c.y - c.h / 2, c.w, c.h);
            this.fillAndStrokeShape(ctx, pal.cellFill, pal.accent);
            ctx.font = "600 12px Consolas, monospace";
            ctx.fillStyle = pal.cellText;
            this.drawTextLines(ctx, c.lines, c.x, c.y, 14);
        }
    }

    /**
     * Computes scaled pixel height for rendering a flowchart at a given target width.
     * @param {Object|null} flowchart - Normalized flowchart structure.
     * @param {number} targetWidth - Desired display width in pixels.
     * @returns {number} Required height in pixels or 0 without a flowchart.
     */
    measureFlowchartHeight(flowchart, targetWidth) {
        if (!flowchart) { return 0; }
        const lay = this.layout.computeLayout(flowchart);
        return Math.ceil((lay.height * targetWidth) / lay.width);
    }

    /**
     * Computes scaled pixel height for rendering a swimlane at a given target width.
     * @param {Object|null} swimlane - Normalized swimlane structure.
     * @param {number} targetWidth - Desired display width in pixels.
     * @returns {number} Required height in pixels or 0 without a swimlane.
     */
    measureSwimlaneHeight(swimlane, targetWidth) {
        if (!swimlane) { return 0; }
        const geom = this.layout.computeSwimlaneGeometry(swimlane);
        return Math.ceil((geom.height * targetWidth) / geom.width);
    }

    /**
     * Draws the flowchart directly onto an arbitrary 2D context inside the target box.
     * @param {CanvasRenderingContext2D} ctx - Target 2D rendering context.
     * @param {Object} flowchart - Normalized flowchart structure.
     * @param {boolean} isDark - True for Dark Petrol styling, false for light styling.
     * @param {Object} box - Destination rectangle containing x, y, and w.
     * @returns {void}
     */
    drawFlowchartIntoBox(ctx, flowchart, isDark, box) {
        const lay = this.layout.computeLayout(flowchart);
        const pal = this.getPalette(isDark);
        const scale = box.w / lay.width;
        ctx.save();
        ctx.translate(box.x, box.y);
        ctx.scale(scale, scale);
        this.drawBackground(ctx, pal, lay.width, lay.height);
        for (let i = 0; i < lay.edges.length; i++) { this.drawEdge(ctx, lay.edges[i], pal); }
        for (let i = 0; i < lay.nodes.length; i++) { this.drawNode(ctx, lay.nodes[i], pal); }
        ctx.restore();
    }

    /**
     * Draws the swimlane directly onto an arbitrary 2D context inside the target box.
     * @param {CanvasRenderingContext2D} ctx - Target 2D rendering context.
     * @param {Object} swimlane - Normalized swimlane structure.
     * @param {boolean} isDark - True for Dark Petrol styling, false for light styling.
     * @param {Object} box - Destination rectangle containing x, y, and w.
     * @returns {void}
     */
    drawSwimlaneIntoBox(ctx, swimlane, isDark, box) {
        const geom = this.layout.computeSwimlaneGeometry(swimlane);
        const pal = this.getPalette(isDark);
        const scale = box.w / geom.width;
        ctx.save();
        ctx.translate(box.x, box.y);
        ctx.scale(scale, scale);
        this.drawBackground(ctx, pal, geom.width, geom.height);
        this.drawSwimlaneGrid(ctx, geom, pal);
        this.drawSwimlaneLabels(ctx, geom.phases, pal.accent, "700 13px Consolas, monospace");
        this.drawSwimlaneLabels(ctx, geom.lanes, pal.text, "700 13px Consolas, monospace");
        this.drawSwimlaneCells(ctx, geom.cells, pal);
        ctx.restore();
    }
}

/**
 * Paints a single pre-measured 1:1 thematic page (cover or continuation header, summary, cards, diagrams, footer) onto Canvas 2D.
 */
class CanvasLayoutPainter {
    /**
     * Initializes high-resolution A4-proportioned canvas width, margins, and content column width.
     */
    constructor() {
        this.width = 1200;
        this.padX = 56;
        this.padY = 52;
        this.contentW = 1088;
        this.minPageHeight = 1480;
    }

    /**
     * Paints a complete thematic page sheet matching the HTML preview container 1:1.
     * @param {CanvasRenderingContext2D} ctx - 2D canvas context.
     * @param {Object} plan - Pre-measured page render plan from ImageExporter.
     * @param {Object} profile - Variant color and font profile.
     * @param {FlowchartCanvasRenderer} renderer - Shared diagram canvas renderer.
     * @returns {void}
     */
    paintPage(ctx, plan, profile, renderer) {
        const pageH = Math.ceil(plan.canvasHeight);
        ctx.fillStyle = profile.bg;
        ctx.fillRect(0, 0, plan.width, pageH);
        ctx.textAlign = "left";
        ctx.textBaseline = "top";
        let y = this.paintHeader(ctx, plan.header, profile, plan.metrics, this.padY);
        if (plan.summary) { y = this.paintSummary(ctx, plan.summary, profile, plan.metrics, y + 24) + 28; } else { y += 26; }
        for (let i = 0; i < plan.cards.length; i++) {
            y = this.paintSectionCard(ctx, plan.cards[i], profile, plan.metrics, renderer, y) + 24;
        }
        this.paintFooter(ctx, plan.footer, profile, plan.metrics, pageH - this.padY - plan.footer.height);
    }

    /**
     * Draws a vertical stack of wrapped text lines and returns the updated Y coordinate.
     * @param {CanvasRenderingContext2D} ctx - 2D canvas context.
     * @param {Array<string>} lines - Text lines to draw.
     * @param {number} x - Left X coordinate.
     * @param {number} startY - Initial Y coordinate.
     * @param {number} step - Vertical advance per line in pixels.
     * @returns {number} Next Y coordinate after the last line.
     */
    drawLineStack(ctx, lines, x, startY, step) {
        let y = startY;
        for (let i = 0; i < lines.length; i++) {
            ctx.fillText(lines[i], x, y);
            y += step;
        }
        return y;
    }

    /**
     * Paints either the full page-1 cover header or a compact continuation page header.
     * @param {CanvasRenderingContext2D} ctx - 2D canvas context.
     * @param {Object} header - Planned header block.
     * @param {Object} p - Variant color and font profile.
     * @param {Object} m - Typography metrics.
     * @param {number} startY - Starting Y offset in pixels.
     * @returns {number} Bottom Y coordinate of the header.
     */
    paintHeader(ctx, header, p, m, startY) {
        ctx.font = `700 ${m.meta - 1}px ${p.font}`;
        ctx.fillStyle = p.accent;
        ctx.fillText(header.kicker, this.padX, startY);
        let y = startY + 28;
        if (header.titleLines.length > 0) {
            ctx.font = `700 ${m.title}px ${p.font}`; ctx.fillStyle = p.text;
            y = this.drawLineStack(ctx, header.titleLines, this.padX, y, m.title + 8);
        }
        ctx.font = `400 ${m.meta}px ${p.font}`; ctx.fillStyle = p.muted;
        y = this.drawLineStack(ctx, header.subLines, this.padX, y, m.meta + 8);
        ctx.fillStyle = p.accent; ctx.fillRect(this.padX, y + 10, this.contentW, 3);
        return startY + header.height;
    }

    /**
     * Paints the rounded highlighted summary box with accent-bordered vertical rows.
     * @param {CanvasRenderingContext2D} ctx - 2D canvas context.
     * @param {Object} summary - Planned summary block.
     * @param {Object} p - Variant color and font profile.
     * @param {Object} m - Typography metrics.
     * @param {number} startY - Starting Y offset in pixels.
     * @returns {number} Bottom Y coordinate of the summary box.
     */
    paintSummary(ctx, summary, p, m, startY) {
        this.drawRoundedRect(ctx, this.padX, startY, this.contentW, summary.height, 12, p.hlBg, "");
        let y = startY + 20;
        for (let i = 0; i < summary.items.length; i++) {
            y = this.paintSummaryItem(ctx, summary.items[i], p, m, y);
        }
        return startY + summary.height;
    }

    /**
     * Paints a single heading or accent-bordered bullet item inside the summary box.
     * @param {CanvasRenderingContext2D} ctx - 2D canvas context.
     * @param {Object} item - Summary item descriptor.
     * @param {Object} p - Variant profile.
     * @param {Object} m - Typography metrics.
     * @param {number} y - Current Y cursor.
     * @returns {number} Updated Y cursor.
     */
    paintSummaryItem(ctx, item, p, m, y) {
        const blockH = item.lines.length * m.lineH;
        let x = this.padX + 24;
        ctx.font = `700 ${m.body}px ${p.font}`;
        if (!item.isHead) {
            ctx.fillStyle = p.accent;
            ctx.fillRect(x, y + 3, 4, blockH - 6);
            x += 18;
            ctx.font = `600 ${m.body}px ${p.font}`;
        }
        ctx.fillStyle = p.hlText;
        this.drawLineStack(ctx, item.lines, x, y, m.lineH);
        return y + blockH + 10;
    }

    /**
     * Paints a complete topic section block with kicker, rounded card, diagram, list, and note.
     * @param {CanvasRenderingContext2D} ctx - 2D canvas context.
     * @param {Object} card - Planned section card descriptor.
     * @param {Object} p - Variant profile.
     * @param {Object} m - Typography metrics.
     * @param {FlowchartCanvasRenderer} renderer - Shared diagram canvas renderer.
     * @param {number} startY - Starting Y offset in pixels.
     * @returns {number} Bottom Y coordinate of the section block.
     */
    paintSectionCard(ctx, card, p, m, renderer, startY) {
        ctx.font = `700 ${m.kicker}px ${p.font}`;
        ctx.fillStyle = p.accent;
        ctx.fillText(card.kicker, this.padX, startY);
        const cardY = startY + 34;
        this.drawRoundedRect(ctx, this.padX, cardY, this.contentW, card.cardHeight, 12, p.cardBg, p.border);
        let y = this.paintCardDiagram(ctx, card.diagram, p, renderer, cardY + 22);
        for (let i = 0; i < card.rows.length; i++) { y = this.paintCardRow(ctx, card.rows[i], p, m, y); }
        this.paintCardNote(ctx, card.noteLines, p, m, y);
        return startY + card.totalHeight;
    }

    /**
     * Paints an embedded flowchart or swimlane centered inside a section card when present.
     * @param {CanvasRenderingContext2D} ctx - 2D canvas context.
     * @param {Object|null} diagram - Diagram placement descriptor or null.
     * @param {Object} p - Variant profile.
     * @param {FlowchartCanvasRenderer} renderer - Shared diagram canvas renderer.
     * @param {number} y - Current Y cursor inside the card.
     * @returns {number} Updated Y cursor.
     */
    paintCardDiagram(ctx, diagram, p, renderer, y) {
        if (!diagram) { return y; }
        const box = { x: this.padX + Math.round((this.contentW - diagram.w) / 2), y: y, w: diagram.w };
        if (diagram.kind === "flow") { renderer.drawFlowchartIntoBox(ctx, diagram.data, p.isDark, box); }
        else { renderer.drawSwimlaneIntoBox(ctx, diagram.data, p.isDark, box); }
        ctx.textAlign = "left";
        ctx.textBaseline = "top";
        return y + diagram.h + 22;
    }

    /**
     * Paints a single findings subheading or left-bordered bullet row inside a section card.
     * @param {CanvasRenderingContext2D} ctx - 2D canvas context.
     * @param {Object} row - Planned row descriptor.
     * @param {Object} p - Variant profile.
     * @param {Object} m - Typography metrics.
     * @param {number} y - Current Y cursor.
     * @returns {number} Updated Y cursor.
     */
    paintCardRow(ctx, row, p, m, y) {
        const pos = this.styleCardRow(ctx, row, p, m, y);
        this.drawLineStack(ctx, row.lines, pos.x, pos.top, m.lineH);
        return y + row.height;
    }

    /**
     * Applies font, color, and optional left border accent for a section list row.
     * @param {CanvasRenderingContext2D} ctx - 2D canvas context.
     * @param {Object} row - Planned row descriptor.
     * @param {Object} p - Variant profile.
     * @param {Object} m - Typography metrics.
     * @param {number} y - Current Y cursor.
     * @returns {Object} Resolved drawing origin with x and top coordinates.
     */
    styleCardRow(ctx, row, p, m, y) {
        if (row.isHead) {
            ctx.font = `700 ${m.body}px ${p.font}`;
            ctx.fillStyle = p.accent;
            return { x: this.padX + 24, top: y + 6 };
        }
        ctx.fillStyle = p.border;
        ctx.fillRect(this.padX + 24, y + 3, 4, row.lines.length * m.lineH - 6);
        ctx.font = `400 ${m.body}px ${p.font}`;
        ctx.fillStyle = p.text;
        return { x: this.padX + 42, top: y };
    }

    /**
     * Paints the muted recommendation footer separated by a subtle rule inside a card.
     * @param {CanvasRenderingContext2D} ctx - 2D canvas context.
     * @param {Array<string>} noteLines - Wrapped recommendation lines.
     * @param {Object} p - Variant profile.
     * @param {Object} m - Typography metrics.
     * @param {number} y - Current Y cursor.
     * @returns {void}
     */
    paintCardNote(ctx, noteLines, p, m, y) {
        if (noteLines.length === 0) { return; }
        ctx.fillStyle = p.border;
        ctx.fillRect(this.padX + 24, y + 6, this.contentW - 48, 1);
        ctx.font = `400 ${m.meta}px ${p.font}`;
        ctx.fillStyle = p.muted;
        this.drawLineStack(ctx, noteLines, this.padX + 24, y + 18, m.meta + 8);
    }

    /**
     * Paints the numbered page footer with accent top divider and left/right captions.
     * @param {CanvasRenderingContext2D} ctx - 2D canvas context.
     * @param {Object} footer - Planned footer strings.
     * @param {Object} p - Variant profile.
     * @param {Object} m - Typography metrics.
     * @param {number} y - Starting Y offset.
     * @returns {void}
     */
    paintFooter(ctx, footer, p, m, y) {
        ctx.fillStyle = p.accent;
        ctx.fillRect(this.padX, y, this.contentW, 3);
        ctx.font = `400 ${m.meta - 1}px ${p.font}`;
        ctx.fillStyle = p.muted;
        ctx.textAlign = "left";
        ctx.fillText(footer.left, this.padX, y + 14);
        ctx.textAlign = "right";
        ctx.fillText(footer.right, this.padX + this.contentW, y + 14);
        ctx.textAlign = "left";
    }

    /**
     * Draws a filled and optionally stroked rounded rectangle on Canvas 2D.
     * @param {CanvasRenderingContext2D} ctx - 2D canvas context.
     * @param {number} x - Left X coordinate.
     * @param {number} y - Top Y coordinate.
     * @param {number} w - Rectangle width.
     * @param {number} h - Rectangle height.
     * @param {number} r - Corner radius in pixels.
     * @param {string} fill - Fill color CSS string.
     * @param {string} stroke - Optional border color CSS string.
     * @returns {void}
     */
    drawRoundedRect(ctx, x, y, w, h, r, fill, stroke) {
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.arcTo(x + w, y, x + w, y + h, r);
        ctx.arcTo(x + w, y + h, x, y + h, r);
        ctx.arcTo(x, y + h, x, y, r);
        ctx.arcTo(x, y, x + w, y, r);
        ctx.closePath();
        ctx.fillStyle = fill;
        ctx.fill();
        if (stroke !== "") { ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.stroke(); }
    }

    /**
     * Wraps a single paragraph cleanly to fit within a pixel width using measureText.
     * @param {CanvasRenderingContext2D} ctx - 2D canvas context.
     * @param {string} text - Input paragraph string.
     * @param {number} maxW - Maximum allowed width in pixels.
     * @param {string} font - CSS font declaration used for measurement.
     * @returns {Array<string>} Array of pixel-fitted text lines.
     */
    wrapCanvasText(ctx, text, maxW, font) {
        ctx.font = font;
        const words = String(text || "").replace(/\s+/g, " ").trim().split(" ");
        const lines = [];
        let cur = "";
        for (let i = 0; i < words.length; i++) { cur = this.appendCanvasWord(ctx, lines, cur, words[i], maxW); }
        if (cur !== "") { lines.push(cur); }
        return lines;
    }

    /**
     * Appends one word to the current canvas line or flushes to a new wrapped line.
     * @param {CanvasRenderingContext2D} ctx - 2D canvas context.
     * @param {Array<string>} lines - Completed output lines.
     * @param {string} cur - Active line buffer.
     * @param {string} word - Next word token.
     * @param {number} maxW - Maximum line width in pixels.
     * @returns {string} Updated active line buffer.
     */
    appendCanvasWord(ctx, lines, cur, word, maxW) {
        if (word === "") { return cur; }
        let test = word;
        if (cur !== "") { test = `${cur} ${word}`; }
        if (ctx.measureText(test).width <= maxW) { return test; }
        if (cur !== "") { lines.push(cur); }
        if (ctx.measureText(word).width <= maxW) { return word; }
        return this.splitOversizedWord(ctx, lines, word, maxW);
    }

    /**
     * Hard-splits a single oversized token that exceeds the full card line width.
     * @param {CanvasRenderingContext2D} ctx - 2D canvas context.
     * @param {Array<string>} lines - Completed output lines.
     * @param {string} word - Oversized token string.
     * @param {number} maxW - Maximum line width in pixels.
     * @returns {string} Trailing fragment that fits on the next line.
     */
    splitOversizedWord(ctx, lines, word, maxW) {
        let chunk = "";
        for (let i = 0; i < word.length; i++) {
            const next = chunk + word.charAt(i);
            if (ctx.measureText(next).width > maxW && chunk !== "") { lines.push(chunk); chunk = word.charAt(i); }
            else { chunk = next; }
        }
        return chunk;
    }
}

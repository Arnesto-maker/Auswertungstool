/**
 * Computes deterministic layered layouts for AI-provided flowchart and swimlane structures.
 */
class FlowchartLayout {
    /**
     * Initializes drawing width, row spacing, node sizes, and average glyph width.
     */
    constructor() {
        this.width = 620;
        this.rowGap = 100;
        this.topPad = 48;
        this.nodeHeight = 42;
        this.decisionHeight = 64;
        this.charWidth = 7.4;
    }

    /**
     * Computes node positions and routed connector polylines for a normalized flowchart.
     * @param {Object} flowchart - Normalized flowchart containing nodes and edges arrays.
     * @returns {Object} Layout with width, height, placed nodes, and routed edges.
     */
    computeLayout(flowchart) {
        const back = this.markBackEdges(flowchart);
        const levels = this.computeLevels(flowchart.nodes, flowchart.edges, back);
        const rows = this.groupRows(flowchart.nodes, levels);
        const placed = this.placeNodes(flowchart.nodes, rows);
        const height = this.topPad + (rows.length - 1) * this.rowGap + this.decisionHeight / 2 + 34;
        return { width: this.width, height: height, nodes: this.collectPlaced(flowchart.nodes, placed), edges: this.routeEdges(flowchart.edges, placed, back) };
    }

    /**
     * Flags every edge that closes a cycle using a deterministic depth-first traversal.
     * @param {Object} flowchart - Normalized flowchart containing nodes and edges arrays.
     * @returns {Object} Map of edge indices that are back edges.
     */
    markBackEdges(flowchart) {
        const state = { visited: {}, stack: {}, back: {} };
        const roots = this.collectRootIds(flowchart.nodes);
        for (let i = 0; i < roots.length; i++) {
            this.visitDepthFirst(roots[i], flowchart.edges, state);
        }
        return state.back;
    }

    /**
     * Recursively visits a node and records edges pointing to nodes on the active path.
     * @param {string} nodeId - Identifier of the node being visited.
     * @param {Array<Object>} edges - All flowchart edges.
     * @param {Object} state - Traversal state with visited, stack, and back maps.
     * @returns {void}
     */
    visitDepthFirst(nodeId, edges, state) {
        if (state.visited[nodeId]) { return; }
        state.visited[nodeId] = true;
        state.stack[nodeId] = true;
        for (let i = 0; i < edges.length; i++) {
            if (edges[i].from !== nodeId) { continue; }
            if (state.stack[edges[i].to]) { state.back[i] = true; } else { this.visitDepthFirst(edges[i].to, edges, state); }
        }
        state.stack[nodeId] = false;
    }

    /**
     * Orders traversal roots so that start nodes come first, followed by all other nodes.
     * @param {Array<Object>} nodes - All flowchart nodes.
     * @returns {Array<string>} Ordered list of node identifiers.
     */
    collectRootIds(nodes) {
        const roots = [];
        for (let i = 0; i < nodes.length; i++) {
            if (nodes[i].type === "start") { roots.push(nodes[i].id); }
        }
        for (let i = 0; i < nodes.length; i++) {
            if (roots.indexOf(nodes[i].id) === -1) { roots.push(nodes[i].id); }
        }
        return roots;
    }

    /**
     * Assigns each node to its longest-path layer while ignoring back edges.
     * @param {Array<Object>} nodes - All flowchart nodes.
     * @param {Array<Object>} edges - All flowchart edges.
     * @param {Object} back - Map of back-edge indices to skip.
     * @returns {Object} Map of node identifiers to layer numbers.
     */
    computeLevels(nodes, edges, back) {
        const levels = {};
        for (let i = 0; i < nodes.length; i++) { levels[nodes[i].id] = 0; }
        for (let pass = 0; pass < nodes.length; pass++) {
            for (let i = 0; i < edges.length; i++) {
                if (!back[i]) { levels[edges[i].to] = Math.max(levels[edges[i].to], levels[edges[i].from] + 1); }
            }
        }
        return levels;
    }

    /**
     * Groups node indices into rows according to their computed layer.
     * @param {Array<Object>} nodes - All flowchart nodes.
     * @param {Object} levels - Map of node identifiers to layer numbers.
     * @returns {Array<Array<number>>} Rows containing node indices.
     */
    groupRows(nodes, levels) {
        const rows = [];
        for (let i = 0; i < nodes.length; i++) {
            const lvl = levels[nodes[i].id];
            while (rows.length <= lvl) { rows.push([]); }
            rows[lvl].push(i);
        }
        return rows;
    }

    /**
     * Places every node of every row and returns a lookup map by identifier.
     * @param {Array<Object>} nodes - All flowchart nodes.
     * @param {Array<Array<number>>} rows - Rows containing node indices.
     * @returns {Object} Map of node identifiers to placed node geometry.
     */
    placeNodes(nodes, rows) {
        const placed = {};
        for (let r = 0; r < rows.length; r++) {
            for (let c = 0; c < rows[r].length; c++) {
                const node = nodes[rows[r][c]];
                placed[node.id] = this.buildPlacedNode(node, r, c, rows[r].length);
            }
        }
        return placed;
    }

    /**
     * Builds the geometry and wrapped label lines for one node inside its row slot.
     * @param {Object} node - The normalized flowchart node.
     * @param {number} rowIdx - Zero-based row index.
     * @param {number} colIdx - Zero-based column index within the row.
     * @param {number} rowSize - Number of nodes in the row.
     * @returns {Object} Placed node with center, size, type, and text lines.
     */
    buildPlacedNode(node, rowIdx, colIdx, rowSize) {
        const slot = (this.width - 40) / rowSize;
        const w = Math.min(236, slot - 18);
        let h = this.nodeHeight;
        let textWidth = w - 16;
        if (node.type === "decision") { h = this.decisionHeight; textWidth = w * 0.5; }
        const lines = this.wrapLabel(node.label, Math.max(6, Math.floor(textWidth / this.charWidth)));
        return { id: node.id, type: node.type, lines: lines, x: 20 + slot * colIdx + slot / 2, y: this.topPad + rowIdx * this.rowGap, w: w, h: h };
    }

    /**
     * Wraps a label into at most two lines that respect the character limit.
     * @param {string} label - The raw label text.
     * @param {number} maxChars - Maximum characters per line.
     * @returns {Array<string>} One or two wrapped lines.
     */
    wrapLabel(label, maxChars) {
        const words = String(label || "").split(" ");
        const lines = [""];
        for (let i = 0; i < words.length; i++) {
            const last = lines.length - 1;
            const candidate = `${lines[last]} ${words[i]}`.trim();
            if (candidate.length <= maxChars || lines[last] === "") { lines[last] = candidate; } else { lines.push(words[i]); }
        }
        return this.limitLines(lines, maxChars);
    }

    /**
     * Limits wrapped lines to two entries and marks truncated text with two dots.
     * @param {Array<string>} lines - All wrapped lines.
     * @param {number} maxChars - Maximum characters per line.
     * @returns {Array<string>} At most two clipped lines.
     */
    limitLines(lines, maxChars) {
        const result = [];
        for (let i = 0; i < lines.length && i < 2; i++) { result.push(lines[i].slice(0, maxChars)); }
        const lastIdx = result.length - 1;
        if (lines.length > 2 || lines[lastIdx].length > maxChars) { result[lastIdx] = `${result[lastIdx].slice(0, maxChars - 2)}..`; }
        return result;
    }

    /**
     * Collects placed nodes in their original order.
     * @param {Array<Object>} nodes - All flowchart nodes.
     * @param {Object} placed - Map of node identifiers to placed geometry.
     * @returns {Array<Object>} Ordered list of placed nodes.
     */
    collectPlaced(nodes, placed) {
        const list = [];
        for (let i = 0; i < nodes.length; i++) { list.push(placed[nodes[i].id]); }
        return list;
    }

    /**
     * Routes every edge as an orthogonal polyline including label anchor coordinates.
     * @param {Array<Object>} edges - All flowchart edges.
     * @param {Object} placed - Map of node identifiers to placed geometry.
     * @param {Object} back - Map of back-edge indices.
     * @returns {Array<Object>} Routed edges with points, label, labelX, and labelY.
     */
    routeEdges(edges, placed, back) {
        const routed = [];
        let backCount = 0;
        for (let i = 0; i < edges.length; i++) {
            let pts = this.routeForwardEdge(placed[edges[i].from], placed[edges[i].to]);
            if (back[i]) { pts = this.routeBackEdge(placed[edges[i].from], placed[edges[i].to], this.width - 8 - backCount * 6); backCount += 1; }
            const anchor = pts[pts.length - 2];
            routed.push({ points: pts, label: edges[i].label, labelX: Math.min(anchor[0] + 8, this.width - 44), labelY: anchor[1] + 13 });
        }
        return routed;
    }

    /**
     * Routes a downward edge from the bottom of the source to the top of the target node.
     * @param {Object} from - Placed source node.
     * @param {Object} to - Placed target node.
     * @returns {Array<Array<number>>} Ordered polyline points.
     */
    routeForwardEdge(from, to) {
        const startY = from.y + from.h / 2;
        const endY = to.y - to.h / 2;
        if (Math.abs(from.x - to.x) < 2) { return [[from.x, startY], [to.x, endY]]; }
        const midY = startY + 12;
        return [[from.x, startY], [from.x, midY], [to.x, midY], [to.x, endY]];
    }

    /**
     * Routes a loop edge along a vertical lane on the right-hand side of the drawing.
     * @param {Object} from - Placed source node.
     * @param {Object} to - Placed target node.
     * @param {number} laneX - Horizontal position of the return lane.
     * @returns {Array<Array<number>>} Ordered polyline points.
     */
    routeBackEdge(from, to, laneX) {
        return [[from.x + from.w / 2, from.y], [laneX, from.y], [laneX, to.y], [to.x + to.w / 2, to.y]];
    }

    /**
     * Computes the two base corners of a triangular arrowhead pointing from prev to tip.
     * @param {Array<number>} tip - Arrow tip coordinates.
     * @param {Array<number>} prev - Previous polyline point.
     * @param {number} scale - Size multiplier for the arrowhead.
     * @returns {Array<Array<number>>} The two base corner points.
     */
    arrowHeadPoints(tip, prev, scale) {
        const dx = tip[0] - prev[0];
        const dy = tip[1] - prev[1];
        const len = Math.max(1, Math.sqrt(dx * dx + dy * dy));
        const ux = dx / len;
        const uy = dy / len;
        return [[tip[0] - ux * 9 * scale - uy * 5 * scale, tip[1] - uy * 9 * scale + ux * 5 * scale], [tip[0] - ux * 9 * scale + uy * 5 * scale, tip[1] - uy * 9 * scale - ux * 5 * scale]];
    }

    /**
     * Computes the complete swimlane grid geometry including wrapped header, lane, and cell labels.
     * @param {Object} swimlane - Normalized swimlane with lanes, phases, and cells.
     * @returns {Object} Grid geometry with placed phases, lanes, and cells.
     */
    computeSwimlaneGeometry(swimlane) {
        const geom = this.buildSwimlaneFrame(swimlane);
        geom.phases = this.placeSwimlaneLabels(swimlane.phases, geom, true);
        geom.lanes = this.placeSwimlaneLabels(swimlane.lanes, geom, false);
        geom.cells = this.placeSwimlaneCells(swimlane.cells, geom);
        return geom;
    }

    /**
     * Builds the outer frame measurements of the swimlane grid.
     * @param {Object} swimlane - Normalized swimlane with lanes and phases.
     * @returns {Object} Frame geometry including column and row sizes.
     */
    buildSwimlaneFrame(swimlane) {
        const labelCol = 150;
        const rowH = 52;
        const headerH = 44;
        const bottomY = 20 + headerH + swimlane.lanes.length * rowH;
        return { width: this.width, height: bottomY + 20, left: 10, top: 20, rightX: this.width - 10, bottomY: bottomY, labelCol: labelCol, colW: (this.width - 20 - labelCol) / swimlane.phases.length, rowH: rowH, headerH: headerH };
    }

    /**
     * Places phase headers or lane titles with wrapped text at their grid centers.
     * @param {Array<string>} labels - Phase or lane names.
     * @param {Object} geom - Swimlane frame geometry.
     * @param {boolean} isPhase - True for phase headers, false for lane titles.
     * @returns {Array<Object>} Placed labels with x, y, and lines.
     */
    placeSwimlaneLabels(labels, geom, isPhase) {
        const placed = [];
        for (let i = 0; i < labels.length; i++) {
            let center = [geom.left + geom.labelCol / 2, geom.top + geom.headerH + geom.rowH * (i + 0.5)];
            let maxChars = Math.floor((geom.labelCol - 12) / this.charWidth);
            if (isPhase) { center = [geom.left + geom.labelCol + geom.colW * (i + 0.5), geom.top + geom.headerH / 2]; maxChars = Math.floor((geom.colW - 8) / this.charWidth); }
            placed.push({ x: center[0], y: center[1], lines: this.wrapLabel(labels[i], Math.max(4, maxChars)) });
        }
        return placed;
    }

    /**
     * Places every activity cell at the intersection of its lane and phase.
     * @param {Array<Object>} cells - Normalized cells with lane, phase, and label.
     * @param {Object} geom - Swimlane frame geometry.
     * @returns {Array<Object>} Placed cells with center, size, and lines.
     */
    placeSwimlaneCells(cells, geom) {
        const placed = [];
        const maxChars = Math.max(4, Math.floor((geom.colW - 14) / 6.8));
        for (let i = 0; i < cells.length; i++) {
            const x = geom.left + geom.labelCol + geom.colW * (cells[i].phase + 0.5);
            const y = geom.top + geom.headerH + geom.rowH * (cells[i].lane + 0.5);
            placed.push({ x: x, y: y, w: geom.colW - 12, h: geom.rowH - 14, lines: this.wrapLabel(cells[i].label, maxChars) });
        }
        return placed;
    }
}

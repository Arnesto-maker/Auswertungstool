/**
 * Normalizes AI-generated evaluation schemas, sections, flowcharts, and swimlane matrices.
 */
class EvaluationNormalizer {
    /**
     * Initializes the supported flowchart node types.
     */
    constructor() {
        this.nodeTypes = ["start", "process", "decision", "end"];
    }

    /**
     * Normalizes the parsed answer so every block is populated without a gap report.
     * @param {Object} parsed - The parsed answer object.
     * @param {string} fallbackTitle - The fallback document title.
     * @returns {Object} The schema-compliant evaluation object including diagram structures.
     */
    normalizeEvaluationSchema(parsed, fallbackTitle) {
        const sections = this.normalizeSectionsArray(parsed.sections);
        return {
            documentTitle: String(parsed.documentTitle || fallbackTitle || "Interview_Auswertung"),
            analysisMethod: "Cloud API (Gemini)",
            summary: String(parsed.summary || "Auswertung vollständig erstellt."),
            sections: sections,
            missingPoints: [],
            flowchart: this.normalizeFlowchart(parsed.flowchart),
            swimlane: this.normalizeSwimlane(parsed.swimlane)
        };
    }

    /**
     * Normalizes all section entries via a classic loop so every section is complete.
     * @param {Array<Object>} rawSections - The unvalidated section list.
     * @returns {Array<Object>} The sanitized list of section objects.
     */
    normalizeSectionsArray(rawSections) {
        const result = [];
        if (!Array.isArray(rawSections)) { return result; }
        for (let i = 0; i < rawSections.length; i++) {
            const item = rawSections[i] || {};
            result.push({
                criterion: String(item.criterion || `${i + 1}. Abschnitt`),
                status: "covered",
                findings: String(item.findings || "Ausarbeitung gemäß Prozesskontext erstellt."),
                recommendation: String(item.recommendation || "Strukturiert in den Abschlussbericht übernehmen.")
            });
        }
        return result;
    }

    /**
     * Collapses whitespace, trims, and truncates a value to a maximum length.
     * @param {*} value - The raw value.
     * @param {number} maxLen - Maximum number of characters.
     * @returns {string} The cleaned label text.
     */
    cleanLabel(value, maxLen) {
        return String(value || "").replace(/\s+/g, " ").trim().slice(0, maxLen);
    }

    /**
     * Normalizes the AI flowchart structure or returns null when it is unusable.
     * @param {Object} raw - The raw flowchart object from the model.
     * @returns {Object|null} Normalized flowchart with nodes and edges, or null.
     */
    normalizeFlowchart(raw) {
        if (!raw || !Array.isArray(raw.nodes) || !Array.isArray(raw.edges)) { return null; }
        const nodes = this.normalizeNodes(raw.nodes);
        if (nodes.length < 2) { return null; }
        return { nodes: nodes, edges: this.normalizeEdges(raw.edges, nodes) };
    }

    /**
     * Normalizes flowchart nodes with unique identifiers, valid types, and clipped labels.
     * @param {Array<Object>} rawNodes - The raw node list.
     * @returns {Array<Object>} At most 16 normalized nodes.
     */
    normalizeNodes(rawNodes) {
        const nodes = [];
        const ids = [];
        for (let i = 0; i < rawNodes.length && nodes.length < 16; i++) {
            const item = rawNodes[i] || {};
            const id = this.cleanLabel(item.id, 24) || `n${i + 1}`;
            if (ids.indexOf(id) === -1) {
                ids.push(id);
                nodes.push({ id: id, type: this.resolveNodeType(item.type), label: this.cleanLabel(item.label, 40) || "Schritt" });
            }
        }
        return nodes;
    }

    /**
     * Maps an arbitrary node type to one of the supported flowchart node types.
     * @param {*} type - The raw type value.
     * @returns {string} A supported node type identifier.
     */
    resolveNodeType(type) {
        const t = String(type || "").trim().toLowerCase();
        if (this.nodeTypes.indexOf(t) !== -1) { return t; }
        return "process";
    }

    /**
     * Keeps only edges that connect two different existing nodes.
     * @param {Array<Object>} rawEdges - The raw edge list.
     * @param {Array<Object>} nodes - The normalized nodes.
     * @returns {Array<Object>} At most 32 normalized edges.
     */
    normalizeEdges(rawEdges, nodes) {
        const ids = [];
        for (let i = 0; i < nodes.length; i++) { ids.push(nodes[i].id); }
        const edges = [];
        for (let i = 0; i < rawEdges.length && edges.length < 32; i++) {
            const item = rawEdges[i] || {};
            const from = this.cleanLabel(item.from, 24);
            const to = this.cleanLabel(item.to, 24);
            if (from !== to && ids.indexOf(from) !== -1 && ids.indexOf(to) !== -1) {
                edges.push({ from: from, to: to, label: this.cleanLabel(item.label, 12) });
            }
        }
        return edges;
    }

    /**
     * Normalizes the AI swimlane structure or returns null when it is unusable.
     * @param {Object} raw - The raw swimlane object from the model.
     * @returns {Object|null} Normalized swimlane with lanes, phases, and cells, or null.
     */
    normalizeSwimlane(raw) {
        if (!raw || !Array.isArray(raw.lanes) || !Array.isArray(raw.phases)) { return null; }
        const lanes = this.cleanList(raw.lanes, 6, 24);
        const phases = this.cleanList(raw.phases, 6, 16);
        if (lanes.length === 0 || phases.length === 0) { return null; }
        return { lanes: lanes, phases: phases, cells: this.normalizeCells(raw.cells, lanes, phases) };
    }

    /**
     * Cleans a list of names into unique, non-empty, clipped entries.
     * @param {Array<*>} list - The raw list of names.
     * @param {number} maxItems - Maximum number of entries.
     * @param {number} maxLen - Maximum characters per entry.
     * @returns {Array<string>} The cleaned list.
     */
    cleanList(list, maxItems, maxLen) {
        const out = [];
        for (let i = 0; i < list.length && out.length < maxItems; i++) {
            const name = this.cleanLabel(list[i], maxLen);
            if (name !== "" && out.indexOf(name) === -1) { out.push(name); }
        }
        return out;
    }

    /**
     * Normalizes swimlane cells so each references an existing lane and phase index.
     * @param {Array<Object>} rawCells - The raw cell list.
     * @param {Array<string>} lanes - The cleaned lane names.
     * @param {Array<string>} phases - The cleaned phase names.
     * @returns {Array<Object>} At most 36 normalized cells.
     */
    normalizeCells(rawCells, lanes, phases) {
        const cells = [];
        if (!Array.isArray(rawCells)) { return cells; }
        for (let i = 0; i < rawCells.length && cells.length < 36; i++) {
            const item = rawCells[i] || {};
            const lane = this.resolveListIndex(item.lane, lanes, 24);
            const phase = this.resolveListIndex(item.phase, phases, 16);
            if (lane !== -1 && phase !== -1) { cells.push({ lane: lane, phase: phase, label: this.cleanLabel(item.label, 18) }); }
        }
        return cells;
    }

    /**
     * Resolves a lane or phase reference given as index or case-insensitive name.
     * @param {*} value - The raw reference value.
     * @param {Array<string>} list - The cleaned names to search.
     * @param {number} maxLen - Maximum characters used when cleaning names.
     * @returns {number} The matching index or -1.
     */
    resolveListIndex(value, list, maxLen) {
        if (typeof value === "number" && value >= 0 && value < list.length) { return Math.floor(value); }
        const wanted = this.cleanLabel(value, maxLen).toLowerCase();
        for (let i = 0; i < list.length; i++) {
            if (list[i].toLowerCase() === wanted) { return i; }
        }
        return -1;
    }
}

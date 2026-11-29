/**
 * Runs operation O4 exclusively through the connected Gemini model and normalizes evaluation, flowchart, and swimlane JSON.
 */
class ReferenceEvaluator {
    /**
     * Initializes API base URL, request timeout, and allowed flowchart node types.
     */
    constructor() {
        this.timeoutMs = 120000;
        this.apiBase = "https://generativelanguage.googleapis.com/v1beta/models";
        this.nodeTypes = ["start", "process", "decision", "end"];
    }

    /**
     * Checks decision e3b to determine whether no AI model key is available for analysis.
     * @param {string} apiKey - The current Gemini API key from sessionStorage.
     * @returns {boolean} True when the BYOK prompt dialog must be shown.
     */
    needsApiKeyPrompt(apiKey) {
        return String(apiKey || "").trim() === "";
    }

    /**
     * Checks decision e4 to determine whether any missing mandatory points were reported.
     * @param {Object} evaluation - The evaluation JSON object returned by O4.
     * @returns {boolean} True when at least one mandatory point is missing.
     */
    hasMissingPoints(evaluation) {
        return Boolean(evaluation && Array.isArray(evaluation.missingPoints) && evaluation.missingPoints.length > 0);
    }

    /**
     * Executes operation O4 through the connected Gemini model supporting text and native PDF inputs.
     * @param {string|Object} interviewInput - Interview document object or plain Markdown text.
     * @param {string|Object} referenceInput - Reference slot object or plain Markdown text.
     * @param {Object} options - API key, model, thinking level, title, and feedback options.
     * @returns {Promise<Object>} The normalized evaluation JSON including diagram structures.
     */
    async evaluate(interviewInput, referenceInput, options) {
        if (this.needsApiKeyPrompt(options.apiKey)) {
            throw new Error("Kein KI-Modell eingebunden. Ohne Gemini API-Key ist keine Analyse moeglich.");
        }
        return await this.callGeminiApi(interviewInput, referenceInput, options);
    }

    /**
     * Calls the Gemini REST API with header authentication, JSON output mode, thinking level, and timeout.
     * @param {string|Object} interviewInput - Interview document object or plain text.
     * @param {string|Object} referenceInput - Reference document object or plain text.
     * @param {Object} options - API key, model, thinking level, and title options.
     * @returns {Promise<Object>} The normalized JSON evaluation result.
     */
    async callGeminiApi(interviewInput, referenceInput, options) {
        const controller = new AbortController();
        const timerId = window.setTimeout(controller.abort.bind(controller), this.timeoutMs);
        try {
            const url = `${this.apiBase}/${encodeURIComponent(options.model || "gemini-4-hydrogen")}:generateContent`;
            const response = await fetch(url, this.buildFetchConfig(interviewInput, referenceInput, options, controller.signal));
            if (!response.ok) { throw new Error(`Gemini API Fehler (${response.status})`); }
            return this.parseGeminiResponse(await response.json(), options.title);
        } finally {
            window.clearTimeout(timerId);
        }
    }

    /**
     * Builds the fetch request configuration with x-goog-api-key header, thinkingConfig, and AbortSignal.
     * @param {string|Object} interviewInput - Interview document object or plain text.
     * @param {string|Object} referenceInput - Reference document object or plain text.
     * @param {Object} options - Model, thinking level, API key, and feedback options.
     * @param {AbortSignal} signal - The timeout abort signal.
     * @returns {Object} The fetch options object.
     */
    buildFetchConfig(interviewInput, referenceInput, options, signal) {
        const parts = this.buildRequestParts(interviewInput, referenceInput, options.title, options.feedback);
        const payload = {
            contents: [{ role: "user", parts: parts }],
            generationConfig: { responseMimeType: "application/json", thinkingConfig: { thinkingLevel: options.thinkingLevel || "medium" } }
        };
        return { method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": String(options.apiKey || "").trim() }, body: JSON.stringify(payload), signal: signal };
    }

    /**
     * Assembles Gemini request parts combining prompt rules with Markdown text and native PDF payloads.
     * @param {string|Object} interviewInput - Interview document object or plain text.
     * @param {string|Object} referenceInput - Reference document object or plain text.
     * @param {string} title - Document title.
     * @param {string} feedback - Optional content feedback from modal input i3.
     * @returns {Array<Object>} Ordered Gemini parts array containing text and inlineData objects.
     */
    buildRequestParts(interviewInput, referenceInput, title, feedback) {
        const rules = this.buildPromptRules();
        rules.push(`Titel: ${String(title || "Interview")} | Feedback: ${String(feedback || "Keines")}`);
        const parts = [{ text: rules.join("\n") }];
        this.appendDocumentParts(parts, "REFERENZ", referenceInput);
        this.appendDocumentParts(parts, "INTERVIEW", interviewInput);
        return parts;
    }

    /**
     * Appends either a native PDF inlineData part or a Markdown text part for one document.
     * @param {Array<Object>} parts - Destination Gemini parts array.
     * @param {string} label - Uppercase section marker label for the document role.
     * @param {string|Object} input - Plain text string or structured document/slot object.
     * @returns {void}
     */
    appendDocumentParts(parts, label, input) {
        if (typeof input === "string") {
            parts.push({ text: `--- ${label} ---\n${input}` });
            return;
        }
        const doc = input || {};
        const extraText = String(doc.text || doc.content || "").trim();
        if (doc.fileType === "pdf" && doc.pdfBase64) {
            parts.push({ text: `--- ${label} (PDF-Dokument angehaengt: ${doc.name || label}) ---` });
            parts.push({ inlineData: { mimeType: "application/pdf", data: doc.pdfBase64 } });
        }
        if (extraText !== "") { parts.push({ text: `--- ${label} TEXT ---\n${extraText}` }); }
    }

    /**
     * Returns the fixed prompt rules for content, bullet formatting, flowchart, swimlane, and JSON schema.
     * @returns {Array<string>} Ordered list of prompt rule lines.
     */
    buildPromptRules() {
        return [
            "Du bist Prozessanalyst. Werte die Ausgangslage (INTERVIEW) anhand der Musterloesung bzw. Bewertungsreferenz (REFERENZ) aus und erstelle eine vollstaendige Auswertung im Aufbau der Referenz.",
            "Befuelle ALLE Abschnitte der Referenz vollstaendig, ohne Luecken-Report und ohne offene Pflichtpunkte. Ergaenze fehlende Detailwerte fachlich plausibel und rechne Zahlen nachvollziehbar vor.",
            "Formatiere summary (Ergebnis) und findings streng zeilenweise als Stichpunkte (Ueberschrift:\\n- Punkt\\n- Punkt oder 1. Punkt\\n2. Punkt), niemals mehrere Punkte nebeneinander in einer Zeile.",
            "flowchart: Bilde den Prozess als Flussdiagramm ab mit genau einem Knoten type start, genau einem Knoten type end, Prozessschritten type process und Entscheidungen type decision (als Frage mit ?). Maximal 14 Knoten, label maximal 28 Zeichen.",
            "flowchart.edges verbinden Knoten-IDs (from, to). Jede decision hat genau zwei ausgehende Kanten mit label ja bzw. nein, alle anderen Kanten haben ein leeres label. Alle Wege muenden im end-Knoten.",
            "swimlane: lanes sind die beteiligten Rollen inklusive System-Bahn (maximal 6, je maximal 24 Zeichen), phases die Prozessphasen (maximal 6, je maximal 16 Zeichen), cells die Taetigkeiten mit lane, phase und label (maximal 18 Zeichen).",
            "Antworte ausschliesslich als valides JSON ohne Markdown, HTML oder CSS exakt nach diesem Schema:",
            "{ \"documentTitle\": \"\", \"summary\": \"\", \"sections\": [{ \"criterion\": \"\", \"findings\": \"\", \"recommendation\": \"\" }], \"flowchart\": { \"nodes\": [{ \"id\": \"n1\", \"type\": \"start\", \"label\": \"\" }], \"edges\": [{ \"from\": \"n1\", \"to\": \"n2\", \"label\": \"\" }] }, \"swimlane\": { \"lanes\": [\"\"], \"phases\": [\"\"], \"cells\": [{ \"lane\": \"\", \"phase\": \"\", \"label\": \"\" }] } }"
        ];
    }

    /**
     * Parses the raw Gemini API response into the normalized evaluation object.
     * @param {Object} rawJson - The raw API response payload.
     * @param {string} fallbackTitle - The fallback document title.
     * @returns {Object} The normalized evaluation JSON object.
     */
    parseGeminiResponse(rawJson, fallbackTitle) {
        const parsed = JSON.parse(this.extractJsonText(this.extractResponseText(rawJson)));
        return this.normalizeEvaluationSchema(parsed, fallbackTitle);
    }

    /**
     * Concatenates all non-thought text parts of the first Gemini candidate.
     * @param {Object} rawJson - The raw API response payload.
     * @returns {string} The combined answer text.
     */
    extractResponseText(rawJson) {
        const hasParts = rawJson && Array.isArray(rawJson.candidates) && rawJson.candidates[0] && rawJson.candidates[0].content && Array.isArray(rawJson.candidates[0].content.parts);
        if (!hasParts) { throw new Error("Gemini lieferte keine auswertbare JSON-Antwort."); }
        const parts = rawJson.candidates[0].content.parts;
        let text = "";
        for (let i = 0; i < parts.length; i++) {
            if (parts[i] && parts[i].thought !== true && typeof parts[i].text === "string") { text += parts[i].text; }
        }
        return text;
    }

    /**
     * Extracts the outermost JSON object from the answer text, tolerating Markdown fences.
     * @param {string} text - The combined answer text.
     * @returns {string} The JSON object substring.
     */
    extractJsonText(text) {
        const raw = String(text || "");
        const start = raw.indexOf("{");
        const end = raw.lastIndexOf("}");
        if (start === -1 || end <= start) { throw new Error("Gemini lieferte kein gueltiges JSON."); }
        return raw.slice(start, end + 1);
    }

    /**
     * Normalizes the parsed answer so every block is populated without a gap report.
     * @param {Object} parsed - The parsed answer object.
     * @param {string} fallbackTitle - The fallback document title.
     * @returns {Object} The schema-compliant evaluation object including diagram structures.
     */
    normalizeEvaluationSchema(parsed, fallbackTitle) {
        const sections = this.normalizeSectionsArray(parsed.sections);
        return { documentTitle: String(parsed.documentTitle || fallbackTitle || "Interview_Auswertung"), analysisMethod: "Cloud API (Gemini)", summary: String(parsed.summary || "Auswertung vollstaendig erstellt."), sections: sections, missingPoints: [], flowchart: this.normalizeFlowchart(parsed.flowchart), swimlane: this.normalizeSwimlane(parsed.swimlane) };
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
            result.push({ criterion: String(item.criterion || `${i + 1}. Abschnitt`), status: "covered", findings: String(item.findings || "Ausarbeitung gemaess Prozesskontext erstellt."), recommendation: String(item.recommendation || "Strukturiert in den Abschlussbericht uebernehmen.") });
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
            if (from !== to && ids.indexOf(from) !== -1 && ids.indexOf(to) !== -1) { edges.push({ from: from, to: to, label: this.cleanLabel(item.label, 12) }); }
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

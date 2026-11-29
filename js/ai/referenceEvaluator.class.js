/**
 * Runs operation O4 through the connected Gemini model with 503 auto-retry, model fallback, and payload guard.
 */
class ReferenceEvaluator {
    /**
     * Initializes API base URL, timeout, fallback model, retry schedule, payload cap, and schema normalizer.
     */
    constructor() {
        this.timeoutMs = 120000;
        this.apiBase = "https://generativelanguage.googleapis.com/v1beta/models";
        this.fallbackModel = "gemini-3.5-flash-lite";
        this.retryDelaysMs = [2500];
        this.maxPayloadBytes = 18874368;
        this.normalizer = new EvaluationNormalizer();
    }

    /**
     * Creates an Error object annotated with a deterministic application error code.
     * @param {string} code - Structured error catalog identifier.
     * @param {string} message - Descriptive error message text.
     * @returns {Error} Annotated Error instance.
     */
    createCodedError(code, message) {
        const err = new Error(message);
        err.errorCode = code;
        return err;
    }

    /**
     * Checks decision e3b to determine whether no AI model key is available for analysis.
     * @param {string} apiKey - The current Gemini API key from RAM memory.
     * @returns {boolean} True when the BYOK prompt dialog must be shown.
     */
    needsApiKeyPrompt(apiKey) {
        return String(apiKey || "").trim() === "";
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
            throw this.createCodedError("BYOK-KEY", "Kein KI-Modell eingebunden. Ohne Gemini API-Key ist keine Analyse möglich.");
        }
        return await this.callGeminiApi(interviewInput, referenceInput, options);
    }

    /**
     * Calls the Gemini REST API with deterministic retry and automatic fallback model switching on 503 errors.
     * @param {string|Object} interviewInput - Interview document object or plain text.
     * @param {string|Object} referenceInput - Reference document object or plain text.
     * @param {Object} options - API key, model, thinking level, title, and feedback options.
     * @returns {Promise<Object>} The normalized JSON evaluation result.
     */
    async callGeminiApi(interviewInput, referenceInput, options) {
        const deadline = Date.now() + this.timeoutMs;
        const models = this.buildModelQueue(options.model);
        for (let i = 0; i < models.length; i++) {
            try {
                const res = await this.requestModelWithRetry(models[i], interviewInput, referenceInput, options, deadline);
                res.fallbackUsed = i > 0;
                return res;
            } catch (error) {
                if (!this.isRetryableError(error) || i === models.length - 1) { throw error; }
            }
        }
    }

    /**
     * Builds the ordered model list starting with the chosen primary model and appending the fallback model.
     * @param {string} requestedModel - User-selected primary model ID.
     * @returns {Array<string>} Ordered list of Gemini model IDs to attempt.
     */
    buildModelQueue(requestedModel) {
        const primary = String(requestedModel || "gemini-4-hydrogen").trim();
        if (primary === this.fallbackModel) { return [primary]; }
        return [primary, this.fallbackModel];
    }

    /**
     * Retries a single Gemini model deterministically within the remaining overall timeout deadline.
     * @param {string} model - Target Gemini model identifier.
     * @param {string|Object} interviewInput - Interview document object or plain text.
     * @param {string|Object} referenceInput - Reference document object or plain text.
     * @param {Object} options - API key, thinking level, title, and feedback options.
     * @param {number} deadline - Epoch millisecond timestamp when total timeout expires.
     * @returns {Promise<Object>} Normalized evaluation result on success.
     */
    async requestModelWithRetry(model, interviewInput, referenceInput, options, deadline) {
        const maxTries = this.retryDelaysMs.length + 1;
        for (let attempt = 0; attempt < maxTries; attempt++) {
            try {
                return await this.executeSingleAttempt(model, interviewInput, referenceInput, options, deadline);
            } catch (error) {
                if (!this.isRetryableError(error) || attempt >= maxTries - 1) { throw error; }
                const waitMs = Math.min(this.retryDelaysMs[attempt], Math.max(0, deadline - Date.now() - 1000));
                if (waitMs <= 0) { throw error; }
                await this.sleepDeterministic(waitMs);
            }
        }
    }

    /**
     * Performs one timed HTTP POST attempt against generativelanguage.googleapis.com.
     * @param {string} model - Target Gemini model identifier.
     * @param {string|Object} interviewInput - Interview document object or plain text.
     * @param {string|Object} referenceInput - Reference document object or plain text.
     * @param {Object} options - API key, thinking level, title, and feedback options.
     * @param {number} deadline - Epoch millisecond timeout deadline.
     * @returns {Promise<Object>} Parsed and normalized evaluation payload.
     */
    async executeSingleAttempt(model, interviewInput, referenceInput, options, deadline) {
        const controller = new AbortController();
        const remaining = Math.max(1000, deadline - Date.now());
        const timerId = window.setTimeout(controller.abort.bind(controller), remaining);
        try {
            const url = `${this.apiBase}/${encodeURIComponent(model)}:generateContent`;
            const response = await fetch(url, this.buildFetchConfig(interviewInput, referenceInput, options, controller.signal));
            if (!response.ok) { throw await this.buildApiError(response); }
            return this.parseGeminiResponse(await response.json(), options.title, model);
        } finally {
            window.clearTimeout(timerId);
        }
    }

    /**
     * Builds an Error object enriched with the HTTP status code and Google API error message.
     * @param {Response} response - Failed fetch Response object.
     * @returns {Promise<Error>} Error containing status code and extracted diagnostic detail.
     */
    async buildApiError(response) {
        const detail = await this.readErrorDetail(response);
        let msg = `Gemini API Fehler (${response.status})`;
        if (detail !== "") {
            msg = `${msg}: ${detail}`;
        } else if (response.status === 503) {
            msg = `${msg}: Modell aktuell überlastet (High Demand)`;
        }
        const err = new Error(msg);
        err.status = response.status;
        err.errorCode = `HTTP-${response.status}`;
        return err;
    }

    /**
     * Reads the response body safely to surface upstream Google API diagnostic details.
     * @param {Response} response - Failed fetch Response object.
     * @returns {Promise<string>} Extracted error detail or an empty string.
     */
    async readErrorDetail(response) {
        try {
            if (!response || typeof response.text !== "function") { return ""; }
            const raw = await response.text();
            return this.extractApiErrorMessage(raw);
        } catch (error) {
            return "";
        }
    }

    /**
     * Extracts the upstream error.message field from JSON error payloads or truncates plain text.
     * @param {string} raw - Raw response body text.
     * @returns {string} Concise single-line error message.
     */
    extractApiErrorMessage(raw) {
        const cleaned = String(raw || "").replace(/\s+/g, " ").trim();
        if (cleaned === "") { return ""; }
        try {
            const parsed = JSON.parse(cleaned);
            if (parsed && parsed.error && parsed.error.message) {
                return String(parsed.error.message).replace(/\s+/g, " ").trim().slice(0, 180);
            }
        } catch (error) {
            return cleaned.slice(0, 140);
        }
        return cleaned.slice(0, 140);
    }

    /**
     * Checks whether a failed Gemini HTTP status is transient and eligible for retry/fallback.
     * @param {Error} error - The thrown API error.
     * @returns {boolean} True for HTTP 429, 500, 502, 503, and 504 errors.
     */
    isRetryableError(error) {
        return Boolean(error && (error.status === 503 || error.status === 429 || error.status === 500 || error.status === 502 || error.status === 504));
    }

    /**
     * Waits deterministically for the requested millisecond delay without random jitter.
     * @param {number} delayMs - Wait duration in milliseconds.
     * @returns {Promise<void>} Resolves when the timer expires.
     */
    sleepDeterministic(delayMs) {
        return new Promise(function (resolve) {
            window.setTimeout(resolve, delayMs);
        });
    }

    /**
     * Guards against exceeding the Gemini inlineData request size ceiling before sending fetch.
     * @param {string} bodyJson - Serialized JSON request body.
     * @returns {void}
     */
    enforcePayloadLimit(bodyJson) {
        const approxBytes = String(bodyJson || "").length;
        if (approxBytes > this.maxPayloadBytes) {
            const mb = (approxBytes / 1048576).toFixed(1);
            throw this.createCodedError("PAYLOAD-18MB", `Kombinierte Anfrage-Payload zu groß (${mb} MB, max. 18 MB). Bitte kleinere PDFs oder Markdown nutzen.`);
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
        const body = JSON.stringify(payload);
        this.enforcePayloadLimit(body);
        return { method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": String(options.apiKey || "").trim() }, body: body, signal: signal };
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
            parts.push({ text: `--- ${label} (PDF-Dokument angehängt: ${doc.name || label}) ---` });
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
            "Du bist Prozessanalyst. Werte die Ausgangslage (INTERVIEW) anhand der Musterlösung bzw. Bewertungsreferenz (REFERENZ) aus und erstelle eine vollständige Auswertung im Aufbau der Referenz.",
            "Befülle ALLE Abschnitte der Referenz vollständig, ohne Lücken-Report und ohne offene Pflichtpunkte. Ergänze fehlende Detailwerte fachlich plausibel und rechne Zahlen nachvollziehbar vor.",
            "Formatiere summary (Ergebnis) und findings streng zeilenweise als Stichpunkte (Überschrift:\\n- Punkt\\n- Punkt oder 1. Punkt\\n2. Punkt), niemals mehrere Punkte nebeneinander in einer Zeile.",
            "flowchart: Bilde den Prozess als Flussdiagramm ab mit genau einem Knoten type start, genau einem Knoten type end, Prozessschritten type process und Entscheidungen type decision (als Frage mit ?). Maximal 14 Knoten, label maximal 28 Zeichen.",
            "flowchart.edges verbinden Knoten-IDs (from, to). Jede decision hat genau zwei ausgehende Kanten mit label ja bzw. nein, alle anderen Kanten haben ein leeres label. Alle Wege münden im end-Knoten.",
            "swimlane: lanes sind die beteiligten Rollen inklusive System-Bahn (maximal 6, je maximal 24 Zeichen), phases die Prozessphasen (maximal 6, je maximal 16 Zeichen), cells die Tätigkeiten mit lane, phase und label (maximal 18 Zeichen).",
            "Antworte ausschließlich als valides JSON ohne Markdown, HTML oder CSS exakt nach diesem Schema:",
            "{ \"documentTitle\": \"\", \"summary\": \"\", \"sections\": [{ \"criterion\": \"\", \"findings\": \"\", \"recommendation\": \"\" }], \"flowchart\": { \"nodes\": [{ \"id\": \"n1\", \"type\": \"start\", \"label\": \"\" }], \"edges\": [{ \"from\": \"n1\", \"to\": \"n2\", \"label\": \"\" }] }, \"swimlane\": { \"lanes\": [\"\"], \"phases\": [\"\"], \"cells\": [{ \"lane\": \"\", \"phase\": \"\", \"label\": \"\" }] } }"
        ];
    }

    /**
     * Parses the raw Gemini API response into the normalized evaluation object.
     * @param {Object} rawJson - The raw API response payload.
     * @param {string} fallbackTitle - The fallback document title.
     * @param {string} usedModel - Gemini model ID that produced the response.
     * @returns {Object} The normalized evaluation JSON object.
     */
    parseGeminiResponse(rawJson, fallbackTitle, usedModel) {
        const parsed = JSON.parse(this.extractJsonText(this.extractResponseText(rawJson)));
        const result = this.normalizer.normalizeEvaluationSchema(parsed, fallbackTitle);
        result.usedModel = usedModel || "gemini-4-hydrogen";
        result.fallbackUsed = false;
        return result;
    }

    /**
     * Concatenates all non-thought text parts of the first Gemini candidate.
     * @param {Object} rawJson - The raw API response payload.
     * @returns {string} The combined answer text.
     */
    extractResponseText(rawJson) {
        const hasParts = rawJson && Array.isArray(rawJson.candidates) && rawJson.candidates[0] && rawJson.candidates[0].content && Array.isArray(rawJson.candidates[0].content.parts);
        if (!hasParts) { throw this.createCodedError("JSON-PARSE", "Gemini lieferte keine auswertbare JSON-Antwort."); }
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
        if (start === -1 || end <= start) { throw this.createCodedError("JSON-PARSE", "Gemini lieferte kein gültiges JSON."); }
        return raw.slice(start, end + 1);
    }
}

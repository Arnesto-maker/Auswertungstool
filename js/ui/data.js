const STORAGE_KEYS = {
    settings: "auswertungstool_settings_v3",
    hideTutorial: "auswertungstool_hide_tutorial_v3",
    history: "auswertungstool_history_v3",
    references: "auswertungstool_references_v3",
    sessionApiKey: "auswertungstool_gemini_api_key_session"
};

const STEPPER_LABELS = [
    "Detecting your document",
    "Analysing...",
    "Comparing with reference...",
    "Creating layout variants..."
];

const appServices = {
    storage: null,
    parser: null,
    evaluator: null,
    variantBuilder: null,
    imageExporter: null
};

const appState = {
    activeFrame: 0,
    lastWorkflowFrame: 1,
    hideTutorial: false,
    settings: {
        baseUrl: "",
        analysisMethod: "Cloud API (Gemini)",
        geminiModel: "gemini-4-hydrogen",
        thinkingLevel: "medium"
    },
    apiKey: "",
    pendingInterviewFile: null,
    interviewDoc: null,
    referenceSlots: [],
    selectedReferenceIndex: -1,
    historyItems: [],
    historySource: "local",
    stepperIndex: 0,
    stepperErrorStep: -1,
    stepperErrorMessage: "",
    stepperErrorInfo: null,
    contentFeedback: "",
    designFeedback: "",
    evaluation: null,
    variants: [],
    selectedVariantIndex: 0,
    exportResult: null,
    activeModal: "",
    mobileMenuOpen: false,
    banner: null
};

/**
 * Loads persisted application settings and purges any legacy browser-stored API key.
 * @returns {void}
 */
const loadPersistedState = () => {
    appState.hideTutorial = readLocalString(STORAGE_KEYS.hideTutorial) === "true";
    clearLegacySessionApiKey();
    const rawSettings = readLocalString(STORAGE_KEYS.settings);
    if (rawSettings === "") {
        return;
    }
    try {
        const parsed = JSON.parse(rawSettings);
        applyLoadedSettings(parsed);
    } catch (error) {
        return;
    }
};

/**
 * Safely applies parsed settings values and re-validates the stored Firebase URL.
 * @param {Object} parsed - The parsed settings object from storage.
 * @returns {void}
 */
const applyLoadedSettings = (parsed) => {
    if (!parsed) {
        return;
    }
    const candidateUrl = String(parsed.baseUrl || "").trim();
    if (typeof isValidFirebaseUrl === "function" && isValidFirebaseUrl(candidateUrl)) {
        appState.settings.baseUrl = candidateUrl;
    }
    appState.settings.analysisMethod = "Cloud API (Gemini)";
    applyLoadedGeminiOptions(parsed);
};

/**
 * Applies saved Gemini model and thinking-level options into application settings.
 * @param {Object} parsed - The parsed settings object.
 * @returns {void}
 */
const applyLoadedGeminiOptions = (parsed) => {
    if (parsed.geminiModel === "gemini-4-hydrogen" || parsed.geminiModel === "gemini-3.5-flash-lite") {
        appState.settings.geminiModel = parsed.geminiModel;
    }
    if (parsed.thinkingLevel === "low" || parsed.thinkingLevel === "medium" || parsed.thinkingLevel === "high") {
        appState.settings.thinkingLevel = parsed.thinkingLevel;
    }
};

/**
 * Persists current settings (excluding the API key) into browser localStorage.
 * @returns {void}
 */
const persistSettingsState = () => {
    try {
        window.localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(appState.settings));
    } catch (error) {
        return;
    }
};

/**
 * Stores the Gemini API key exclusively in volatile RAM for shared-domain isolation.
 * @param {string} keyValue - The user-supplied API key string.
 * @returns {void}
 */
const saveSessionApiKey = (keyValue) => {
    appState.apiKey = String(keyValue || "").trim();
    clearLegacySessionApiKey();
};

/**
 * Removes any legacy API key entry from browser sessionStorage to protect shared origins.
 * @returns {void}
 */
const clearLegacySessionApiKey = () => {
    try {
        window.sessionStorage.removeItem(STORAGE_KEYS.sessionApiKey);
    } catch (error) {
        return;
    }
};

/**
 * Safely reads a string value from browser localStorage.
 * @param {string} key - The localStorage key name.
 * @returns {string} The stored string value or an empty string.
 */
const readLocalString = (key) => {
    try {
        return String(window.localStorage.getItem(key) || "");
    } catch (error) {
        return "";
    }
};

/**
 * Persists the live tutorial dismissal checkbox state in localStorage.
 * @param {boolean} isHidden - True when the tutorial should stay hidden on startup.
 * @returns {void}
 */
const persistTutorialPreference = (isHidden) => {
    appState.hideTutorial = Boolean(isHidden);
    try {
        window.localStorage.setItem(STORAGE_KEYS.hideTutorial, String(appState.hideTutorial));
    } catch (error) {
        return;
    }
};

/**
 * Resets all runtime workflow state fields to prepare for a fresh evaluation.
 * @returns {void}
 */
const resetWorkflowData = () => {
    appState.pendingInterviewFile = null;
    appState.interviewDoc = null;
    appState.stepperIndex = 0;
    appState.stepperErrorStep = -1;
    appState.stepperErrorMessage = "";
    appState.stepperErrorInfo = null;
    appState.contentFeedback = "";
    appState.designFeedback = "";
    appState.evaluation = null;
    appState.variants = [];
    appState.selectedVariantIndex = 0;
    appState.exportResult = null;
};

/**
 * Formats the current date in DD.MM.YYYY notation for history entries.
 * @returns {string} The formatted current date string.
 */
const formatCurrentDateDe = () => {
    const now = new Date();
    const day = String(now.getDate()).padStart(2, "0");
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const year = String(now.getFullYear());
    return `${day}.${month}.${year}`;
};

const ERROR_CODE_CATALOG = {
    "HTTP-503": { code: "HTTP 503", title: "Google AI Studio überlastet", explanation: "Googles Gemini-Server melden aktuell hohe Auslastung (High Demand). Das liegt nicht an deiner Datei. Tipp: Kurz warten oder in den Settings auf gemini-3.5-flash-lite bzw. thinkingLevel low wechseln." },
    "HTTP-429": { code: "HTTP 429", title: "Anfrage-Limit erreicht", explanation: "Dein Free-Tier-Kontingent pro Minute ist vorübergehend ausgeschöpft. Tipp: 30 bis 60 Sekunden warten und erneut versuchen." },
    "HTTP-400": { code: "HTTP 400", title: "Ungültige API-Anfrage", explanation: "Die Anfrage oder das gewählte Dokument konnte von Gemini nicht verarbeitet werden. Tipp: PDF prüfen oder kleineres Dokument bzw. Markdown testen." },
    "HTTP-401": { code: "HTTP 401", title: "API-Key ungültig", explanation: "Der eingetragene Gemini API-Key wurde abgelehnt. Tipp: Key in den Settings neu einfügen und prüfen." },
    "HTTP-403": { code: "HTTP 403", title: "Zugriff verweigert", explanation: "Für diesen API-Key fehlen Rechte oder das Modell ist nicht freigeschaltet. Tipp: API-Key in Google AI Studio prüfen." },
    "HTTP-404": { code: "HTTP 404", title: "Modell-Endpunkt nicht gefunden", explanation: "Das gewählte Gemini-Modell ist über die API aktuell nicht erreichbar. Tipp: In den Settings auf das Standardmodell wechseln." },
    "HTTP-500": { code: "HTTP 500", title: "Interner Google-Serverfehler", explanation: "Bei Google ist vorübergehend ein interner Fehler aufgetreten. Tipp: Vorgang einfach erneut starten." },
    "TIMEOUT-120S": { code: "TIMEOUT 120s", title: "Zeitüberschreitung (120 Sekunden)", explanation: "Die Gemini-Antwort hat länger als 120 Sekunden gedauert und wurde abgebrochen. Tipp: thinkingLevel auf low setzen oder kleinere Dateien verwenden." },
    "PAYLOAD-18MB": { code: "PAYLOAD > 18 MB", title: "Dokumente zusammen zu groß", explanation: "Die kombinierte Größe beider PDFs überschreitet das API-Limit von 18 MB. Tipp: PDFs komprimieren oder Markdown-Text nutzen." },
    "JSON-PARSE": { code: "JSON-PARSE", title: "Antwortformat unvollständig", explanation: "Gemini hat keine gültige JSON-Struktur geliefert. Tipp: Analyse einfach noch einmal starten." },
    "NETWORK": { code: "NETZWERK", title: "Verbindung unterbrochen", explanation: "Die Gemini-API war nicht erreichbar (offline, CORS oder Firewall). Tipp: Internetverbindung und Blocker prüfen." },
    "BYOK-KEY": { code: "BYOK-KEY", title: "Kein Gemini API-Key hinterlegt", explanation: "Ohne eigenen Gemini API-Key ist keine KI-Auswertung möglich. Tipp: Key in den Settings eintragen." },
    "APP-ERROR": { code: "APP-FEHLER", title: "Unerwarteter Anwendungsfehler", explanation: "Ein Vorgang konnte nicht abgeschlossen werden. Details stehen unter dieser Meldung." }
};

/**
 * Maps any thrown Error or network failure object to an ERROR_CODE_CATALOG key.
 * @param {Error|Object|null} error - Intercepted application or API error.
 * @returns {string} Canonical key inside ERROR_CODE_CATALOG.
 */
const detectErrorCatalogKey = (error) => {
    if (error && error.errorCode && ERROR_CODE_CATALOG[error.errorCode]) { return error.errorCode; }
    if (error && (error.status === 502 || error.status === 504)) { return "HTTP-503"; }
    if (error && error.status && ERROR_CODE_CATALOG[`HTTP-${error.status}`]) { return `HTTP-${error.status}`; }
    if (error && error.name === "AbortError") { return "TIMEOUT-120S"; }
    const msg = String((error && error.message) || "").toLowerCase();
    if (error instanceof TypeError || msg.indexOf("failed to fetch") !== -1 || msg.indexOf("network") !== -1) { return "NETWORK"; }
    return "APP-ERROR";
};

/**
 * Resolves structured error code badge, German title, explanation, and technical detail text.
 * @param {Error|Object|null} error - Intercepted application or API error.
 * @returns {Object} Structured error info object for Frame 2 and banners.
 */
const resolveAppErrorInfo = (error) => {
    const key = detectErrorCatalogKey(error);
    const base = ERROR_CODE_CATALOG[key] || ERROR_CODE_CATALOG["APP-ERROR"];
    const detail = String((error && error.message) || "").replace(/\s+/g, " ").trim().slice(0, 220);
    return { code: base.code, title: base.title, explanation: base.explanation, detail: detail };
};

/**
 * Formats a compact single-line error message including error code for the top status banner.
 * @param {Error|Object|null} error - Intercepted runtime or promise rejection error.
 * @returns {string} Readable German status banner text with code prefix.
 */
const formatBannerErrorText = (error) => {
    const info = resolveAppErrorInfo(error);
    return `[${info.code}] ${info.title}: ${info.explanation}`;
};

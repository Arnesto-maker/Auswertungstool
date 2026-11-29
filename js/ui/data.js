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

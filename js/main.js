/**
 * Global application entry point triggered via body onload="init()".
 * @returns {Promise<void>}
 */
const init = async () => {
    initializeAppServices();
    installGlobalErrorGuards();
    loadPersistedState();
    await hydrateInitialStorage();
    appState.activeFrame = resolveInitialFrame();
    appState.lastWorkflowFrame = 1;
    renderApp();
};

/**
 * Installs global uncaught error and promise rejection guards to suppress red console exceptions.
 * @returns {void}
 */
const installGlobalErrorGuards = () => {
    window.onerror = (msg, src, line, col, err) => {
        handleGlobalAppError(err || new Error(String(msg || "Laufzeitfehler")));
        return true;
    };
    window.onunhandledrejection = (event) => {
        if (event && typeof event.preventDefault === "function") { event.preventDefault(); }
        handleGlobalAppError(event && event.reason);
    };
};

/**
 * Displays intercepted global runtime or async errors as a structured in-app banner.
 * @param {Error|Object|null} error - Intercepted error or promise rejection reason.
 * @returns {void}
 */
const handleGlobalAppError = (error) => {
    showStatusBanner("error", formatBannerErrorText(error));
};

/**
 * Instantiates all five core services of the processing pipeline.
 * @returns {void}
 */
const initializeAppServices = () => {
    appServices.storage = new HistoryStorage(STORAGE_KEYS.history, STORAGE_KEYS.references);
    appServices.parser = new InputParser();
    appServices.evaluator = new ReferenceEvaluator();
    appServices.variantBuilder = new VariantBuilder();
    appServices.imageExporter = new ImageExporter();
};

/**
 * Loads saved references and history entries from Firebase primary or localStorage.
 * @returns {Promise<void>}
 */
const hydrateInitialStorage = async () => {
    const refs = await appServices.storage.loadReferences(appState.settings.baseUrl);
    appState.referenceSlots = refs.slots;
    if (refs.slots.length > 0) {
        appState.selectedReferenceIndex = 0;
    }
    await refreshHistoryFromStorage();
};

/**
 * Reloads the history list from Firebase primary or localStorage fallback.
 * @returns {Promise<void>}
 */
const refreshHistoryFromStorage = async () => {
    const loaded = await appServices.storage.loadHistory(appState.settings.baseUrl);
    appState.historyItems = loaded.items;
    appState.historySource = loaded.source;
};

/**
 * Closes the mobile slide-in menu and opens the selected header view frame.
 * @param {number} targetFrame - Target header frame index (5, 4, or 0).
 * @returns {Promise<void>}
 */
const selectMobileNavFrame = async (targetFrame) => {
    closeMobileMenu();
    await toggleHeaderFrame(targetFrame);
};

/**
 * Determines on startup whether to show Frame 0 (Live Tutorial) or Frame 1.
 * @returns {number} Initial frame index (0 or 1).
 */
const resolveInitialFrame = () => {
    if (appState.hideTutorial) {
        return 1;
    }
    return 0;
};

/**
 * Starts stepper phase A (O1/O2 and check e3 -> Frame 3) after confirming Frame 1.
 * @returns {Promise<void>}
 */
const confirmInterviewUpload = async () => {
    if (!appState.pendingInterviewFile) { return; }
    setStepperProgress(1, -1, "", null);
    navigateToFrame(2);
    const parsed = await appServices.parser.parseFile(appState.pendingInterviewFile);
    if (parsed.ok) {
        appState.interviewDoc = parsed;
        navigateToFrame(3);
        return;
    }
    const fileInfo = { code: "DATEI-FEHLER", title: "Datei konnte nicht gelesen werden", explanation: parsed.message, detail: "" };
    setStepperProgress(1, 1, parsed.message, fileInfo);
    renderActiveFrame();
};

/**
 * Retries whichever stepper phase previously encountered an error.
 * @returns {Promise<void>}
 */
const retryFromStepperError = async () => {
    if (appState.stepperErrorStep <= 1) {
        await confirmInterviewUpload();
        return;
    }
    await confirmReferenceAndEvaluate();
};

/**
 * Parses an uploaded reference file (.md or .pdf) and stores it in the 3-slot system.
 * @param {File} file - The chosen reference File object.
 * @returns {Promise<void>}
 */
const addReferenceCandidate = async (file) => {
    const parsed = await appServices.parser.parseFile(file);
    if (!parsed.ok) {
        showStatusBanner("error", parsed.message);
        return;
    }
    const payload = { name: parsed.name, fileType: parsed.fileType, content: parsed.text, pdfBase64: parsed.pdfBase64 || "", savedAt: formatCurrentDateDe() };
    const saved = await appServices.storage.saveReferenceSlot(appState.settings.baseUrl, payload, appState.referenceSlots);
    applyReferenceSlotResult(saved);
};

/**
 * Applies the outcome of saveReferenceSlot to application state and UI.
 * @param {Object} saved - Result object returned by HistoryStorage.
 * @returns {void}
 */
const applyReferenceSlotResult = (saved) => {
    if (!saved.ok) {
        showStatusBanner("error", "Maximal 3 Referenz-Slots erlaubt. Bitte bestehenden Slot auswählen.");
        return;
    }
    dismissStatusBanner();
    appState.referenceSlots = saved.slots;
    appState.selectedReferenceIndex = saved.selectedIndex;
    renderActiveFrame();
};

/**
 * Explicitly reloads saved references from Firebase or local fallback inside Frame 3.
 * @returns {Promise<void>}
 */
const loadReferencesFromFirebaseModal = async () => {
    hideModalDialog();
    const loaded = await appServices.storage.loadReferences(appState.settings.baseUrl);
    appState.referenceSlots = loaded.slots;
    if (loaded.slots.length > 0) {
        appState.selectedReferenceIndex = 0;
        showStatusBanner("success", `Referenzen aus ${loaded.source} geladen.`);
    } else {
        showStatusBanner("info", "Keine gespeicherten Referenzen gefunden.");
    }
    renderActiveFrame();
};

/**
 * Runs BYOK check e3b after Frame 3 confirmation and starts O4 -> O5 through the connected model.
 * @returns {Promise<void>}
 */
const confirmReferenceAndEvaluate = async () => {
    const slot = getSelectedSlotSafe(appState.referenceSlots, appState.selectedReferenceIndex);
    if (!slot || !appState.interviewDoc) {
        showStatusBanner("error", "Bitte zuerst Interview und Referenz auswählen.");
        return;
    }
    if (appServices.evaluator.needsApiKeyPrompt(appState.apiKey)) {
        appState.activeModal = "byok";
        renderModalDialog(buildByokModalHtml());
        return;
    }
    await executeEvaluationPipeline();
};

/**
 * Executes the AI evaluation and variant generation pipeline (O4 -> O5 -> Frame 6).
 * @returns {Promise<void>}
 */
const executeEvaluationPipeline = async () => {
    const slot = getSelectedSlotSafe(appState.referenceSlots, appState.selectedReferenceIndex);
    setStepperProgress(2, -1, "", null);
    navigateToFrame(2);
    try {
        await runEvaluateAndBuild(slot);
        navigateToFrame(6);
        notifyFallbackIfUsed();
    } catch (error) {
        const info = resolveAppErrorInfo(error);
        setStepperProgress(2, 2, info.explanation, info);
        renderActiveFrame();
    }
};

/**
 * Displays a transparent info banner when automatic fallback switching mitigated a 503 outage.
 * @returns {void}
 */
const notifyFallbackIfUsed = () => {
    if (appState.evaluation && appState.evaluation.fallbackUsed) {
        showStatusBanner("info", `Primärmodell war überlastet (503) – automatisch auf ${appState.evaluation.usedModel} ausgewichen.`);
    }
};

/**
 * Sequentially executes O4 (AI evaluation) and O5 (layout variant creation).
 * @param {Object} referenceSlot - Selected reference slot object (Markdown text or native PDF Base64).
 * @returns {Promise<void>}
 */
const runEvaluateAndBuild = async (referenceSlot) => {
    const opts = buildEvaluatorOptions();
    appState.evaluation = await appServices.evaluator.evaluate(appState.interviewDoc, referenceSlot, opts);
    setStepperProgress(3, -1, "");
    renderActiveFrame();
    appState.variants = appServices.variantBuilder.buildAllVariants(appState.evaluation, appState.designFeedback);
};

/**
 * Builds the runtime options object passed to ReferenceEvaluator.evaluate.
 * @returns {Object} Runtime evaluation options object.
 */
const buildEvaluatorOptions = () => {
    return {
        model: appState.settings.geminiModel,
        thinkingLevel: appState.settings.thinkingLevel,
        apiKey: appState.apiKey,
        title: appState.interviewDoc.title,
        feedback: appState.contentFeedback
    };
};

/**
 * Applies requested refinement feedback to content (O4) or layout design (O5).
 * @param {Object} values - Validated form values containing feedback text.
 * @returns {Promise<void>}
 */
const applyFeedbackChanges = async (values) => {
    const selectedTarget = readSelectedFeedbackTarget();
    hideModalDialog();
    if (selectedTarget === "Design") {
        appState.designFeedback = values.feedbackTextInput;
        appState.variants = appServices.variantBuilder.buildAllVariants(appState.evaluation, appState.designFeedback);
        showStatusBanner("success", "Design-Variante wurde nachjustiert.");
        renderActiveFrame();
        return;
    }
    appState.contentFeedback = values.feedbackTextInput;
    await executeEvaluationPipeline();
};

/**
 * Reads the checked refinement target radio button inside modal i3.
 * @returns {string} Selected target mode identifier for content or design refinement.
 */
const readSelectedFeedbackTarget = () => {
    const checked = document.querySelector("input[name='feedbackTarget']:checked");
    if (checked && checked.value === "Design") {
        return "Design";
    }
    return "Inhalt";
};

/**
 * Confirms the selected variant in Frame 6 and renders the 1:1 JPG export (O6 -> e7 -> a6 or a5).
 * @returns {Promise<void>}
 */
const confirmSelectedVariant = async () => {
    const result = appServices.imageExporter.generateImage(appState.evaluation, appState.selectedVariantIndex, appState.designFeedback);
    if (!appServices.imageExporter.validateImageOutput(result)) {
        appState.activeModal = "exportError";
        renderModalDialog(buildExportErrorModalHtml("Das JPG-Layout konnte nicht erzeugt werden."));
        return;
    }
    appState.exportResult = result;
    await saveCompletedRunToHistory();
    navigateToFrame(7);
};

/**
 * Persists a successfully generated JPG export run into Firebase or local history.
 * @returns {Promise<void>}
 */
const saveCompletedRunToHistory = async () => {
    const entry = {
        title: appState.interviewDoc.name,
        method: appState.evaluation.analysisMethod,
        timestamp: formatCurrentDateDe(),
        fileType: appState.interviewDoc.fileType
    };
    await appServices.storage.saveHistoryEntry(appState.settings.baseUrl, entry);
    await refreshHistoryFromStorage();
};

/**
 * Retries JPG generation after export error modal a5.
 * @returns {Promise<void>}
 */
const retryImageExport = async () => {
    hideModalDialog();
    await confirmSelectedVariant();
};

/**
 * Triggers download of a single exported JPG page by zero-based page index.
 * @param {number} pageIndex - Zero-based index inside appState.exportResult.pages.
 * @returns {void}
 */
const triggerSingleImageDownload = (pageIndex) => {
    const pages = appState.exportResult && appState.exportResult.pages;
    if (!Array.isArray(pages) || pageIndex < 0 || pageIndex >= pages.length) { return; }
    downloadSinglePageBlob(pages[pageIndex]);
    showStatusBanner("success", `Download gestartet: ${pages[pageIndex].fileName}`);
};

/**
 * Triggers staggered downloads for every generated JPG page so browsers keep all files.
 * @returns {void}
 */
const triggerAllImagesDownload = () => {
    const pages = appState.exportResult && appState.exportResult.pages;
    if (!Array.isArray(pages) || pages.length === 0) { return; }
    for (let i = 0; i < pages.length; i++) {
        window.setTimeout(downloadSinglePageBlob.bind(null, pages[i]), i * 220);
    }
    showStatusBanner("success", `Download gestartet: ${pages.length} JPG-Dateien`);
};

/**
 * Triggers a genuine browser file download for one page JPG Blob via #pdfDownloadLink.
 * @param {Object} pageObj - Exported page object containing blob and fileName.
 * @returns {void}
 */
const downloadSinglePageBlob = (pageObj) => {
    const link = document.getElementById("pdfDownloadLink");
    if (!link || !pageObj || !pageObj.blob) { return; }
    const url = URL.createObjectURL(pageObj.blob);
    link.setAttribute("href", url);
    link.setAttribute("download", pageObj.fileName);
    link.click();
    window.setTimeout(revokeDownloadUrl.bind(null, url), 2500);
};

/**
 * Releases a temporary object URL created for Blob file downloads.
 * @param {string} url - The temporary object URL to revoke.
 * @returns {void}
 */
const revokeDownloadUrl = (url) => {
    URL.revokeObjectURL(url);
};

/**
 * Opens the browser print dialog backed by the isolated A4 print stylesheet.
 * @returns {void}
 */
const triggerPrintDialog = () => {
    hydratePrintDocumentHost();
    window.print();
};

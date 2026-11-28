/**
 * Stops DOM event propagation inside nested clickable containers.
 * @param {Event} event - The current DOM event.
 * @returns {void}
 */
const stopUiPropagation = (event) => {
    event.stopPropagation();
};

/**
 * Toggles the mobile hamburger menu (750ms X morph and right slide-in drawer).
 * @returns {void}
 */
const toggleMobileMenu = () => {
    appState.mobileMenuOpen = !appState.mobileMenuOpen;
    syncMobileMenuDom();
};

/**
 * Closes the mobile slide-in navigation drawer synchronously with its 750ms transition.
 * @returns {void}
 */
const closeMobileMenu = () => {
    if (!appState.mobileMenuOpen) { return; }
    appState.mobileMenuOpen = false;
    syncMobileMenuDom();
};

/**
 * Closes the active modal dialog when the user clicks the dimmed backdrop.
 * @param {Event} event - The click event on the modal overlay element.
 * @returns {void}
 */
const handleModalBackdropClick = (event) => {
    if (event.target === event.currentTarget) {
        hideModalDialog();
    }
};

/**
 * Switches to a target frame while preserving the last active workflow frame.
 * @param {number} frameId - Target frame index (0 through 7).
 * @returns {void}
 */
const navigateToFrame = (frameId) => {
    if (frameId === 1 || frameId === 2 || frameId === 3 || frameId === 6 || frameId === 7) { appState.lastWorkflowFrame = frameId; }
    appState.mobileMenuOpen = false;
    appState.banner = null;
    appState.activeFrame = frameId;
    renderApp();
};

/**
 * Handles state-preserving header toggles for Help (0), Settings (4), and History (5).
 * @param {number} targetFrame - The requested header view frame index.
 * @returns {Promise<void>}
 */
const toggleHeaderFrame = async (targetFrame) => {
    if (appState.activeFrame === targetFrame) {
        navigateToFrame(appState.lastWorkflowFrame);
        return;
    }
    if (targetFrame === 5) {
        await refreshHistoryFromStorage();
    }
    navigateToFrame(targetFrame);
};

/**
 * Returns directly to the last active workflow frame via brand logo or back buttons.
 * @returns {void}
 */
const returnToWorkflowFrame = () => {
    navigateToFrame(appState.lastWorkflowFrame);
};

/**
 * Displays the top status or error banner and announces it to screen readers.
 * @param {string} type - Banner category ("error", "info", or "success").
 * @param {string} message - Message string to display.
 * @returns {void}
 */
const showStatusBanner = (type, message) => {
    appState.banner = { type: type, message: message };
    renderStatusBanner();
    announceLiveStatus(message);
};

/**
 * Dismisses and hides the top status banner.
 * @returns {void}
 */
const dismissStatusBanner = () => {
    appState.banner = null;
    renderStatusBanner();
};

/**
 * Saves the hide-tutorial checkbox toggle from Frame 0.
 * @param {Event} event - The checkbox change event.
 * @returns {void}
 */
const handleTutorialCheckbox = (event) => {
    persistTutorialPreference(event.currentTarget.checked);
};

/**
 * Navigates directly from Frame 0 onboarding to Frame 4 Settings.
 * @returns {void}
 */
const openSettingsFromTutorial = () => {
    navigateToFrame(4);
};

/**
 * Dismisses the tutorial screen and opens the main upload screen (Frame 1).
 * @returns {void}
 */
const startFromTutorial = () => {
    navigateToFrame(1);
};

/**
 * Programmatically clicks a hidden file input when a dropzone is activated.
 * @param {string} inputId - DOM identifier of the hidden file input.
 * @returns {void}
 */
const triggerHiddenFileInput = (inputId) => {
    const input = document.getElementById(inputId);
    if (input) {
        input.click();
    }
};

/**
 * Enables keyboard activation (Enter or Space) on file dropzone elements.
 * @param {KeyboardEvent} event - The keyboard event fired on the dropzone.
 * @param {string} inputId - Target hidden file input DOM identifier.
 * @returns {void}
 */
const handleDropzoneKeydown = (event, inputId) => {
    if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        triggerHiddenFileInput(inputId);
    }
};

/**
 * Highlights a file dropzone with blue focus styling during drag-over.
 * @param {DragEvent} event - The dragover event.
 * @returns {void}
 */
const handleDragOver = (event) => {
    event.preventDefault();
    event.currentTarget.classList.add("is-dragover");
};

/**
 * Removes drag-over highlight styling when the pointer leaves a dropzone.
 * @param {DragEvent} event - The dragleave event.
 * @returns {void}
 */
const handleDragLeave = (event) => {
    event.currentTarget.classList.remove("is-dragover");
};

/**
 * Handles an interview file selected through the Frame 1 file picker (i1, e1).
 * @param {Event} event - The file input change event.
 * @returns {void}
 */
const handleInterviewFile = (event) => {
    const files = event.currentTarget.files;
    if (files && files.length > 0) {
        stageInterviewCandidate(files[0]);
    }
};

/**
 * Handles an interview file dropped onto the Frame 1 dropzone.
 * @param {DragEvent} event - The drop event.
 * @returns {void}
 */
const handleInterviewDrop = (event) => {
    event.preventDefault();
    event.currentTarget.classList.remove("is-dragover");
    if (event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files.length > 0) {
        stageInterviewCandidate(event.dataTransfer.files[0]);
    }
};

/**
 * Validates the chosen interview file via e1 and enables the confirm button.
 * @param {File} file - The uploaded File object.
 * @returns {void}
 */
const stageInterviewCandidate = (file) => {
    const check = appServices.parser.validateFile(file);
    if (!check.valid) {
        appState.pendingInterviewFile = null;
        showStatusBanner("error", check.message);
        renderActiveFrame();
        return;
    }
    dismissStatusBanner();
    appState.pendingInterviewFile = file;
    renderActiveFrame();
};

/**
 * Updates the Frame 2 processing stepper progress and optional error state.
 * @param {number} stepIndex - Active step index (0 through 3).
 * @param {number} errorStep - Failed step index or -1.
 * @param {string} errorMsg - Optional error explanation message.
 * @returns {void}
 */
const setStepperProgress = (stepIndex, errorStep, errorMsg) => {
    appState.stepperIndex = stepIndex;
    appState.stepperErrorStep = errorStep;
    appState.stepperErrorMessage = errorMsg;
};

/**
 * Navigates back to Frame 1 or Frame 3 after encountering a stepper error.
 * @returns {void}
 */
const returnFromStepperError = () => {
    let target = 3;
    if (appState.stepperErrorStep <= 1) {
        target = 1;
    }
    setStepperProgress(0, -1, "");
    navigateToFrame(target);
};

/**
 * Handles a reference file chosen via the Frame 3 file picker (O3).
 * @param {Event} event - The file input change event.
 * @returns {Promise<void>}
 */
const handleReferenceFile = async (event) => {
    const files = event.currentTarget.files;
    if (files && files.length > 0) {
        await addReferenceCandidate(files[0]);
    }
};

/**
 * Handles a reference file dropped onto the Frame 3 dropzone.
 * @param {DragEvent} event - The drop event.
 * @returns {Promise<void>}
 */
const handleReferenceDrop = async (event) => {
    event.preventDefault();
    event.currentTarget.classList.remove("is-dragover");
    if (event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files.length > 0) {
        await addReferenceCandidate(event.dataTransfer.files[0]);
    }
};

/**
 * Selects a saved reference slot from the Frame 3 right sidebar.
 * @param {number} index - Clicked slot index (0 through 2).
 * @returns {void}
 */
const selectReferenceSlot = (index) => {
    if (index >= 0 && index < appState.referenceSlots.length) {
        appState.selectedReferenceIndex = index;
        renderActiveFrame();
    }
};

/**
 * Opens the reference source selection modal via the Frame 3 plus button.
 * @returns {void}
 */
const openReferenceSourceModal = () => {
    appState.activeModal = "referenceSource";
    renderModalDialog(buildReferenceSourceModalHtml());
};

/**
 * Closes the source modal and shows a drag-and-drop instruction banner.
 * @returns {void}
 */
const chooseDragDropHint = () => {
    hideModalDialog();
    showStatusBanner("info", "Ziehe deine .pdf oder .md Referenz-Datei direkt in die gestrichelte Dropzone.");
};

/**
 * Closes the source modal and triggers the local reference file picker.
 * @returns {void}
 */
const chooseLocalReferenceFile = () => {
    hideModalDialog();
    triggerHiddenFileInput("referenceFileInput");
};

/**
 * Switches from the BYOK prompt modal (e3b) directly to Frame 4 Settings.
 * @returns {void}
 */
const openSettingsFromByok = () => {
    hideModalDialog();
    navigateToFrame(4);
};

/**
 * Selects the connected AI analysis method and persists it in the settings.
 * @param {string} methodName - The chosen analysis method label.
 * @returns {void}
 */
const selectAnalysisMethod = (methodName) => {
    appState.settings.analysisMethod = methodName;
    persistSettingsState();
    renderActiveFrame();
};

/**
 * Immediately wipes the Gemini API key from sessionStorage, memory, and input field.
 * @returns {void}
 */
const clearGeminiApiKey = () => {
    saveSessionApiKey("");
    const input = document.getElementById("geminiApiKeyInput");
    if (input) {
        input.value = "";
    }
    showStatusBanner("info", "Gemini API-Key wurde aus dem Arbeitsspeicher geloescht.");
};

/**
 * Switches the active layout variant preview tab (Variant 1 through 3) in Frame 6.
 * @param {number} variantIndex - Zero-based tab index.
 * @returns {void}
 */
const selectVariantTab = (variantIndex) => {
    appState.selectedVariantIndex = variantIndex;
    renderActiveFrame();
};

/**
 * Opens modal i2 to enter supplemental details for missing mandatory points.
 * @returns {void}
 */
const openSupplementModal = () => {
    if (!appState.evaluation) {
        return;
    }
    appState.activeModal = "supplement";
    renderModalDialog(buildSupplementModalHtml(appState.evaluation.missingPoints));
};

/**
 * Opens modal i3 to request content (O4) or design (O5) refinements.
 * @returns {void}
 */
const openFeedbackModal = () => {
    appState.activeModal = "feedback";
    renderModalDialog(buildFeedbackModalHtml());
};

/**
 * Cleanly aborts the active evaluation workflow in Frame 6 (decision e6 -> F).
 * @returns {void}
 */
const abortWorkflow = () => {
    resetWorkflowData();
    navigateToFrame(1);
    showStatusBanner("info", "Auswertung wurde abgebrochen.");
};

/**
 * Closes the export failure modal (a5) and returns to Frame 6 variant selection.
 * @returns {void}
 */
const goBackToVariantsFromError = () => {
    hideModalDialog();
    navigateToFrame(6);
};

/**
 * Navigates back from Frame 7 export screen to Frame 6 variant selection.
 * @returns {void}
 */
const goBackToVariants = () => {
    navigateToFrame(6);
};

/**
 * Resets runtime state and starts a new evaluation flow from Frame 1.
 * @returns {void}
 */
const startNewEvaluation = () => {
    resetWorkflowData();
    dismissStatusBanner();
    navigateToFrame(1);
};
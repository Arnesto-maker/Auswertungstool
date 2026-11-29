/**
 * Escapes dynamic UI text strictly to prevent XSS in HTML templates.
 * @param {string} value - The raw text string.
 * @returns {string} The safely escaped string.
 */
const escapeUiText = (value) => {
    return String(value || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
};

/**
 * Returns the matching icon path for a document type (pdf or md).
 * @param {string} fileType - The file type identifier ("pdf" or "md").
 * @returns {string} Relative path to the PNG icon asset.
 */
const getFileTypeIconPath = (fileType) => {
    if (fileType === "pdf") { return "assets/icons/icon-pdf.png"; }
    return "assets/icons/icon-md.png";
};

/**
 * Builds the HTML template for the top navigation bar across Frames 0 through 7.
 * @param {number} activeFrame - The index of the currently active frame.
 * @returns {string} Complete header HTML markup.
 */
const buildHeaderTemplate = (activeFrame) => {
    const settingsIcon = resolveNavIcon(activeFrame === 4, "assets/icons/icon-settings-active.png", "assets/icons/icon-settings.png");
    const historyIcon = resolveNavIcon(activeFrame === 5, "assets/icons/icon-history-active.png", "assets/icons/icon-history.png");
    const helpActive = resolveActiveClass(activeFrame === 0);
    const setActive = resolveActiveClass(activeFrame === 4);
    const histActive = resolveActiveClass(activeFrame === 5);
    const burgerOpen = resolveNavIcon(appState.mobileMenuOpen, " is-open", "");
    return `<div class="header-inner"><button type="button" class="brand-button" onclick="returnToWorkflowFrame()"><img class="brand-logo" src="assets/icons/logo-app.png" alt="Auswertungstool Logo"><span class="brand-title">Auswertungstool</span></button><nav class="header-actions" aria-label="Hauptnavigation"><button type="button" class="icon-nav-btn${helpActive}" aria-label="Live-Tutorial öffnen" onclick="toggleHeaderFrame(0)"><img class="icon-img-sm" src="assets/icons/icon-help.png" alt="Hilfe"></button><button type="button" class="icon-nav-btn${setActive}" aria-label="Einstellungen öffnen" onclick="toggleHeaderFrame(4)"><img class="icon-img-sm" src="${settingsIcon}" alt="Einstellungen"></button><button type="button" class="icon-nav-btn${histActive}" aria-label="Historie öffnen" onclick="toggleHeaderFrame(5)"><img class="icon-img-sm" src="${historyIcon}" alt="Historie"></button></nav><button id="hamburgerToggleBtn" type="button" class="hamburger-btn${burgerOpen}" aria-label="Menü öffnen" aria-expanded="${String(appState.mobileMenuOpen)}" aria-controls="mobileNavDrawer" onclick="toggleMobileMenu()"><span class="hamburger-bar hamburger-bar-top"></span><span class="hamburger-bar hamburger-bar-mid"></span><span class="hamburger-bar hamburger-bar-bot"></span></button></div>`;
};

/**
 * Selects between an active or idle string value without using a ternary operator.
 * @param {boolean} isActive - Whether the active state applies.
 * @param {string} activePath - Value returned when active.
 * @param {string} idlePath - Value returned when inactive.
 * @returns {string} The selected string value.
 */
const resolveNavIcon = (isActive, activePath, idlePath) => {
    if (isActive) { return activePath; }
    return idlePath;
};

/**
 * Returns the CSS active state class without using a ternary operator.
 * @param {boolean} isActive - Whether the element is active.
 * @returns {string} The string " is-active" or an empty string.
 */
const resolveActiveClass = (isActive) => {
    if (isActive) { return " is-active"; }
    return "";
};

/**
 * Builds the HTML template for Frame 0 (Live Tutorial onboarding card).
 * @param {boolean} hideTutorial - Current state of the hide-tutorial checkbox.
 * @returns {string} HTML markup for Frame 0.
 */
const buildFrame0Template = (hideTutorial) => {
    const checkedAttr = resolveAttr(hideTutorial, "checked");
    return `<article class="tutorial-card"><span class="pill-badge">Live-Tutorial</span><h1 class="tutorial-heading">Willkommen im Auswertungstool</h1><p class="tutorial-subtext">Die Analyse übernimmt ein eingebundenes KI-Modell (Gemini API) – BYOK: dein API-Key bleibt nur im Arbeitsspeicher dieses Tabs</p>${buildModelNoticeHtml()}<div class="tutorial-steps-row">${buildTutorialStepsHtml()}</div><div class="tutorial-footer"><label class="checkbox-label"><input type="checkbox" class="checkbox-input" ${checkedAttr} onchange="handleTutorialCheckbox(event)"><span>Nicht mehr anzeigen</span></label><div class="tutorial-action-group"><button type="button" class="btn" onclick="openSettingsFromTutorial()">Zu Settings</button><button type="button" class="btn btn-primary" onclick="startFromTutorial()">Los gehts</button></div></div></article>`;
};

/**
 * Builds the three onboarding step cards displayed inside Frame 0.
 * @returns {string} HTML markup for the three tutorial cards.
 */
const buildTutorialStepsHtml = () => {
    return `<section class="tutorial-step-card is-highlighted"><span class="step-number-chip">1</span><h2 class="tutorial-step-title">API-Key einrichten</h2><p class="tutorial-step-desc">Eigenen Gemini API-Key in den Settings eintragen – ohne eingebundenes Modell keine Analyse.</p></section><section class="tutorial-step-card"><span class="step-number-chip">2</span><h2 class="tutorial-step-title">Dateien hochladen</h2><p class="tutorial-step-desc">Interview (.pdf / .md) und Referenz-Daten per Drag &amp; Drop laden.</p></section><section class="tutorial-step-card"><span class="step-number-chip">3</span><h2 class="tutorial-step-title">JPG exportieren</h2><p class="tutorial-step-desc">Ergebnis prüfen, Layout-Variante bestätigen und 1:1 als JPG herunterladen.</p></section>`;
};

/**
 * Builds the notice explaining that no analysis is possible without a connected AI model.
 * @returns {string} HTML markup for the model notice box.
 */
const buildModelNoticeHtml = () => {
    return `<div class="tutorial-notice" role="note"><img class="icon-img-sm" src="assets/icons/icon-warning-gap.png" alt="Hinweis"><p><strong>Wichtig (BYOK &amp; Datenschutz):</strong> Ohne eigenen Gemini API-Key in den Settings ist keine Analyse möglich. Dein Key bleibt nur im flüchtigen Arbeitsspeicher dieses Tabs (nicht in localStorage/sessionStorage). Hochgeladene Texte werden an die Google Gemini API gesendet – bitte keine vertraulichen oder personenbezogenen Daten hochladen.</p></div>`;
};

/**
 * Returns a boolean HTML attribute string without using a ternary operator.
 * @param {boolean} flag - Condition deciding whether to include the attribute.
 * @param {string} attrName - Attribute name such as "checked" or "disabled".
 * @returns {string} The attribute name or an empty string.
 */
const resolveAttr = (flag, attrName) => {
    if (flag) {
        return attrName;
    }
    return "";
};

/**
 * Builds the HTML template for Frame 1 (Start and Interview file upload).
 * @param {Object|null} pendingFile - The staged interview File object or null.
 * @returns {string} HTML markup for Frame 1.
 */
const buildFrame1Template = (pendingFile) => {
    const disabledAttr = resolveAttr(!pendingFile, "disabled");
    const primaryCls = resolveNavIcon(Boolean(pendingFile), " btn-primary", "");
    const badgeHtml = buildSelectedFileBadgeHtml(pendingFile);
    return `<section class="upload-frame"><div id="interviewDropzone" class="dropzone-box" role="button" tabindex="0" aria-label="Interview-Datei hochladen" onclick="triggerHiddenFileInput('interviewFileInput')" onkeydown="handleDropzoneKeydown(event, 'interviewFileInput')" ondragover="handleDragOver(event)" ondragleave="handleDragLeave(event)" ondrop="handleInterviewDrop(event)"><img class="icon-img-lg" src="assets/icons/icon-upload.png" alt="Datei hochladen"><h1 class="dropzone-title">Drag and Drop<br>PDF / MD Data</h1><p class="dropzone-subtitle">von Interview Fall (Ausgangslage)</p>${badgeHtml}</div><input id="interviewFileInput" class="file-input-hidden" type="file" accept=".pdf,.md" onchange="handleInterviewFile(event)"><button type="button" class="btn upload-confirm-btn${primaryCls}" ${disabledAttr} onclick="confirmInterviewUpload()">Bestätigen</button></section>`;
};

/**
 * Builds a selected-file badge with a matching PDF or MD icon for a dropzone.
 * @param {Object|null} fileObj - File descriptor containing a name property.
 * @returns {string} Badge HTML markup or an empty string.
 */
const buildSelectedFileBadgeHtml = (fileObj) => {
    if (!fileObj || !fileObj.name) {
        return "";
    }
    const ext = appServices.parser.getFileExtension(fileObj.name);
    const iconPath = getFileTypeIconPath(ext);
    return `<div class="file-selected-badge"><img class="icon-img-sm" src="${iconPath}" alt="${escapeUiText(ext)} Datei"><span>${escapeUiText(fileObj.name)}</span></div>`;
};

/**
 * Builds the HTML template for Frame 2 (vertical processing stepper).
 * @param {number} currentStep - Active stepper index from 0 through 3.
 * @param {number} errorStep - Failed step index or -1 when healthy.
 * @param {string} errorMessage - Optional error explanation message.
 * @param {Object|null} errorInfo - Optional structured error code and explanation object.
 * @returns {string} HTML markup for Frame 2.
 */
const buildFrame2Template = (currentStep, errorStep, errorMessage, errorInfo) => {
    let itemsHtml = "";
    for (let i = 0; i < STEPPER_LABELS.length; i++) {
        itemsHtml += buildStepperRowHtml(i, currentStep, errorStep);
    }
    const errorBox = buildStepperErrorBoxHtml(errorStep, errorMessage, errorInfo);
    return `<section class="stepper-frame" aria-live="polite"><ol class="stepper-list">${itemsHtml}</ol>${errorBox}</section>`;
};

/**
 * Builds a single row of the processing stepper including its connector line.
 * @param {number} index - Zero-based step index.
 * @param {number} currentStep - Current active progress index.
 * @param {number} errorStep - Error step index or -1.
 * @returns {string} HTML markup for the stepper list item.
 */
const buildStepperRowHtml = (index, currentStep, errorStep) => {
    const stateCls = resolveStepperStateClass(index, currentStep, errorStep);
    const dotIcon = buildStepperDotIconHtml(index, errorStep);
    const lineHtml = buildStepperLineHtml(index, currentStep, errorStep);
    const extraIcon = resolveNavIcon(index === 2, `<img class="icon-img-sm" src="assets/icons/icon-ai-compare.png" alt="KI Abgleich">`, "");
    return `<li class="stepper-item"><div class="stepper-rail"><span class="stepper-dot ${stateCls}">${dotIcon}</span>${lineHtml}</div><div class="stepper-label-box ${stateCls}">${extraIcon}<span>${escapeUiText(STEPPER_LABELS[index])}</span></div></li>`;
};

/**
 * Resolves the CSS state class name for an individual stepper node.
 * @param {number} index - Zero-based step index.
 * @param {number} currentStep - Active step index.
 * @param {number} errorStep - Error step index.
 * @returns {string} Resolved CSS status class name.
 */
const resolveStepperStateClass = (index, currentStep, errorStep) => {
    if (errorStep === index) {
        return "is-error";
    }
    if (index < currentStep) {
        return "is-done";
    }
    if (index === currentStep) {
        return "is-active";
    }
    return "";
};

/**
 * Builds the optional error icon displayed inside a failed stepper node.
 * @param {number} index - Zero-based step index.
 * @param {number} errorStep - Failed step index.
 * @returns {string} Icon HTML markup or an empty string.
 */
const buildStepperDotIconHtml = (index, errorStep) => {
    if (errorStep === index) {
        return `<img class="icon-img-sm" src="assets/icons/icon-error.png" alt="Fehler">`;
    }
    return "";
};

/**
 * Builds the vertical connector line between consecutive stepper nodes.
 * @param {number} index - Zero-based step index.
 * @param {number} currentStep - Active step index.
 * @param {number} errorStep - Failed step index.
 * @returns {string} Connector HTML markup or empty string for the last step.
 */
const buildStepperLineHtml = (index, currentStep, errorStep) => {
    if (index >= STEPPER_LABELS.length - 1) {
        return "";
    }
    const doneCls = resolveNavIcon(index < currentStep && errorStep === -1, " is-done", "");
    return `<span class="stepper-line${doneCls}"></span>`;
};

/**
 * Builds the structured error card with code badge, explanation, and recovery actions.
 * @param {number} errorStep - Failed step index or -1.
 * @param {string} errorMessage - User-facing error explanation.
 * @param {Object|null} errorInfo - Structured error code, title, explanation, and detail.
 * @returns {string} Error action box HTML or an empty string.
 */
const buildStepperErrorBoxHtml = (errorStep, errorMessage, errorInfo) => {
    if (errorStep < 0) {
        return "";
    }
    const body = buildErrorCardBodyHtml(errorMessage, errorInfo);
    return `<div class="stepper-error-actions" role="alert">${body}<div class="stepper-error-buttons"><button type="button" class="btn" onclick="returnFromStepperError()">Zurück</button><button type="button" class="btn" onclick="openSettingsFromTutorial()">Zu Settings</button><button type="button" class="btn btn-primary" onclick="retryFromStepperError()">Erneut versuchen</button></div></div>`;
};

/**
 * Builds the inner text markup containing the error code badge, explanation, and technical detail.
 * @param {string} errorMessage - Fallback explanation string.
 * @param {Object|null} errorInfo - Structured error descriptor or null.
 * @returns {string} Inner error card HTML markup.
 */
const buildErrorCardBodyHtml = (errorMessage, errorInfo) => {
    if (!errorInfo) { return `<p class="error-card-explanation">${escapeUiText(errorMessage)}</p>`; }
    let detailHtml = "";
    if (errorInfo.detail && errorInfo.detail !== errorInfo.explanation) {
        detailHtml = `<p class="error-card-detail">Technisches Detail: ${escapeUiText(errorInfo.detail)}</p>`;
    }
    return `<span class="error-code-badge">${escapeUiText(errorInfo.code)}</span><h2 class="error-card-title">${escapeUiText(errorInfo.title)}</h2><p class="error-card-explanation">${escapeUiText(errorInfo.explanation)}</p>${detailHtml}`;
};

/**
 * Builds the HTML template for Frame 3 (reference upload and 3 saved slots).
 * @param {Array<Object>} slots - The saved reference slots list.
 * @param {number} selectedIndex - The currently selected slot index.
 * @returns {string} HTML markup for Frame 3.
 */
const buildFrame3Template = (slots, selectedIndex) => {
    const activeSlot = getSelectedSlotSafe(slots, selectedIndex);
    const disabledAttr = resolveAttr(!activeSlot, "disabled");
    const primaryCls = resolveNavIcon(Boolean(activeSlot), " btn-primary", "");
    const badgeHtml = buildSelectedFileBadgeHtml(activeSlot);
    const slotsHtml = buildSavedSlotsHtml(slots, selectedIndex);
    return `<section class="reference-layout"><div class="reference-main-col"><div id="referenceDropzone" class="dropzone-box" role="button" tabindex="0" aria-label="Referenz-Datei hochladen" onclick="triggerHiddenFileInput('referenceFileInput')" onkeydown="handleDropzoneKeydown(event, 'referenceFileInput')" ondragover="handleDragOver(event)" ondragleave="handleDragLeave(event)" ondrop="handleReferenceDrop(event)"><img class="icon-img-lg" src="assets/icons/icon-upload.png" alt="Referenz hochladen"><h1 class="dropzone-title">Drag and Drop<br>Referenz Data</h1><p class="dropzone-subtitle">PDF / MD</p>${badgeHtml}</div><input id="referenceFileInput" class="file-input-hidden" type="file" accept=".pdf,.md" onchange="handleReferenceFile(event)"><div class="reference-action-row"><button type="button" class="btn reference-confirm-btn${primaryCls}" ${disabledAttr} onclick="confirmReferenceAndEvaluate()">Bestätigen</button><button type="button" class="btn reference-plus-btn" aria-label="Weitere Referenz-Quelle wählen" onclick="openReferenceSourceModal()"><img class="icon-img-sm" src="assets/icons/icon-plus.png" alt="Quelle hinzufügen"></button></div></div><aside class="reference-sidebar" aria-label="Gespeicherte Referenzen"><h2 class="saved-heading">Saved:</h2>${slotsHtml}</aside></section>`;
};

/**
 * Safely returns the currently selected reference slot object or null.
 * @param {Array<Object>} slots - The saved reference slots list.
 * @param {number} selectedIndex - The selected zero-based index.
 * @returns {Object|null} The selected slot object or null.
 */
const getSelectedSlotSafe = (slots, selectedIndex) => {
    if (selectedIndex >= 0 && selectedIndex < slots.length) {
        return slots[selectedIndex];
    }
    return null;
};

/**
 * Renders exactly three saved-slot buttons for the Frame 3 reference sidebar.
 * @param {Array<Object>} slots - Occupied reference slots (maximum of 3).
 * @param {number} selectedIndex - Currently selected slot index.
 * @returns {string} HTML markup for all three slot buttons.
 */
const buildSavedSlotsHtml = (slots, selectedIndex) => {
    let html = "";
    for (let i = 0; i < 3; i++) {
        if (i < slots.length) {
            const selCls = resolveNavIcon(i === selectedIndex, " is-selected", "");
            const iconPath = getFileTypeIconPath(slots[i].fileType);
            html += `<button type="button" class="saved-slot-btn${selCls}" onclick="selectReferenceSlot(${i})"><span class="saved-slot-label"><img class="icon-img-sm" src="${iconPath}" alt="Referenz"><span>${escapeUiText(slots[i].name)}</span></span></button>`;
        } else {
            html += `<button type="button" class="saved-slot-btn is-empty" disabled>Slot ${i + 1}</button>`;
        }
    }
    return html;
};

/**
 * Builds the HTML template for Frame 4 (Settings with Gemini API configuration).
 * @param {Object} settings - Current application settings object.
 * @param {string} apiKey - Current session Gemini API key.
 * @returns {string} HTML markup for Frame 4.
 */
const buildFrame4Template = (settings, apiKey) => {
    const isGemini = settings.analysisMethod === "Cloud API (Gemini)";
    const geminiCls = resolveNavIcon(isGemini, " is-selected", "");
    return `<form class="panel-centered" onsubmit="handleSettingsSubmit(event)" novalidate><h1 class="panel-title">Settings</h1><div class="contact-input-parent"><label class="field-label" for="firebaseBaseUrlInput">Base URL:</label><input id="firebaseBaseUrlInput" class="text-input" type="url" placeholder="https://dein-projekt.firebasedatabase.app" value="${escapeUiText(settings.baseUrl)}" aria-invalid="false"><div id="firebaseBaseUrlInputContainerError" class="error-message" aria-live="polite"><img class="icon-img-sm" src="assets/icons/icon-error.png" alt="Fehler"><span>Bitte gültige HTTPS-Firebase-URL (.firebaseio.com oder .firebasedatabase.app) eingeben oder leer lassen.</span></div></div><div class="method-card-list"><span class="field-label">Analyse Methode:</span>${buildGeminiCardHtml(settings, apiKey, isGemini, geminiCls)}${buildModelNoticeHtml()}<div class="method-card is-disabled" aria-disabled="true"><div class="method-card-header"><span class="method-card-title">Ollama lokal (in Vorbereitung)</span><input class="method-radio" type="radio" name="analysisMethod" value="Ollama lokal" disabled></div></div></div><div class="settings-footer-row"><button type="button" class="btn" onclick="returnToWorkflowFrame()">Zurück</button><button type="submit" class="btn btn-primary">Einstellungen speichern</button></div></form>`;
};

/**
 * Builds the Gemini API settings card including key input, model, and thinking level.
 * @param {Object} settings - Current application settings.
 * @param {string} apiKey - Current session API key.
 * @param {boolean} isGemini - Whether Cloud API mode is currently selected.
 * @param {string} geminiCls - Active card CSS modifier class.
 * @returns {string} HTML markup for the Gemini configuration card.
 */
const buildGeminiCardHtml = (settings, apiKey, isGemini, geminiCls) => {
    const chk = resolveAttr(isGemini, "checked");
    const m1 = resolveAttr(settings.geminiModel === "gemini-4-hydrogen", "selected");
    const m2 = resolveAttr(settings.geminiModel === "gemini-3.5-flash-lite", "selected");
    const t1 = resolveAttr(settings.thinkingLevel === "low", "selected");
    const t2 = resolveAttr(settings.thinkingLevel === "medium", "selected");
    const t3 = resolveAttr(settings.thinkingLevel === "high", "selected");
    return `<div class="method-card${geminiCls}" onclick="selectAnalysisMethod('Cloud API (Gemini)')"><div class="method-card-header"><span class="method-card-title"><img class="icon-img-sm" src="assets/icons/icon-ai-compare.png" alt=""><span>Cloud API (Gemini)</span></span><input class="method-radio" type="radio" name="analysisMethod" value="Cloud API (Gemini)" ${chk} onchange="selectAnalysisMethod('Cloud API (Gemini)')"></div><div class="gemini-key-row" onclick="stopUiPropagation(event)"><div class="flex-grow-field"><label class="field-label" for="geminiApiKeyInput">Gemini API Key (nur RAM, nicht gespeichert):</label><input id="geminiApiKeyInput" class="text-input" type="password" autocomplete="off" placeholder="API Key hier" value=""></div><button type="button" class="btn btn-danger" onclick="clearGeminiApiKey()">Key löschen</button></div><div class="gemini-dropdown-row" onclick="stopUiPropagation(event)"><div class="flex-grow-field"><label class="field-label" for="geminiModelSelect">Modell:</label><select id="geminiModelSelect" class="select-input"><option value="gemini-4-hydrogen" ${m1}>gemini-4-hydrogen (Default, Free Tier)</option><option value="gemini-3.5-flash-lite" ${m2}>gemini-3.5-flash-lite (schnell, Free Tier)</option></select></div><div class="flex-grow-field"><label class="field-label" for="thinkingLevelSelect">Denkaufwand (thinkingLevel):</label><select id="thinkingLevelSelect" class="select-input"><option value="low" ${t1}>low</option><option value="medium" ${t2}>medium (Default)</option><option value="high" ${t3}>high</option></select></div></div></div>`;
};

/**
 * Builds the container layout for Frame 5 (evaluation history view).
 * @param {string} source - Active storage source ("firebase" or "local").
 * @returns {string} HTML markup for Frame 5.
 */
const buildFrame5Template = (source) => {
    const sourceLabel = resolveNavIcon(source === "firebase", "Firebase Primary aktiv", "Lokaler Fallback (localStorage)");
    return `<section class="panel-centered"><h1 class="panel-title">History</h1><p class="tutorial-subtext">Speicherquelle: ${sourceLabel}</p><div class="history-header-row"><span class="history-col-title">Titel</span><span class="history-col-method">Methode</span><span class="history-col-time">Zeit</span></div><div id="historyListContainer" class="history-scroll-list"></div><div class="settings-footer-row"><button type="button" class="btn" onclick="returnToWorkflowFrame()">Zurück</button></div></section>`;
};

/**
 * Builds the HTML card template for a single history row used by renderContactList.
 * @param {Object} item - The history entry item.
 * @returns {string} HTML markup for one history row card.
 */
const buildHistoryRowTemplate = (item) => {
    const iconPath = getFileTypeIconPath(item.fileType);
    return `<article class="history-row-card"><span class="history-col-title"><img class="icon-img-sm" src="${iconPath}" alt="Dateityp"><span>${escapeUiText(item.title)}</span></span><span class="history-col-method">${escapeUiText(item.method)}</span><span class="history-col-time">${escapeUiText(item.timestamp)}</span></article>`;
};

/**
 * Builds the HTML template for Frame 6 (split-screen original and layout variants).
 * @param {Object} state - Current global application state object.
 * @returns {string} HTML markup for Frame 6.
 */
const buildFrame6Template = (state) => {
    const origHtml = buildOriginalPreviewHtml(state.interviewDoc);
    const tabsHtml = buildVariantTabsHtml(state.variants, state.selectedVariantIndex);
    return `<section class="split-frame"><div class="split-panels-row"><article class="preview-panel"><h2 class="preview-panel-header">Original-Vorschau</h2><div class="original-preview-sheet">${origHtml}</div></article><article class="preview-panel"><h2 class="preview-panel-header"><img class="icon-img-sm" src="assets/icons/icon-layout-variants.png" alt=""><span>Layout-Varianten</span></h2><div class="variant-tabs-row" role="tablist">${tabsHtml}</div><iframe id="variantPreviewIframe" class="variant-preview-iframe" title="Layout-Vorschau" sandbox=""></iframe></article></div><div class="split-footer-actions"><button type="button" class="btn btn-danger" onclick="abortWorkflow()"><img class="icon-img-sm" src="assets/icons/icon-abort.png" alt=""><span>Abbrechen</span></button><button type="button" class="btn" onclick="openFeedbackModal()"><img class="icon-img-sm" src="assets/icons/icon-feedback-edit.png" alt=""><span>Nachjustieren</span></button><button type="button" class="btn btn-primary" onclick="confirmSelectedVariant()">Bestätigen</button></div></section>`;
};

/**
 * Builds the original document preview content (PDF info card or rendered Markdown HTML).
 * @param {Object|null} doc - The normalized interview document object.
 * @returns {string} HTML markup for the original preview pane.
 */
const buildOriginalPreviewHtml = (doc) => {
    if (!doc) {
        return "<p>Keine Vorschau verfügbar.</p>";
    }
    if (doc.previewImage && doc.previewImage !== "") {
        return `<img class="original-preview-image" src="${doc.previewImage}" alt="Original PDF Seite 1">`;
    }
    return doc.previewHtml || "<p>Kein Vorschauinhalt vorhanden.</p>";
};

/**
 * Builds the three layout variant pill tabs for Frame 6.
 * @param {Array<Object>} variants - Generated layout variant objects.
 * @param {number} selectedIndex - Active variant tab index.
 * @returns {string} HTML markup for all variant tab buttons.
 */
const buildVariantTabsHtml = (variants, selectedIndex) => {
    let html = "";
    for (let i = 0; i < variants.length; i++) {
        const cls = resolveActiveClass(i === selectedIndex);
        html += `<button type="button" role="tab" aria-selected="${String(i === selectedIndex)}" class="variant-tab-btn${cls}" onclick="selectVariantTab(${i})">${escapeUiText(variants[i].name)}</button>`;
    }
    return html;
};

/**
 * Builds the HTML template for Frame 7 (multi-page 1:1 JPG gallery and downloads).
 * @param {Object} exportResult - Multi-page bundle returned by ImageExporter.
 * @returns {string} HTML markup for Frame 7.
 */
const buildFrame7Template = (exportResult) => {
    const pages = (exportResult && Array.isArray(exportResult.pages) && exportResult.pages) || [];
    const count = pages.length;
    const heading = resolveNavIcon(count === 1, "1 JPG-Seite erfolgreich erstellt", `${count} JPG-Seiten erfolgreich erstellt`);
    return `<section class="export-card"><img class="icon-img-lg" src="assets/icons/icon-check-confirm.png" alt="Erfolgreich"><h1 class="panel-title">${heading}</h1><p class="export-filename">Jede thematische Seite als einzelnes JPG oder alle Seiten gesammelt herunterladen.</p><button type="button" class="btn btn-primary export-primary-btn" onclick="triggerAllImagesDownload()"><img class="icon-img-sm" src="assets/icons/icon-download-pdf.png" alt=""><span>Alle JPGs herunterladen (${count})</span></button><div class="export-pages-grid">${buildExportPageCardsHtml(pages)}</div><div class="export-secondary-row"><button type="button" class="btn" onclick="triggerPrintDialog()">Druckansicht (A4)</button><button type="button" class="btn" onclick="goBackToVariants()">Zurück zu Varianten</button><button type="button" class="btn" onclick="startNewEvaluation()">Neue Auswertung</button></div></section>`;
};

/**
 * Renders individual preview and download cards for every exported JPG page.
 * @param {Array<Object>} pages - Array of exported page JPG objects.
 * @returns {string} HTML markup for all page download cards.
 */
const buildExportPageCardsHtml = (pages) => {
    let html = "";
    for (let i = 0; i < pages.length; i++) {
        const p = pages[i];
        html += `<article class="export-page-card"><span class="export-page-title">Seite ${p.pageNum} / ${p.totalPages}: ${escapeUiText(p.pageTitle)}</span><div class="export-page-thumb-box"><img class="export-page-thumb" src="${p.dataUrl}" alt="Vorschau Seite ${p.pageNum}"></div><span class="export-filename">${escapeUiText(p.fileName)}</span><button type="button" class="btn" onclick="triggerSingleImageDownload(${i})">Seite ${p.pageNum} herunterladen</button></article>`;
    }
    return html;
};
/**
 * Clears a target container and renders a list using a classic for loop.
 * @param {string} containerId - The DOM ID of the target container.
 * @param {Array<Object>} list - The list of entries to render.
 * @param {Function} templateFn - The template function invoked per entry.
 * @returns {void}
 */
const renderContactList = (containerId, list, templateFn) => {
    const container = document.getElementById(containerId);
    if (!container) {
        return;
    }
    container.innerHTML = "";
    for (let i = 0; i < list.length; i++) {
        container.innerHTML += templateFn(list[i], i);
    }
};

/**
 * Renders the full application shell including header, banner, and active frame.
 * @returns {void}
 */
const renderApp = () => {
    renderHeader();
    renderStatusBanner();
    renderActiveFrame();
};

/**
 * Renders the top navigation bar matching the currently active frame state.
 * @returns {void}
 */
const renderHeader = () => {
    const header = document.getElementById("appHeader");
    if (header) {
        header.innerHTML = buildHeaderTemplate(appState.activeFrame);
    }
    renderMobileDrawer();
};

/**
 * Renders the mobile slide-in navigation drawer (History, Settings, Help top to bottom).
 * @returns {void}
 */
const renderMobileDrawer = () => {
    const drawer = document.getElementById("mobileNavDrawer");
    if (!drawer) {
        return;
    }
    const f = appState.activeFrame;
    const histIcon = resolveNavIcon(f === 5, "assets/icons/icon-history-active.png", "assets/icons/icon-history.png");
    const setIcon = resolveNavIcon(f === 4, "assets/icons/icon-settings-active.png", "assets/icons/icon-settings.png");
    drawer.innerHTML = `<button type="button" class="mobile-nav-item${resolveActiveClass(f === 5)}" onclick="selectMobileNavFrame(5)"><img class="icon-img-sm" src="${histIcon}" alt=""><span>History</span></button><button type="button" class="mobile-nav-item${resolveActiveClass(f === 4)}" onclick="selectMobileNavFrame(4)"><img class="icon-img-sm" src="${setIcon}" alt=""><span>Settings</span></button><button type="button" class="mobile-nav-item${resolveActiveClass(f === 0)}" onclick="selectMobileNavFrame(0)"><img class="icon-img-sm" src="assets/icons/icon-help.png" alt=""><span>Help</span></button>`;
    syncMobileMenuDom();
};

/**
 * Synchronizes the 750ms hamburger-to-X morph and slide-in drawer state in the DOM.
 * @returns {void}
 */
const syncMobileMenuDom = () => {
    const btn = document.getElementById("hamburgerToggleBtn");
    const layer = document.getElementById("mobileNavLayer");
    const open = Boolean(appState.mobileMenuOpen);
    if (btn) {
        btn.classList.toggle("is-open", open);
        btn.setAttribute("aria-expanded", String(open));
        btn.setAttribute("aria-label", resolveNavIcon(open, "Menue schliessen", "Menue oeffnen"));
    }
    if (layer) {
        layer.classList.toggle("is-open", open);
        layer.setAttribute("aria-hidden", String(!open));
    }
};

/**
 * Renders or hides the top status and error banner safely against XSS.
 * @returns {void}
 */
const renderStatusBanner = () => {
    const host = document.getElementById("statusBannerHost");
    if (!host) {
        return;
    }
    if (!appState.banner) {
        host.classList.add("is-hidden");
        host.innerHTML = "";
        return;
    }
    applyBannerClasses(host, appState.banner.type);
    host.innerHTML = buildStatusBannerMarkup(appState.banner.type);
    setBannerTextSafely(appState.banner.message);
};

/**
 * Applies semantic visual state classes to the status banner container.
 * @param {HTMLElement} host - The status banner container element.
 * @param {string} type - The banner type ("error", "info", or "success").
 * @returns {void}
 */
const applyBannerClasses = (host, type) => {
    host.classList.remove("is-hidden", "is-info", "is-success");
    if (type === "info") {
        host.classList.add("is-info");
    }
    if (type === "success") {
        host.classList.add("is-success");
    }
};

/**
 * Builds the static shell HTML of the status banner with the matching PNG icon.
 * @param {string} type - The banner type identifier.
 * @returns {string} HTML shell markup for the banner.
 */
const buildStatusBannerMarkup = (type) => {
    let iconPath = "assets/icons/icon-error.png";
    if (type === "success") {
        iconPath = "assets/icons/icon-check-confirm.png";
    }
    if (type === "info") {
        iconPath = "assets/icons/icon-help.png";
    }
    return `<div class="status-banner-content"><img class="icon-img-sm" src="${iconPath}" alt="Status"><span id="statusBannerText"></span></div><button type="button" class="btn" onclick="dismissStatusBanner()">Schliessen</button>`;
};

/**
 * Writes the dynamic banner message text safely into the DOM via innerText.
 * @param {string} message - The user-facing message text.
 * @returns {void}
 */
const setBannerTextSafely = (message) => {
    const textEl = document.getElementById("statusBannerText");
    if (textEl) {
        textEl.innerText = String(message || "");
    }
};

/**
 * Renders the currently active frame (0 through 7) inside the main stage container.
 * @returns {void}
 */
const renderActiveFrame = () => {
    const stage = document.getElementById("frameStage");
    if (!stage) {
        return;
    }
    stage.innerHTML = selectFrameMarkup(appState.activeFrame);
    runPostFrameHydration(appState.activeFrame);
};

/**
 * Selects the HTML template string for the requested frame index.
 * @param {number} frameId - The active frame index (0 through 7).
 * @returns {string} Generated frame HTML string.
 */
const selectFrameMarkup = (frameId) => {
    if (frameId === 0) {
        return buildFrame0Template(appState.hideTutorial);
    }
    if (frameId === 1) {
        return buildFrame1Template(appState.pendingInterviewFile);
    }
    if (frameId === 2) {
        return buildFrame2Template(appState.stepperIndex, appState.stepperErrorStep, appState.stepperErrorMessage);
    }
    return selectUpperFrameMarkup(frameId);
};

/**
 * Selects the HTML template string for Frames 3 through 7.
 * @param {number} frameId - The active frame index (3 through 7).
 * @returns {string} Generated frame HTML string.
 */
const selectUpperFrameMarkup = (frameId) => {
    if (frameId === 3) {
        return buildFrame3Template(appState.referenceSlots, appState.selectedReferenceIndex);
    }
    if (frameId === 4) {
        return buildFrame4Template(appState.settings, appState.apiKey);
    }
    if (frameId === 5) {
        return buildFrame5Template(appState.historySource);
    }
    return selectFinalFrameMarkup(frameId);
};

/**
 * Selects the HTML template string for Frame 6 or Frame 7.
 * @param {number} frameId - The active frame index (6 or 7).
 * @returns {string} Generated frame HTML string.
 */
const selectFinalFrameMarkup = (frameId) => {
    if (frameId === 6) {
        return buildFrame6Template(appState);
    }
    return buildFrame7Template(appState.exportResult);
};

/**
 * Runs post-render DOM hydration steps required by Frames 4, 5, 6, and 7.
 * @param {number} frameId - The newly rendered frame index.
 * @returns {void}
 */
const runPostFrameHydration = (frameId) => {
    if (frameId === 4) { hydrateSettingsApiKeyField(); }
    if (frameId === 5) { renderHistoryListView(); }
    if (frameId === 6) { hydrateVariantIframe("variantPreviewIframe"); }
    if (frameId === 7) {
        hydrateVariantIframe("exportMiniIframe");
        hydratePrintDocumentHost();
    }
};

/**
 * Sets the volatile API key on the input property without exposing it as an HTML attribute.
 * @returns {void}
 */
const hydrateSettingsApiKeyField = () => {
    const input = document.getElementById("geminiApiKeyInput");
    if (input) {
        input.value = appState.apiKey;
    }
};

/**
 * Renders the history list via the shared basis-code helper renderContactList.
 * @returns {void}
 */
const renderHistoryListView = () => {
    if (appState.historyItems.length === 0) {
        const container = document.getElementById("historyListContainer");
        if (container) {
            container.innerHTML = `<p class="tutorial-subtext">Noch keine Auswertungen gespeichert.</p>`;
        }
        return;
    }
    renderContactList("historyListContainer", appState.historyItems, buildHistoryRowTemplate);
};

/**
 * Populates a sandboxed preview iframe safely with the active variant srcdoc.
 * @param {string} iframeId - The DOM ID of the target iframe element.
 * @returns {void}
 */
const hydrateVariantIframe = (iframeId) => {
    const iframe = document.getElementById(iframeId);
    const variant = appState.variants[appState.selectedVariantIndex];
    if (!iframe || !variant) {
        return;
    }
    iframe.setAttribute("srcdoc", variant.srcdoc);
};

/**
 * Populates the hidden A4 print container styled by css/print-a4.css.
 * @returns {void}
 */
const hydratePrintDocumentHost = () => {
    const host = document.getElementById("printDocumentHost");
    if (!host || !appState.evaluation) {
        return;
    }
    host.innerHTML = appServices.variantBuilder.buildPrintHostHtml(appState.evaluation);
};

/**
 * Injects modal markup into the centered dialog and moves keyboard focus inside.
 * @param {string} modalHtml - Prepared HTML markup for the modal body.
 * @returns {void}
 */
const renderModalDialog = (modalHtml) => {
    const overlay = document.getElementById("modalOverlay");
    const dialog = document.getElementById("modalDialog");
    if (!overlay || !dialog) {
        return;
    }
    dialog.innerHTML = modalHtml;
    overlay.classList.remove("is-hidden");
    const firstBtn = dialog.querySelector("button, input, textarea");
    if (firstBtn) {
        firstBtn.focus();
    }
};

/**
 * Closes and clears the currently open modal overlay cleanly.
 * @returns {void}
 */
const hideModalDialog = () => {
    const overlay = document.getElementById("modalOverlay");
    const dialog = document.getElementById("modalDialog");
    if (!overlay || !dialog) {
        return;
    }
    overlay.classList.add("is-hidden");
    dialog.innerHTML = "";
    appState.activeModal = "";
};

/**
 * Announces status updates to screen readers via the ARIA live region.
 * @param {string} message - Accessible status announcement string.
 * @returns {void}
 */
const announceLiveStatus = (message) => {
    const live = document.getElementById("appLiveRegion");
    if (live) {
        live.innerText = String(message || "");
    }
};

/**
 * Builds modal HTML for decision e3b (BYOK missing API key pre-flight check).
 * @returns {string} HTML markup for the BYOK modal dialog.
 */
const buildByokModalHtml = () => {
    return `<div class="modal-header"><div class="modal-title-group"><img class="icon-img-sm" src="assets/icons/icon-ai-compare.png" alt="BYOK"><h2 id="modalTitle">Kein KI-Modell eingebunden</h2></div></div><p class="tutorial-subtext">Ohne eingebundenes KI-Modell ist keine Analyse moeglich. Bitte trage deinen Gemini API-Key in den Settings ein – er bleibt nur im Arbeitsspeicher dieses Browser-Tabs.</p><div class="modal-actions"><button type="button" class="btn" onclick="hideModalDialog()">Abbrechen</button><button type="button" class="btn btn-primary" onclick="openSettingsFromByok()">API-Key in Settings eintragen</button></div>`;
};

/**
 * Builds modal HTML for input i2 (supplementing missing mandatory points).
 * @param {Array<string>} missingPoints - List of missing mandatory criteria.
 * @returns {string} HTML markup for the supplement modal dialog.
 */
const buildSupplementModalHtml = (missingPoints) => {
    let listHtml = "";
    for (let i = 0; i < missingPoints.length; i++) {
        listHtml += `<li>${escapeUiText(missingPoints[i])}</li>`;
    }
    return `<form onsubmit="handleSupplementSubmit(event)" novalidate><div class="modal-header"><div class="modal-title-group"><img class="icon-img-sm" src="assets/icons/icon-warning-gap.png" alt="Luecken"><h2 id="modalTitle">Fehlende Pflichtpunkte ergaenzen</h2></div></div><ul class="modal-list">${listHtml}</ul><div class="contact-input-parent"><label class="field-label" for="supplementTextInput">Ergaenzende Angaben fuer das Interview:</label><textarea id="supplementTextInput" class="textarea-input" placeholder="Z. B. Kosten- & Aufwandschaetzung: 4 Wochen Umsetzung, 180 EUR/Monat Betrieb." aria-invalid="false"></textarea><div id="supplementTextInputContainerError" class="error-message" aria-live="polite"><span>Bitte mindestens 3 Zeichen eingeben.</span></div></div><div class="modal-actions"><button type="button" class="btn" onclick="hideModalDialog()">Abbrechen</button><button type="submit" class="btn btn-primary">Uebernehmen &amp; neu auswerten</button></div></form>`;
};

/**
 * Builds modal HTML for input i3 (refining content or layout design).
 * @returns {string} HTML markup for the refinement feedback modal dialog.
 */
const buildFeedbackModalHtml = () => {
    return `<form onsubmit="handleFeedbackSubmit(event)" novalidate><div class="modal-header"><div class="modal-title-group"><img class="icon-img-sm" src="assets/icons/icon-feedback-edit.png" alt="Nachjustieren"><h2 id="modalTitle">Auswertung nachjustieren</h2></div></div><div class="gemini-dropdown-row"><label class="checkbox-label"><input class="method-radio" type="radio" name="feedbackTarget" value="Inhalt" checked><span>Ziel: Inhalt (O4)</span></label><label class="checkbox-label"><input class="method-radio" type="radio" name="feedbackTarget" value="Design"><span>Ziel: Design (O5)</span></label></div><div class="contact-input-parent"><label class="field-label" for="feedbackTextInput">Konkretes Feedback:</label><textarea id="feedbackTextInput" class="textarea-input" placeholder="Z. B. Bitte kompakter darstellen oder staerker auf KPI fokussieren." aria-invalid="false"></textarea><div id="feedbackTextInputContainerError" class="error-message" aria-live="polite"><span>Bitte mindestens 3 Zeichen Feedback eingeben.</span></div></div><div class="modal-actions"><button type="button" class="btn" onclick="hideModalDialog()">Abbrechen</button><button type="submit" class="btn btn-primary">Nachjustieren starten</button></div></form>`;
};

/**
 * Builds modal HTML for the Frame 3 plus button (reference source picker).
 * @returns {string} HTML markup for the reference source modal dialog.
 */
const buildReferenceSourceModalHtml = () => {
    return `<div class="modal-header"><div class="modal-title-group"><img class="icon-img-sm" src="assets/icons/icon-plus.png" alt="Quelle"><h2 id="modalTitle">Referenz-Quelle waehlen</h2></div></div><p class="tutorial-subtext">Bis zu 3 Referenzen koennen gleichzeitig in den Saved-Slots vorgehalten werden.</p><div class="modal-actions"><button type="button" class="btn" onclick="chooseDragDropHint()">Drag &amp; Drop</button><button type="button" class="btn" onclick="chooseLocalReferenceFile()">Vom Rechner</button><button type="button" class="btn btn-primary" onclick="loadReferencesFromFirebaseModal()">Von Firebase Historie</button><button type="button" class="btn" onclick="hideModalDialog()">Schliessen</button></div>`;
};

/**
 * Builds the error modal HTML for a5 (PDF export failure with retry action).
 * @param {string} message - Error description shown to the user.
 * @returns {string} HTML markup for the export error modal dialog.
 */
const buildExportErrorModalHtml = (message) => {
    return `<div class="modal-header"><div class="modal-title-group"><img class="icon-img-sm" src="assets/icons/icon-error.png" alt="Fehler"><h2 id="modalTitle">PDF-Erzeugung fehlgeschlagen</h2></div></div><p class="tutorial-subtext">${escapeUiText(message)}</p><div class="modal-actions"><button type="button" class="btn" onclick="goBackToVariantsFromError()">Zurueck zu Varianten</button><button type="button" class="btn btn-primary" onclick="retryPdfExport()">Erneut versuchen</button></div>`;
};
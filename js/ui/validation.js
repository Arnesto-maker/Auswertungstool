/**
 * Validates a person name against the fixed Arnesto regex pattern.
 * @param {string} value - The input string to validate.
 * @returns {boolean} True when the name matches, otherwise false.
 */
const isValidName = (value) => {
    const pattern = /^[a-zA-ZäöüÄÖÜß\s'-]{2,80}$/;
    return pattern.test(value.trim());
};

/**
 * Validates an email address against the fixed Arnesto regex pattern.
 * @param {string} value - The email string to validate.
 * @returns {boolean} True when the email format is valid, otherwise false.
 */
const isValidEmail = (value) => {
    const pattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    return pattern.test(value.trim());
};

/**
 * Validates a phone number against the fixed Arnesto regex pattern.
 * @param {string} value - The phone number string to validate.
 * @returns {boolean} True when the phone number format is valid, otherwise false.
 */
const isValidPhone = (value) => {
    const pattern = /^[+]?[0-9\s/-]{6,25}$/;
    return pattern.test(value.trim());
};

/**
 * Strictly validates an optional Firebase Realtime Database HTTPS URL.
 * @param {string} value - The entered Firebase URL (empty string is allowed).
 * @returns {boolean} True when empty or matching an allowed Firebase HTTPS domain.
 */
const isValidFirebaseUrl = (value) => {
    const cleaned = value.trim();
    if (cleaned === "") {
        return true;
    }
    const pattern = /^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)*\.(firebaseio\.com|firebasedatabase\.app)\/?$/;
    return pattern.test(cleaned);
};

/**
 * Checks whether a required feedback text field contains at least 3 readable characters.
 * @param {string} value - The text input value to inspect.
 * @returns {boolean} True when trimmed text length is at least 3, otherwise false.
 */
const isValidFeedbackText = (value) => {
    return value.trim().length >= 3;
};

/**
 * Builds a normalized validation result object for a single form field.
 * @param {string} id - The DOM identifier of the input element.
 * @param {boolean} checkvalue - The boolean validation result.
 * @returns {Object} Validation entry containing id and checkvalue.
 */
const setObjectValidation = (id, checkvalue) => {
    return { id: id, checkvalue: checkvalue };
};

/**
 * Safely reads the current value of a DOM input element without a ternary operator.
 * @param {string} id - The DOM identifier of the input element.
 * @returns {string} The current element value or an empty string.
 */
const getElementValueSafe = (id) => {
    const element = document.getElementById(id);
    if (!element) {
        return "";
    }
    return element.value;
};

/**
 * Collects validation results for an ordered list of field specifications.
 * @param {Array<Object>} fieldSpecs - Array of objects containing id and validator.
 * @returns {Array<Object>} Collected array of validation result objects.
 */
const setContactInputsValidationArray = (fieldSpecs) => {
    const results = [];
    for (let i = 0; i < fieldSpecs.length; i++) {
        const value = getElementValueSafe(fieldSpecs[i].id);
        const isValid = fieldSpecs[i].validator(value);
        results.push(setObjectValidation(fieldSpecs[i].id, isValid));
    }
    return results;
};

/**
 * Extracts failed field identifiers from the collected validation array.
 * @param {Array<Object>} validationArray - The array of field validation results.
 * @returns {boolean|Array<string>} True if all fields passed, otherwise failed element IDs.
 */
const getValidationValue = (validationArray) => {
    const failedIds = [];
    for (let i = 0; i < validationArray.length; i++) {
        if (!validationArray[i].checkvalue) {
            failedIds.push(validationArray[i].id);
        }
    }
    if (failedIds.length === 0) {
        return true;
    }
    return failedIds;
};

/**
 * Reads trimmed values for all specified field IDs after validation succeeds.
 * @param {Array<Object>} fieldSpecs - Array of objects containing field id.
 * @returns {Object} Key-value map of trimmed field strings.
 */
const getAllValue = (fieldSpecs) => {
    const values = {};
    for (let i = 0; i < fieldSpecs.length; i++) {
        const id = fieldSpecs[i].id;
        values[id] = getElementValueSafe(id).trim();
    }
    return values;
};

/**
 * Clears previous validation error states and ARIA flags before re-validating.
 * @param {Array<Object>} fieldSpecs - The field specifications to reset.
 * @returns {void}
 */
const clearValidationMarks = (fieldSpecs) => {
    for (let i = 0; i < fieldSpecs.length; i++) {
        const input = document.getElementById(fieldSpecs[i].id);
        if (input) {
            input.setAttribute("aria-invalid", "false");
            const parent = input.closest(".contact-input-parent");
            if (parent) {
                parent.classList.remove("error-message-activated");
            }
        }
    }
};

/**
 * Highlights invalid input containers visually and updates ARIA error attributes.
 * @param {Array<string>} failedIds - DOM identifiers of fields that failed validation.
 * @returns {void}
 */
const markFalsevalue = (failedIds) => {
    for (let i = 0; i < failedIds.length; i++) {
        const input = document.getElementById(failedIds[i]);
        if (input) {
            input.setAttribute("aria-invalid", "true");
            const parent = input.closest(".contact-input-parent");
            if (parent) {
                parent.classList.add("error-message-activated");
            }
        }
    }
};

/**
 * Runs the complete form validation pipeline and invokes the matching callback.
 * @param {Array<Object>} fieldSpecs - The field specifications to validate.
 * @param {Function} onSuccess - Callback invoked with all values when valid.
 * @param {Function} onError - Callback invoked with failed IDs on error.
 * @returns {void}
 */
const initValidation = (fieldSpecs, onSuccess, onError) => {
    clearValidationMarks(fieldSpecs);
    const validationArray = setContactInputsValidationArray(fieldSpecs);
    const checkResult = getValidationValue(validationArray);
    if (checkResult === true) {
        onSuccess(getAllValue(fieldSpecs));
        return;
    }
    markFalsevalue(checkResult);
    onError(checkResult);
};

/**
 * Validates and submits Frame 4 settings through initValidation.
 * @param {Event} event - The submit event of the settings form.
 * @returns {void}
 */
const handleSettingsSubmit = (event) => {
    event.preventDefault();
    const specs = [{ id: "firebaseBaseUrlInput", validator: isValidFirebaseUrl }];
    initValidation(specs, applyValidatedSettings, handleSettingsValidationError);
};

/**
 * Applies validated settings values and refreshes history from configured storage.
 * @param {Object} values - The validated form values returned by getAllValue.
 * @returns {Promise<void>}
 */
const applyValidatedSettings = async (values) => {
    appState.settings.baseUrl = values.firebaseBaseUrlInput;
    appState.settings.geminiModel = getElementValueSafe("geminiModelSelect") || "gemini-4-hydrogen";
    appState.settings.thinkingLevel = getElementValueSafe("thinkingLevelSelect") || "medium";
    saveSessionApiKey(getElementValueSafe("geminiApiKeyInput"));
    persistSettingsState();
    await refreshHistoryFromStorage();
    showStatusBanner("success", "Einstellungen gespeichert.");
};

/**
 * Announces settings validation errors accessibly via the top status banner.
 * @returns {void}
 */
const handleSettingsValidationError = () => {
    showStatusBanner("error", "Bitte pruefe die Firebase Base URL.");
};

/**
 * Validates and submits supplemental interview text from modal i2.
 * @param {Event} event - The submit event of the supplement modal form.
 * @returns {void}
 */
const handleSupplementSubmit = (event) => {
    event.preventDefault();
    const specs = [{ id: "supplementTextInput", validator: isValidFeedbackText }];
    initValidation(specs, applySupplementText, handleModalValidationError);
};

/**
 * Validates the refinement feedback form i3 through initValidation.
 * @param {Event} event - The submit event of the feedback modal form.
 * @returns {void}
 */
const handleFeedbackSubmit = (event) => {
    event.preventDefault();
    const specs = [{ id: "feedbackTextInput", validator: isValidFeedbackText }];
    initValidation(specs, applyFeedbackChanges, handleModalValidationError);
};

/**
 * Announces missing modal form text through the ARIA live region.
 * @returns {void}
 */
const handleModalValidationError = () => {
    announceLiveStatus("Bitte gueltigen Text im Formular eingeben.");
};
/**
 * Manages history and reference slot storage with Firebase primary and localStorage fallback.
 */
class HistoryStorage {
    /**
     * Initializes local fallback storage keys and the maximum reference slot limit.
     * @param {string} historyKey - The localStorage key for history entries.
     * @param {string} referencesKey - The localStorage key for saved reference slots.
     */
    constructor(historyKey, referencesKey) {
        this.historyKey = historyKey;
        this.referencesKey = referencesKey;
        this.maxReferenceSlots = 3;
    }

    /**
     * Builds the HTTP fetch configuration for a Firebase POST request.
     * @param {Object} data - The payload object to store.
     * @returns {Object} The fetch configuration object for POST.
     */
    postMethode(data) {
        return { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) };
    }

    /**
     * Builds the HTTP fetch configuration for a Firebase PUT request.
     * @param {Object} data - The payload object to update.
     * @returns {Object} The fetch configuration object for PUT.
     */
    putMethode(data) {
        return { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) };
    }

    /**
     * Builds the HTTP fetch configuration for a Firebase DELETE request.
     * @returns {Object} The fetch configuration object for DELETE.
     */
    deleteMethode() {
        return { method: "DELETE", headers: { "Content-Type": "application/json" } };
    }

    /**
     * Asynchronously fetches a JSON dataset from the Firebase Realtime Database.
     * @param {string} baseUrl - The validated Firebase base URL.
     * @param {string} path - The target database node path.
     * @returns {Promise<Object|null>} The parsed JSON object or null.
     */
    async getLibraryForFirebaseInit(baseUrl, path) {
        const res = await fetch(`${this.normalizeBaseUrl(baseUrl)}/${path}.json`);
        if (!res.ok) {
            throw new Error(`Firebase GET fehlgeschlagen: ${res.status}`);
        }
        return await res.json();
    }

    /**
     * Initializes or overwrites a database path in Firebase via PUT.
     * @param {string} baseUrl - The validated Firebase base URL.
     * @param {string} path - The target database node path.
     * @param {Object} data - The initial data payload to persist.
     * @returns {Promise<Object>} The Firebase JSON response.
     */
    async setLibraryForFirebaseInit(baseUrl, path, data) {
        const res = await fetch(`${this.normalizeBaseUrl(baseUrl)}/${path}.json`, this.putMethode(data));
        if (!res.ok) {
            throw new Error(`Firebase INIT fehlgeschlagen: ${res.status}`);
        }
        return await res.json();
    }

    /**
     * Creates a new record in Firebase via POST.
     * @param {string} baseUrl - The validated Firebase base URL.
     * @param {string} path - The target collection path.
     * @param {Object} data - The record payload to store.
     * @returns {Promise<Object>} The response object containing the generated Firebase ID.
     */
    async postContactDataToFireBase(baseUrl, path, data) {
        const res = await fetch(`${this.normalizeBaseUrl(baseUrl)}/${path}.json`, this.postMethode(data));
        if (!res.ok) {
            throw new Error(`Firebase POST fehlgeschlagen: ${res.status}`);
        }
        return await res.json();
    }

    /**
     * Updates an existing Firebase record by ID via PUT.
     * @param {string} baseUrl - The validated Firebase base URL.
     * @param {string} path - The target collection path.
     * @param {string} id - The unique Firebase record identifier.
     * @param {Object} data - The updated record payload.
     * @returns {Promise<Object>} The updated JSON object.
     */
    async putContactDataToFireBase(baseUrl, path, id, data) {
        const res = await fetch(`${this.normalizeBaseUrl(baseUrl)}/${path}/${encodeURIComponent(id)}.json`, this.putMethode(data));
        if (!res.ok) {
            throw new Error(`Firebase PUT fehlgeschlagen: ${res.status}`);
        }
        return await res.json();
    }

    /**
     * Deletes an existing Firebase record by ID via DELETE.
     * @param {string} baseUrl - The validated Firebase base URL.
     * @param {string} path - The target collection path.
     * @param {string} id - The unique Firebase record identifier.
     * @returns {Promise<Object|null>} The Firebase deletion response.
     */
    async deleteContactDataFromFireBase(baseUrl, path, id) {
        const res = await fetch(`${this.normalizeBaseUrl(baseUrl)}/${path}/${encodeURIComponent(id)}.json`, this.deleteMethode());
        if (!res.ok) {
            throw new Error(`Firebase DELETE fehlgeschlagen: ${res.status}`);
        }
        return await res.json();
    }

    /**
     * Transforms a raw Firebase record into a normalized list item structure.
     * @param {string} id - The Firebase entry identifier.
     * @param {Object} entry - The stored entry object.
     * @returns {Object} The normalized object for sorting and display.
     */
    setPreludeContactArrayStructure(id, entry) {
        return { id: id, title: entry.title || "", method: entry.method || "", timestamp: entry.timestamp || "", fileType: entry.fileType || "md" };
    }

    /**
     * Compares two normalized list items alphabetically by title.
     * @param {Object} leftItem - The left list entry.
     * @param {Object} rightItem - The right list entry.
     * @returns {number} Locale comparison order for Array.prototype.sort.
     */
    compareEntriesByTitle(leftItem, rightItem) {
        return leftItem.title.localeCompare(rightItem.title);
    }

    /**
     * Cleans raw Firebase data, removes position keys, and sorts items alphabetically by title.
     * @param {Object} rawData - The raw Firebase response object.
     * @returns {Array<Object>} The cleaned and sorted array of normalized items.
     */
    getPreldudeContactArray(rawData) {
        const result = [];
        if (!rawData) {
            return result;
        }
        const keys = Object.keys(rawData);
        for (let i = 0; i < keys.length; i++) {
            if (keys[i] !== "position" && rawData[keys[i]]) {
                result.push(this.setPreludeContactArrayStructure(keys[i], rawData[keys[i]]));
            }
        }
        result.sort(this.compareEntriesByTitle);
        return result;
    }

    /**
     * Enriches a sorted item list with alphabetical initial-letter section headers.
     * @param {Array<Object>} sortedList - The alphabetically sorted item list.
     * @returns {Array<Object>} The grouped list including section header entries.
     */
    getContactsArray(sortedList) {
        const grouped = [];
        let currentLetter = "";
        for (let i = 0; i < sortedList.length; i++) {
            const firstChar = sortedList[i].title.charAt(0).toUpperCase();
            if (firstChar !== currentLetter) {
                currentLetter = firstChar;
                grouped.push({ type: "header", letter: currentLetter });
            }
            grouped.push({ type: "item", payload: sortedList[i] });
        }
        return grouped;
    }

    /**
     * Trims whitespace and trailing slashes from a Firebase base URL.
     * @param {string} baseUrl - The raw Firebase base URL.
     * @returns {string} The normalized base URL string.
     */
    normalizeBaseUrl(baseUrl) {
        return String(baseUrl || "").trim().replace(/\/+$/, "");
    }

    /**
     * Safely reads a JSON array stored in browser localStorage.
     * @param {string} storageKey - The localStorage key to read.
     * @returns {Array<Object>} The parsed array or an empty array on failure.
     */
    readLocalList(storageKey) {
        try {
            const raw = window.localStorage.getItem(storageKey);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed)) {
                    return parsed;
                }
            }
        } catch (error) {
            return [];
        }
        return [];
    }

    /**
     * Safely persists a JSON array into browser localStorage.
     * @param {string} storageKey - The target localStorage key.
     * @param {Array<Object>} list - The array to serialize and save.
     * @returns {boolean} True on success, otherwise false.
     */
    writeLocalList(storageKey, list) {
        try {
            window.localStorage.setItem(storageKey, JSON.stringify(list));
            return true;
        } catch (error) {
            return false;
        }
    }

    /**
     * Loads history items primarily from Firebase or falls back to localStorage.
     * @param {string} baseUrl - The configured Firebase base URL.
     * @returns {Promise<Object>} Result object with items array and active source.
     */
    async loadHistory(baseUrl) {
        if (this.normalizeBaseUrl(baseUrl) !== "") {
            try {
                const items = this.getPreldudeContactArray(await this.getLibraryForFirebaseInit(baseUrl, "history"));
                this.writeLocalList(this.historyKey, items);
                return { items: items, source: "firebase" };
            } catch (error) {
                return { items: this.readLocalList(this.historyKey), source: "local" };
            }
        }
        return { items: this.readLocalList(this.historyKey), source: "local" };
    }

    /**
     * Saves a new evaluation run into Firebase and updates the local fallback list.
     * @param {string} baseUrl - The configured Firebase base URL.
     * @param {Object} entry - The new history entry payload.
     * @returns {Promise<Object>} Result containing the stored entry and source label.
     */
    async saveHistoryEntry(baseUrl, entry) {
        const remote = await this.tryPostRemoteHistory(baseUrl, entry);
        const stored = this.prependLocalHistory(remote.id, entry);
        return { entry: stored, source: remote.source };
    }

    /**
     * Attempts to post a history record to Firebase and returns its ID and storage source.
     * @param {string} baseUrl - The configured Firebase base URL.
     * @param {Object} entry - The new history entry payload.
     * @returns {Promise<Object>} Object containing id and source.
     */
    async tryPostRemoteHistory(baseUrl, entry) {
        const fallback = { id: `local_${Date.now()}`, source: "local" };
        if (this.normalizeBaseUrl(baseUrl) === "") { return fallback; }
        try {
            const res = await this.postContactDataToFireBase(baseUrl, "history", entry);
            if (res && res.name) { return { id: res.name, source: "firebase" }; }
        } catch (error) {
            return fallback;
        }
        return fallback;
    }

    /**
     * Prepends a normalized entry to the local history list capped at 50 entries.
     * @param {string} id - The assigned entry identifier.
     * @param {Object} entry - The history entry data.
     * @returns {Object} The normalized saved history item.
     */
    prependLocalHistory(id, entry) {
        const normalized = this.setPreludeContactArrayStructure(id, entry);
        const list = this.readLocalList(this.historyKey);
        const nextList = [normalized];
        for (let i = 0; i < list.length && i < 49; i++) {
            nextList.push(list[i]);
        }
        this.writeLocalList(this.historyKey, nextList);
        return normalized;
    }

    /**
     * Converts raw Firebase reference data into an array capped at three slots.
     * @param {Object} rawData - The raw Firebase response for references.
     * @returns {Array<Object>} List of normalized reference slot objects.
     */
    extractReferenceList(rawData) {
        const list = [];
        if (!rawData) {
            return list;
        }
        const keys = Object.keys(rawData);
        for (let i = 0; i < keys.length && list.length < this.maxReferenceSlots; i++) {
            const item = rawData[keys[i]];
            if (keys[i] !== "position" && item && item.name) {
                list.push({ id: keys[i], name: item.name, fileType: item.fileType || "md", content: item.content || "", pdfBase64: item.pdfBase64 || "", savedAt: item.savedAt || "" });
            }
        }
        return list;
    }

    /**
     * Loads saved reference slots primarily from Firebase or falls back to localStorage.
     * @param {string} baseUrl - The configured Firebase base URL.
     * @returns {Promise<Object>} Object containing slots array and source label.
     */
    async loadReferences(baseUrl) {
        if (this.normalizeBaseUrl(baseUrl) !== "") {
            try {
                const slots = this.extractReferenceList(await this.getLibraryForFirebaseInit(baseUrl, "references"));
                this.writeLocalList(this.referencesKey, slots);
                return { slots: slots, source: "firebase" };
            } catch (error) {
                return { slots: this.readLocalList(this.referencesKey), source: "local" };
            }
        }
        return { slots: this.readLocalList(this.referencesKey), source: "local" };
    }

    /**
     * Saves a reference file while strictly enforcing the 3-slot storage limit.
     * @param {string} baseUrl - The configured Firebase base URL.
     * @param {Object} slotData - The new reference record (name, fileType, content).
     * @param {Array<Object>} currentSlots - The currently occupied reference slots.
     * @returns {Promise<Object>} Result containing ok, slots, selectedIndex, and reason.
     */
    async saveReferenceSlot(baseUrl, slotData, currentSlots) {
        const idx = this.findReferenceIndexByName(currentSlots, slotData.name);
        if (idx === -1 && currentSlots.length >= this.maxReferenceSlots) {
            return { ok: false, slots: currentSlots, selectedIndex: -1, reason: "MAX_SLOTS" };
        }
        let slotId = `ref_${Date.now()}_${currentSlots.length + 1}`;
        if (idx >= 0 && currentSlots[idx].id) { slotId = currentSlots[idx].id; }
        const record = { id: slotId, name: slotData.name, fileType: slotData.fileType || "md", content: slotData.content || "", pdfBase64: slotData.pdfBase64 || "", savedAt: slotData.savedAt || "" };
        const updated = this.upsertReferenceInArray(currentSlots, idx, record);
        this.writeLocalList(this.referencesKey, updated.slots);
        await this.syncReferenceToFirebase(baseUrl, record);
        return { ok: true, slots: updated.slots, selectedIndex: updated.index, reason: "" };
    }

    /**
     * Finds the index of an existing reference slot by case-insensitive filename match.
     * @param {Array<Object>} slots - The current reference slots list.
     * @param {string} name - The filename to search for.
     * @returns {number} The matching index or -1 if not found.
     */
    findReferenceIndexByName(slots, name) {
        for (let i = 0; i < slots.length; i++) {
            if (slots[i].name.toLowerCase() === name.toLowerCase()) { return i; }
        }
        return -1;
    }

    /**
     * Inserts or replaces a reference record inside a shallow copy of the slot array.
     * @param {Array<Object>} slots - The existing reference slot array.
     * @param {number} matchIndex - The index to replace or -1 to append.
     * @param {Object} record - The new reference record object.
     * @returns {Object} Object containing updated slots array and active index.
     */
    upsertReferenceInArray(slots, matchIndex, record) {
        const nextSlots = [];
        for (let i = 0; i < slots.length; i++) {
            nextSlots.push(slots[i]);
        }
        if (matchIndex >= 0) {
            nextSlots[matchIndex] = record;
            return { slots: nextSlots, index: matchIndex };
        }
        nextSlots.push(record);
        return { slots: nextSlots, index: nextSlots.length - 1 };
    }

    /**
     * Optionally synchronizes a single reference slot to Firebase via PUT.
     * @param {string} baseUrl - The configured Firebase base URL.
     * @param {Object} record - The reference record to store remotely.
     * @returns {Promise<void>}
     */
    async syncReferenceToFirebase(baseUrl, record) {
        if (this.normalizeBaseUrl(baseUrl) === "") {
            return;
        }
        try {
            await this.putContactDataToFireBase(baseUrl, "references", record.id, record);
        } catch (error) {
            return;
        }
    }
}
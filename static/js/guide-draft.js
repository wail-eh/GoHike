/** Save and restore guide details for signed-in users. */
function initializeGuideDraft() {
    const form = document.getElementById('create-guide-form');
    const userId = form?.dataset.draftUserId;
    if (!userId) {
        return;
    }

    const draftKey = `gohike:guide-draft:${userId}`;
    const fieldNames = ['title', 'description', 'location', 'difficulty', 'durationMinutes'];
    const fields = fieldNames.map(name => form.elements.namedItem(name));

    // restore on a fresh form so saved text cannot overwrite what the server just validated
    if (form.dataset.restoreDetailsDraft === 'true') {
        try {
            const draft = JSON.parse(localStorage.getItem(draftKey) ?? '{}');
            for (const field of fields) {
                const value = draft?.[field.name];
                if (typeof value === 'string') {
                    field.value = value;
                }
            }
        } catch {
            // an unreadable draft leaves the form usable
        }
    }

    function saveDraft() {
        const details = Object.fromEntries(fields.map(field => [field.name, field.value]));
        try {
            if (Object.values(details).every(value => value === '')) {
                localStorage.removeItem(draftKey);
            } else {
                localStorage.setItem(draftKey, JSON.stringify(details));
            }
        } catch {
            // the form still works when browser storage is unavailable
        }
    }

    form.addEventListener('input', event => {
        if (fields.includes(event.target)) {
            saveDraft();
        }
    });
    form.addEventListener('submit', saveDraft);

    document.getElementById('discard-guide-draft').addEventListener('click', () => {
        clearGuideDrafts(userId);

        // open a fresh form even if this one was rendered after a failed submission
        window.location.replace(form.action);
    });
}

/** Remove the guide details and map points saved for this account. */
function clearGuideDrafts(userId) {
    try {
        localStorage.removeItem(`gohike:guide-draft:${userId}`);
        localStorage.removeItem(`gohike:route-draft:${userId}`);
    } catch {
        // the page still works when browser storage is unavailable
    }
}

const clearDraftUserId = document.currentScript?.dataset.clearDraftUserId;
if (clearDraftUserId) {
    clearGuideDrafts(clearDraftUserId);
}

initializeGuideDraft();

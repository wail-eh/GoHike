/** Check a GPX file on the server when it is selected. */
function initializeGpxPicker() {
    const picker = document.getElementById('gpxFile');
    const status = document.getElementById('gpxStatus');
    let pendingRequest;

    // when the user selects a file, we send it to the server for validation (using an event listener on the file picker)
    picker.addEventListener('change', async () => {
        // we cancel the previous check so it cannot overwrite the result for a newer file
        pendingRequest?.abort();
        status.textContent = '';
        
        const file = picker.files[0];
        if (!file) {
            return;
        }

        // we create a new AbortController so we can cancel this request if the user picks another file
        // and we check signal.aborted before updating the status so an older request can't overwrite it
        pendingRequest = new AbortController();
        const signal = pendingRequest.signal;
        status.textContent = 'Checking the .gpx file. Please wait...';

        try {
            const response = await fetch('/guides/routes/gpx', {
                method: 'POST',
                headers: { 'Content-Type': 'application/gpx+xml' },
                body: file,
                signal
            });

            let message;
            if (response.status === 413) {
                message = 'Choose a GPX file that is 10 MB or smaller.';
            } else if (response.ok || response.status === 400) {
                const result = await response.json();
                message = result.error ?? 'GPX file is valid.';
            } else {
                throw new Error('GPX validation failed.');
            }

            if (!signal.aborted) {
                status.textContent = message;
            }
        } catch {
            if (!signal.aborted) {
                status.textContent = 'Could not check the GPX file. Please try again.';
            }
        }
    });
}

initializeGpxPicker();

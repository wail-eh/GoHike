/** Check a GPX file on the server and pass its route to the map. 
 * @param {function} [showRoute] - Callback that receives the route from the server and draws it on the map.
*/
function initializeGpxPicker(showRoute) {
    const picker = document.getElementById('gpxFile');
    const status = document.getElementById('gpxStatus');
    let pendingRequest;

    // when the user selects a file, we send it to the server for validation (using an event listener on the file picker)
    picker.addEventListener('change', async () => {
        // we cancel the previous check so it cannot overwrite the result for a newer file
        pendingRequest?.abort();
        picker.setCustomValidity('');
        status.textContent = '';
        
        const file = picker.files[0];
        if (!file) {
            showRoute?.();
            return;
        }

        // we create a new AbortController so we can cancel this request if the user picks another file
        // and we check signal.aborted before updating the status so an older request can't overwrite it
        pendingRequest = new AbortController();
        const signal = pendingRequest.signal;
        status.textContent = 'Checking the .gpx file. Please wait...';
        // wait for the new file before the form can submit the previous preview
        picker.setCustomValidity('Wait for the GPX preview to finish.');

        try {
            const response = await fetch('/guides/routes/gpx', {
                method: 'POST',
                headers: { 'Content-Type': 'application/gpx+xml' },
                body: file,
                signal
            });

            let message;
            let result;
            if (response.status === 413) {
                message = 'Choose a GPX file that is 10 MB or smaller.';
            } else if (response.ok || response.status === 400) {
                result = await response.json();
                message = result.error ?? 'GPX file is valid.';
            } else {
                throw new Error('GPX validation failed.');
            }

            // only a valid file can replace the route and only if the user is still on this upload
            if (signal.aborted) {
                return;
            }
            if (response.ok) {
                showRoute?.(result.route);
            }
            status.textContent = message;
        } catch {
            if (!signal.aborted) {
                status.textContent = 'Could not check the GPX file. Please try again.';
            }
        } finally {
            if (!signal.aborted) {
                picker.setCustomValidity('');
            }
        }
    });

    // the map calls this when the user goes back to editing points
    return function clearGpxSelection() {
        pendingRequest?.abort();
        picker.value = '';
        picker.setCustomValidity('');
        status.textContent = '';
    };
}

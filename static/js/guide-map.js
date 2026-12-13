/** Initialize the Leaflet map. */
function initializeGuideMap() {
    const mapElement = document.getElementById('guide-map');
    // L is provided by Leaflet, so we check if Leaflet is loaded by checking if L is defined
    if (typeof L === 'undefined') {
        mapElement.textContent = 'The map could not load.';
        return;
    }

    // See https://leafletjs.com/examples-v1/quick-start/ and https://leafletjs.com/reference-1.9.4.html
    // This starts the map centered on Brussels for now
    const map = L.map(mapElement, {
        center: [50.85, 4.35],
        zoom: 7,
    });

    // copyright attribution for OpenStreetMap tiles is required by the OpenStreetMap license; see https://www.openstreetmap.org/copyright
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map);

    initializeRoutePoints(map, mapElement.closest('form')?.dataset.draftUserId);
}

/** Let users add, move, remove and clear points on the route map. */
function initializeRoutePoints(map, userId) {
    const clearButton = document.getElementById('clear-route-points');
    const markers = [];
    const draftKey = userId ? `gohike:route-draft:${userId}` : null;

    // save only the coordinates because the markers get rebuilt when we restore the draft
    function saveDraft() {
        if (!draftKey) {
            return;
        }

        try {
            if (markers.length === 0) {
                localStorage.removeItem(draftKey);
                return;
            }

            const points = markers.map(marker => marker.getLatLng());
            localStorage.setItem(draftKey, JSON.stringify(points));
        } catch {
            // point editing should still work even if browser storage is unavailable
            // so we ignore errors
        }
    }

    // restore the draft from local storage if it exists, otherwise start with an empty map
    function readDraft() {
        if (!draftKey) {
            return [];
        }

        try {
            const points = JSON.parse(localStorage.getItem(draftKey) ?? '[]');
            if (Array.isArray(points) && points.every(point => point && Number.isFinite(point.lat) && Number.isFinite(point.lng) && Math.abs(point.lat) <= 90)) {
                return points;
            }
        } catch {
            // an unreadable draft starts with an empty map
        }
        return [];
    }

    // update the labels of each marker to show the order of the points after a marker is removed or added
    function updateLabels() {
        // disable the clear button if there are no markers on the map
        clearButton.disabled = (markers.length === 0);

        markers.forEach((marker, index) => {
            let label = `Waypoint ${index}`;
            if (index === 0) {
                label = 'Start';
            } else if (index === markers.length - 1) {
                label = 'End';
            }
            marker.setTooltipContent(label);
            marker.getElement().alt = label;
        });
    }

    // add a draggable marker for a new click or for a point restored from a draft
    // latlng is the latitude and longitude where the marker is placed
    // the tooltip shows the point's label and the popup has a button to remove the marker
    // see https://leafletjs.com/reference-1.9.4.html for more information
    function addMarker(latlng) {
        const marker = L.marker(latlng, { draggable: true }).addTo(map);
        marker.bindTooltip('', { permanent: true, direction: 'top' });
        // save the draft when the user moves a marker
        marker.on('dragend', saveDraft);

        const removeButton = document.createElement('button');
        removeButton.type = 'button';
        removeButton.className = 'route-point-action';
        removeButton.textContent = 'Remove point';
        removeButton.addEventListener('click', () => {
            // remove the marker and update the order of the remaining points
            markers.splice(markers.indexOf(marker), 1);
            marker.remove();
            updateLabels();
            saveDraft();
        });
        marker.bindPopup(removeButton);

        // append each point so the last point added becomes the end
        markers.push(marker);
    }

    map.on('click', event => {
        addMarker(event.latlng);
        updateLabels();
        saveDraft();
    });

    // clear all markers from the map and reset the markers array if the user clicks the clear button
    clearButton.addEventListener('click', () => {
        markers.forEach(marker => marker.remove());
        markers.length = 0;
        updateLabels();
        saveDraft();
    });

    const draft = readDraft();
    draft.forEach(addMarker);
    updateLabels();

    if (draft.length > 0) {
        map.fitBounds(draft, { padding: [20, 20], maxZoom: 15 });
    }
}

initializeGuideMap();

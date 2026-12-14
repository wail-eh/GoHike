/** Format the total distance shown next to the route map. */
function formatRouteDistance(distanceMeters) {
    if (distanceMeters < 1000) {
        return `Distance: ${Math.round(distanceMeters)} m`;
    }
    return `Distance: ${(distanceMeters / 1000).toFixed(2)} km`;
}

/** Initialize the Leaflet map. */
function initializeGuideMap() {
    const mapElement = document.getElementById('guide-map');
    const routeData = mapElement.dataset.route;
    const savedRoute = routeData ? JSON.parse(routeData) : null;
    if (savedRoute) {
        document.getElementById('mapRouteStatus').textContent = formatRouteDistance(savedRoute.properties.distanceMeters);
    }
    // L is provided by Leaflet, so we check if Leaflet is loaded by checking if L is defined
    if (typeof L === 'undefined') {
        mapElement.textContent = 'The map could not load.';
        if (!savedRoute) {
            initializeGpxPicker();
        }
        return;
    }

    // See https://leafletjs.com/examples-v1/quick-start/ and https://leafletjs.com/reference-1.9.4.html
    const map = L.map(mapElement);

    // copyright attribution for OpenStreetMap tiles is required by the OpenStreetMap license; see https://www.openstreetmap.org/copyright
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map);

    // the detail page already has a saved route, so draw it and fit the whole route in view
    if (savedRoute) {
        const routeLayer = L.geoJSON(savedRoute, { interactive: false }).addTo(map);
        map.fitBounds(routeLayer.getBounds(), { padding: [20, 20], maxZoom: 15 });
        return;
    }

    // This starts the map centered on Brussels for now
    map.setView([50.85, 4.35], 7);
    initializeRoutePoints(map, mapElement.closest('form'));
}

/** Let users add, move, remove and clear points on the route map. */
function initializeRoutePoints(map, form) {
    const clearButton = document.getElementById('clear-route-points');
    const routeStatus = document.getElementById('mapRouteStatus');
    const routeError = document.getElementById('routeError');
    const routeInput = form.elements.namedItem('route');
    const markers = [];
    const userId = form.dataset.draftUserId;
    const draftKey = userId ? `gohike:route-draft:${userId}` : null;

    // make clicks be able to go through the route line so users can still add points on it
    const routeLayer = L.geoJSON(null, { interactive: false }).addTo(map);
    const clearGpxSelection = initializeGpxPicker(showRouteAndFit);

    let routeTimer;
    let pendingRouteRequest;

    // a route has to finish loading and be visible on the map before it can be submitted
    form.addEventListener('submit', event => {
        if (!routeInput.value) {
            event.preventDefault();
            routeError.textContent = 'Add a route and wait for the preview before creating the guide.';
        }
    });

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

    // a new set of points or a GPX preview makes a pending calculation outdated, so we cancel it
    function cancelRouteCalculation() {
        clearTimeout(routeTimer);
        if (pendingRouteRequest) {
            pendingRouteRequest.abort();
        }
    }

    // first we clear the old line + give edits a moment to finish before sending another request
    function updateRoutePreview() {
        cancelRouteCalculation();
        routeLayer.clearLayers();
        routeInput.value = '';
        routeStatus.textContent = '';

        if (markers.length < 2) {
            return;
        }

        routeStatus.textContent = 'Calculating hiking route...';
        routeTimer = setTimeout(calculateRoute, 250);
    }

    /** Show an uploaded or restored route and fit the map to it. */
    function showRouteAndFit(route) {
        if (!route) {
            updateRoutePreview();
            return;
        }

        cancelRouteCalculation();
        drawRoute(route);
        map.fitBounds(routeLayer.getBounds(), { padding: [20, 20], maxZoom: 15 });
    }

    // Leaflet keeps separate GPX segments and the hidden field submits the same route we draw
    function drawRoute(route) {
        routeLayer.clearLayers();
        routeLayer.addData(route);
        routeInput.value = JSON.stringify(route);
        routeStatus.textContent = formatRouteDistance(route.properties.distanceMeters);
        routeError.textContent = '';
    }

    /** Request the path through the current markers and draw it on the map. */
    async function calculateRoute() {
        pendingRouteRequest = new AbortController();
        const signal = pendingRouteRequest.signal;
        const fallbackMessage = 'Could not calculate the hiking route. Please try again.';

        // keep the marker order and send the coordinates in the GeoJSON order
        const coordinates = markers.map(marker => {
            const { lng, lat } = marker.getLatLng();
            return [lng, lat];
        });

        try {
            const response = await fetch('/guides/routes/openrouteservice', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ coordinates }),
                signal
            });
            const result = await response.json();

            // the points could have changed while we were waiting for the response
            if (signal.aborted) {
                return;
            }
            if (!response.ok) {
                routeStatus.textContent = result.error ?? fallbackMessage;
                return;
            }

            drawRoute(result.route);
        } catch {
            if (!signal.aborted) {
                routeStatus.textContent = fallbackMessage;
            }
        }
    }

    // keep the draft and preview in sync whenever the points change
    function routePointsChanged() {
        clearGpxSelection();
        saveDraft();
        updateRoutePreview();
    }

    // add a draggable marker for a new click or for a point restored from a draft
    // latlng is the latitude and longitude where the marker is placed
    // the tooltip shows the point's label and the popup has a button to remove the marker
    // see https://leafletjs.com/reference-1.9.4.html for more information
    function addMarker(latlng) {
        const marker = L.marker(latlng, { draggable: true }).addTo(map);
        marker.bindTooltip('', { permanent: true, direction: 'top' });
        // save the draft and recalculate after the user finishes moving a marker
        marker.on('dragend', routePointsChanged);

        const removeButton = document.createElement('button');
        removeButton.type = 'button';
        removeButton.className = 'route-point-action';
        removeButton.textContent = 'Remove point';
        removeButton.addEventListener('click', () => {
            // remove the marker and update the order of the remaining points
            markers.splice(markers.indexOf(marker), 1);
            marker.remove();
            updateLabels();
            routePointsChanged();
        });
        marker.bindPopup(removeButton);

        // append each point so the last point added becomes the end
        markers.push(marker);
    }

    map.on('click', event => {
        addMarker(event.latlng);
        updateLabels();
        routePointsChanged();
    });

    // clear all markers from the map and reset the markers array if the user clicks the clear button
    clearButton.addEventListener('click', () => {
        markers.forEach(marker => marker.remove());
        markers.length = 0;
        updateLabels();
        routePointsChanged();
    });

    const draft = readDraft();
    draft.forEach(addMarker);
    updateLabels();

    // the server sends the preview back if some other form field needs fixing
    if (routeInput.value) {
        showRouteAndFit(JSON.parse(routeInput.value));
        return;
    }

    if (draft.length > 0) {
        map.fitBounds(draft, { padding: [20, 20], maxZoom: 15 });
    }
    updateRoutePreview();
}

initializeGuideMap();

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

    initializeRoutePoints(map);
}

/** Let users add, move, remove and clear points on the route map. */
function initializeRoutePoints(map) {
    const clearButton = document.getElementById('clear-route-points');
    const markers = [];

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

    map.on('click', event => {
        // this adds a draggable marker to the map where the user clicked + adds a popup (Tooltip) with a button to remove the marker
        // latlng is the latitude and longitude where the user clicked on the map
        // see https://leafletjs.com/reference-1.9.4.html for more information
        const marker = L.marker(event.latlng, { draggable: true }).addTo(map);
        marker.bindTooltip('', { permanent: true, direction: 'top' });

        const removeButton = document.createElement('button');
        removeButton.type = 'button';
        removeButton.className = 'route-point-action';
        removeButton.textContent = 'Remove point';
        removeButton.addEventListener('click', () => {
            // remove the marker from the array, the map and update the labels of the remaining markers
            markers.splice(markers.indexOf(marker), 1);
            marker.remove();
            updateLabels();
        });
        marker.bindPopup(removeButton);

        // append each point so the last point added becomes the end
        markers.push(marker);
        updateLabels();
    });

    // clear all markers from the map and reset the markers array if the user clicks the clear button
    clearButton.addEventListener('click', () => {
        markers.forEach(marker => marker.remove());
        markers.length = 0;
        updateLabels();
    });
}

initializeGuideMap();

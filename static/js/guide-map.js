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
}

initializeGuideMap();

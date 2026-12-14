/** Get the distance and elevation for each point on the route. */
function getElevationPoints(geometry) {
    // put a LineString in an array so we can loop through segments for both geometry types
    const segments = geometry.type === 'LineString' ? [geometry.coordinates] : geometry.coordinates;
    const points = [];
    let distanceMeters = 0;

    for (const segment of segments) {
        // if we already have points, add a null elevation so the next segment starts a new line
        if (points.length > 0) {
            points.push({ x: distanceMeters / 1000, y: null });
        }

        // reset the previous point for each segment so we don't add distance across the gap
        let previousPoint;
        for (const position of segment) {
            const point = L.GeoJSON.coordsToLatLng(position);
            if (previousPoint) {
                distanceMeters += previousPoint.distanceTo(point);
            }

            // we store the distance in km and use null if the point has no elevation
            points.push({ x: distanceMeters / 1000, y: point.alt ?? null });
            previousPoint = point;
        }
    }

    return points;
}

/** Find the elevation reading closest to where the user is pointing. */
function findElevationReading(readings, distance) {
    // the points are sorted by distance so we can use a binary search to find the closest reading!
    // I love binary search.
    let start = 0;
    let end = readings.length - 1;
    while (start < end) {
        const middle = Math.floor((start + end) / 2);
        if (readings[middle].x < distance) {
            start = middle + 1;
        } else {
            end = middle;
        }
    }

    const point = readings[start];
    const previous = readings[start - 1];
    if (!previous) {
        return point;
    }

    // compare how far each point is from where the user is pointing
    const distanceToPrevious = Math.abs(distance - previous.x);
    const distanceToPoint = Math.abs(distance - point.x);
    return (distanceToPrevious < distanceToPoint) ? previous : point;
}

/** Draw the elevation profile under the route map. */
function initializeElevationProfile() {
    const canvas = document.getElementById('elevation-profile');
    const message = document.getElementById('elevation-profile-message');
    const reading = document.getElementById('elevation-reading');
    const context = canvas.getContext('2d');

    // hide the canvas and show a message if we can't draw the chart
    function showMessage(text) {
        canvas.parentElement.hidden = true;
        message.textContent = text;
        message.hidden = false;
    }

    if (!context || typeof L === 'undefined') {
        showMessage('The elevation profile could not load.');
        return;
    }

    // read the saved route from the map and keep the points with elevation for the hover value
    const { geometry } = JSON.parse(document.getElementById('guide-map').dataset.route);
    const points = getElevationPoints(geometry);
    const readings = points.filter(point => point.y !== null);
    if (readings.length === 0) {
        showMessage('No elevation data for this route.');
        return;
    }

    const distanceKm = points.at(-1).x || 0.001;
    let lowest = readings[0].y;
    let highest = readings[0].y;
    for (const { y } of readings) {
        lowest = Math.min(lowest, y);
        highest = Math.max(highest, y);
    }

    // add a bit of room above and below the line (also for flat routes)
    const padding = Math.max(1, (highest - lowest) * 0.05);
    const minElevation = Math.floor(lowest - padding);
    const elevationStep = Math.ceil((highest + padding - minElevation) / 4);
    const maxElevation = minElevation + elevationStep * 4;
    const margin = { top: 14, right: 22, bottom: 42, left: 64 };

    /** Draw the chart at the current canvas size. */
    function draw() {
        const width = canvas.clientWidth;
        const height = canvas.clientHeight;
        const plotWidth = width - margin.left - margin.right;
        const plotHeight = height - margin.top - margin.bottom;
        const bottom = height - margin.bottom;

        // use the screen's pixel ratio so the text and lines look sharp
        const pixelRatio = window.devicePixelRatio || 1;
        canvas.width = width * pixelRatio;
        canvas.height = height * pixelRatio;
        context.scale(pixelRatio, pixelRatio);

        // turn the distance and elevation into canvas positions
        // y starts at the top of the canvas so we subtract from the bottom of the plot
        const x = distance => margin.left + distance / distanceKm * plotWidth;
        const y = elevation => bottom - (elevation - minElevation) / (maxElevation - minElevation) * plotHeight;

        // first we draw the grid and add the numbers for both axes
        context.font = '12px Arial, sans-serif';
        context.fillStyle = '#1F2A24';
        context.strokeStyle = '#F7F6F2';
        context.textBaseline = 'middle';
        context.beginPath();
        for (let tick = 0; tick <= 4; tick++) {
            const elevation = minElevation + tick * elevationStep;
            const gridY = y(elevation);
            context.moveTo(margin.left, gridY);
            context.lineTo(width - margin.right, gridY);
            context.textAlign = 'right';
            context.fillText(elevation.toString(), margin.left - 7, gridY);

            const distance = tick / 4 * distanceKm;
            context.textAlign = 'center';
            context.fillText(distance.toLocaleString(undefined, { maximumFractionDigits: 3 }), x(distance), bottom + 12);
        }
        context.moveTo(margin.left, margin.top);
        context.lineTo(margin.left, bottom);
        context.stroke();
        context.fillText('Distance (km)', margin.left + plotWidth / 2, height - 10);
        // rotate the elevation label and then reset the rotation before drawing the route
        context.save();
        context.translate(12, margin.top + plotHeight / 2);
        context.rotate(-Math.PI / 2); // rotate 90 degrees counter-clockwise
        context.fillText('Elevation (m)', 0, 0);
        context.restore();

        context.strokeStyle = '#284A3D';
        context.fillStyle = '#284A3D';
        context.lineWidth = 2;
        context.beginPath();

        // if the elevation is null we start a new line at the next point with elevation
        let drawing = false;
        for (const point of points) {
            if (point.y === null) {
                drawing = false;
            } else if (drawing) {
                context.lineTo(x(point.x), y(point.y));
            } else {
                context.moveTo(x(point.x), y(point.y));
                drawing = true;
            }
        }
        context.stroke();

        // if a point has no other readings next to it we draw a dot so it still shows up
        points.forEach((point, index) => {
            if (point.y !== null && points[index - 1]?.y == null && points[index + 1]?.y == null) {
                context.beginPath();
                context.arc(x(point.x), y(point.y), 3, 0, 2 * Math.PI);
                context.fill();
            }
        });
    }

    // redraw the chart if its container changes size
    new ResizeObserver(draw).observe(canvas.parentElement);

    // get the distance from the pointer position so we can show the closest elevation reading
    canvas.addEventListener('pointermove', event => {
        const plotWidth = canvas.clientWidth - margin.left - margin.right;
        const fraction = (event.offsetX - margin.left) / plotWidth;
        if (fraction < 0 || fraction > 1 || event.offsetY < margin.top || event.offsetY > canvas.clientHeight - margin.bottom) {
            reading.hidden = true;
            return;
        }

        const point = findElevationReading(readings, fraction * distanceKm);
        reading.value = `${point.x.toFixed(3)} km · ${point.y.toLocaleString()} m`;
        reading.hidden = false;
    });
    canvas.addEventListener('pointerleave', () => {
        reading.hidden = true;
    });
}

initializeElevationProfile();

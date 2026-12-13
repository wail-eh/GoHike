import type { FeatureCollection, LineString } from 'geojson';
import type { GuideRoute, RoutePosition } from '../models/route.model';

// OpenRouteService provides a foot hiking route :) 
const DIRECTIONS_URL = 'https://api.heigit.org/openrouteservice/v2/directions/foot-hiking/geojson';
const MAX_WAYPOINTS = 50;

/** The response from the OpenRouteService API. */
type DirectionsResponse = FeatureCollection<LineString, { summary: { distance: number } }>;

/** Holds the status and message the controller sends to the browser. */
export class OpenRouteServiceError extends Error {
    status: number;

    constructor(status: number, message: string) {
        super(message);
        this.status = status;
    }
}

/** Request a hiking route from OpenRouteService and convert it to a GuideRoute. */
export async function getHikingRoute(coordinates: unknown): Promise<GuideRoute> {
    // we need a start and an end, also ORS accepts up to 50 points
    if (!Array.isArray(coordinates) || coordinates.length < 2 || coordinates.length > MAX_WAYPOINTS) {
        throw new OpenRouteServiceError(400, `Choose between 2 and ${MAX_WAYPOINTS} route points.`);
    }

    // send only longitude and latitude for each waypoint, elevation comes back with the route
    if (!coordinates.every(point => isRoutePosition(point) && point.length === 2)) {
        throw new OpenRouteServiceError(400, 'Route points must be valid [longitude, latitude] pairs.');
    }

    // a loop can end where it starts as long as it goes through a different point
    const [startLongitude, startLatitude] = coordinates[0];
    if (coordinates.every(([longitude, latitude]) => longitude === startLongitude && latitude === startLatitude)) {
        throw new OpenRouteServiceError(400, 'Choose at least two distinct route points.');
    }

    // get the key from .env
    const apiKey = process.env.ORS_API_KEY?.trim();
    if (!apiKey) {
        throw new OpenRouteServiceError(503, 'Hiking route calculation is not configured.');
    }

    // we use a timeout for sending the request and reading the response
    const signal = AbortSignal.timeout(10_000);
    let response: Response;
    let data: DirectionsResponse | undefined;
    try {
        // ask for the hiking path with elevation and skip turn-by-turn instructions
        // see https://giscience.github.io/openrouteservice/api-reference/endpoints/directions/requests-and-return-types#geojson
        response = await fetch(DIRECTIONS_URL, {
            method: 'POST',
            headers: { Authorization: apiKey, 'Content-Type': 'application/json' },
            body: JSON.stringify({ coordinates, elevation: true, instructions: false }),
            signal,
        });

        if (response.ok) {
            data = await response.json();
        } else {
            // skip the ORS error body because we send our own message back to the browser
            await response.body?.cancel();
        }
    } catch {
        if (signal.aborted) {
            throw new OpenRouteServiceError(504, 'The routing service took too long to respond.');
        }
        throw new OpenRouteServiceError(502, 'Could not get a response from the routing service.');
    }

    // give the map a different message when ORS is busy or can't route through the points
    if (response.status === 429) {
        throw new OpenRouteServiceError(429, 'Too many route requests. Try again later.');
    }
    if ([400, 404, 422].includes(response.status)) {
        throw new OpenRouteServiceError(422, 'Could not calculate a hiking route through those points.');
    }
    if (!response.ok) {
        throw new OpenRouteServiceError(502, 'The routing service could not calculate a route.');
    }

    // ORS returns a FeatureCollection, we only need the first route and its distance
    const feature = data?.features?.[0];
    const geometry = feature?.geometry;
    const positions = geometry?.coordinates;
    const distanceMeters = feature?.properties?.summary?.distance;

    // check that we got a line the map can draw and a usable distance before returning the route
    if (geometry?.type !== 'LineString' || !isRouteLine(positions)
        || typeof distanceMeters !== 'number' || !Number.isFinite(distanceMeters) || distanceMeters <= 0) {
        throw new OpenRouteServiceError(502, 'The routing service returned an invalid route.');
    }

    return {
        type: 'Feature',
        geometry: { type: 'LineString', coordinates: positions },
        properties: { source: 'openrouteservice', distanceMeters },
    };
}

/** Check that a route line has at least two valid positions. */
function isRouteLine(value: unknown): value is RoutePosition[] {
    return Array.isArray(value) && value.length >= 2 && value.every(isRoutePosition);
}

/** Check the longitude, latitude, and optional elevation of a route position. */
function isRoutePosition(value: unknown): value is RoutePosition {
    if (!Array.isArray(value) || (value.length !== 2 && value.length !== 3)) {
        return false;
    }

    const [longitude, latitude, elevation] = value;
    return Number.isFinite(longitude) && Math.abs(longitude) <= 180
        && Number.isFinite(latitude) && Math.abs(latitude) <= 90
        && (value.length === 2 || Number.isFinite(elevation));
}

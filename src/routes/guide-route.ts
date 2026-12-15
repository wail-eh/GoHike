import type { GuideRoute, RoutePosition } from '../models/route.model';

/** Read and validate the route submitted with the guide form. */
export function parseGuideRoute(value: unknown): GuideRoute | null {
    if (typeof value !== 'string' || value === '') {
        return null;
    }

    let route: GuideRoute;
    try {
        route = JSON.parse(value);
    } catch {
        return null;
    }

    // we check that the route is a valid GeoJSON Feature with a LineString or MultiLineString geometry and a positive distance
    // valid JSON can still be null or have missing fields so we also use ?. to check if it's valid and return null if not
    const geometry = route?.geometry;
    const source = route?.properties?.source;
    const distanceMeters = route?.properties?.distanceMeters;
    if (route?.type !== 'Feature' || (source !== 'gpx' && source !== 'openrouteservice')
        || typeof distanceMeters !== 'number' || !Number.isFinite(distanceMeters) || distanceMeters <= 0
        || (geometry?.type !== 'LineString' && geometry?.type !== 'MultiLineString')) {
        return null;
    }

    // we check each segment and make sure at least one goes between different points
    const lines = geometry.type === 'LineString' ? [geometry.coordinates] : geometry.coordinates;
    if (!Array.isArray(lines) || lines.length === 0 || !lines.every(isRouteLine)) {
        return null;
    }
    if (!lines.some(line => line.some(([lng, lat]) => lng !== line[0][0] || lat !== line[0][1]))) {
        return null;
    }

    return { type: 'Feature', geometry, properties: { source, distanceMeters } };
}

/** Check that a route line has at least two valid positions. */
export function isRouteLine(value: unknown): value is RoutePosition[] {
    return Array.isArray(value) && value.length >= 2 && value.every(isRoutePosition);
}

/** Check the longitude, latitude, and optional elevation of a route position. */
export function isRoutePosition(value: unknown): value is RoutePosition {
    if (!Array.isArray(value) || (value.length !== 2 && value.length !== 3)) {
        return false;
    }

    const [longitude, latitude, elevation] = value;
    return Number.isFinite(longitude) && Math.abs(longitude) <= 180
        && Number.isFinite(latitude) && Math.abs(latitude) <= 90
        && (value.length === 2 || Number.isFinite(elevation));
}

/** GeoJSON coordinates (longitude, latitude, elevation). Elevation is optional because GPX files may not contain elevation data. */
export type RoutePosition = [
    longitude: number,
    latitude: number,
    elevationMeters?: number,
];

/** The format for a GPX import (after parsing it and converting it to GeoJSON) or a route calculated by OpenRouteService. 
 * 
 * See https://www.rfc-editor.org/info/rfc7946/ (section 3) for more info about GeoJSON
*/
export type GuideRoute = {
    type: 'Feature';
    geometry:
        { type: 'LineString'; coordinates: RoutePosition[] }
        // keep GPX track segments so the map does not draw lines across gaps
        | { type: 'MultiLineString'; coordinates: RoutePosition[][] };
    // extra info about the route, i.e. the source of the route and its distance in meters
    properties: {
        source: 'gpx' | 'openrouteservice';
        distanceMeters: number;
    };
};

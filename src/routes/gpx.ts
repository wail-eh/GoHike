import { gpx } from '@tmcw/togeojson'; // library to convert GPX to GeoJSON
import { DOMParser, onWarningStopParsing, type Document } from '@xmldom/xmldom';
import type { GuideRoute, RoutePosition } from '../models/route.model';

export class InvalidGpxError extends Error {}

/** Convert the route from a GPX file to a GuideRoute. */
export function parseGpx(file: Buffer): GuideRoute {
    let document: Document;
    try {
        // read the upload as UTF-8 and we stop if the XML parser reports a problem
        const xml = new TextDecoder('utf-8', { fatal: true }).decode(file);
        document = new DOMParser({ onError: onWarningStopParsing }).parseFromString(xml, 'application/xml');
    } catch {
        throw new InvalidGpxError('The GPX file must be valid XML.');
    }

    // then we check that the document is specifically a GPX file (by checking the root elemet)
    const root = document.documentElement;
    if (root?.localName !== 'gpx') {
        throw new InvalidGpxError('The selected file is not a GPX file.');
    }

    // convert the GPX to GeoJSON and extract the tracks from the FeatureCollection
    // see https://togeojson.docs.placemark.io/modules.html#gpx
    const { features } = gpx(document);
    const tracks = features.filter(feature => feature.properties?._gpxType === 'trk');

    // if there are no tracks, we fall back to the features and pick the geometry out of each feature, 
    // which should be either a LineString or a MultiLineString or a Point, after which we validate each point inside each segment
    const segments = (tracks.length ? tracks : features).flatMap(({ geometry }) => {
        switch (geometry.type) {
            case 'LineString':
                return [geometry.coordinates];
            case 'MultiLineString':
                return geometry.coordinates;
            default:
                return [];
        }
    }).map(line => line.map(validatePosition));

    // only measure between points in the same segment so gaps do not count
    let distanceMeters = 0;
    for (const segment of segments) {
        for (let index = 1; index < segment.length; index++) {
            distanceMeters += distanceBetween(segment[index - 1], segment[index]);
        }
    }
    if (distanceMeters <= 0) {
        throw new InvalidGpxError('The GPX file must contain a route with at least two distinct points.');
    }

    return {
        type: 'Feature',
        geometry: segments.length === 1
            ? { type: 'LineString', coordinates: segments[0] }
            : { type: 'MultiLineString', coordinates: segments },
        properties: { source: 'gpx', distanceMeters },
    };
}

/** Check a position returned by togeojson and convert it to GoHike's route type. */
function validatePosition([longitude, latitude, elevation]: number[]): RoutePosition {
    if (!Number.isFinite(longitude) || !Number.isFinite(latitude) || Math.abs(longitude) > 180 || Math.abs(latitude) > 90) {
        throw new InvalidGpxError('A GPX point has invalid coordinates.');
    }
    if (elevation === undefined) {
        return [longitude, latitude];
    }
    if (!Number.isFinite(elevation)) {
        throw new InvalidGpxError('A GPX point has invalid elevation.');
    }
    return [longitude, latitude, elevation];
}

/** Calculate the surface distance between two route points using the haversine formula.
 *  See https://en.wikipedia.org/wiki/Haversine_formula
 */
function distanceBetween([fromLongitude, fromLatitude]: RoutePosition, [toLongitude, toLatitude]: RoutePosition) {
    const radians = Math.PI / 180;
    const latitudeDifference = (toLatitude - fromLatitude) * radians;
    const longitudeDifference = (toLongitude - fromLongitude) * radians;
    const haversine = Math.sin(latitudeDifference / 2) ** 2 + Math.cos(fromLatitude * radians) * Math.cos(toLatitude * radians) * Math.sin(longitudeDifference / 2) ** 2;

    // then we calculate the central angle and multiply by Earth's radius to get the surface distance
    const earthRadius = 6371009; // mean radius of the Earth in meters
    const centralAngle = 2 * Math.asin(Math.sqrt(Math.min(1, haversine)));
    return earthRadius * centralAngle;
}

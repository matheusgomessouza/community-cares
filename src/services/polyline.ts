export interface LatLng {
  latitude: number;
  longitude: number;
}

// Google encoded polyline format, precision 5:
// https://developers.google.com/maps/documentation/utilities/polylinealgorithm
// The decoder stops at a truncated value instead of reading past the end.
export function decodePolyline(encoded: string): LatLng[] {
  const points: LatLng[] = [];
  let index = 0;
  let latitude = 0;
  let longitude = 0;

  function next(): number | null {
    let result = 0;
    let shift = 0;
    while (index < encoded.length) {
      const byte = encoded.charCodeAt(index++) - 63;
      if (byte < 0 || byte > 63) return null;
      result |= (byte & 0x1f) << shift;
      shift += 5;
      if (byte < 0x20) return result & 1 ? ~(result >> 1) : result >> 1;
      if (shift > 30) return null;
    }
    return null;
  }

  while (index < encoded.length) {
    const deltaLatitude = next();
    const deltaLongitude = next();
    if (deltaLatitude === null || deltaLongitude === null) break;
    latitude += deltaLatitude;
    longitude += deltaLongitude;
    points.push({ latitude: latitude / 1e5, longitude: longitude / 1e5 });
  }
  return points;
}

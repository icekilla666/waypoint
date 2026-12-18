export function placeDistance(
  first: { latitude: number; longitude: number },
  second: { latitude: number; longitude: number },
) {
  const radians = Math.PI / 180;
  const deltaLatitude = (second.latitude - first.latitude) * radians;
  const deltaLongitude = (second.longitude - first.longitude) * radians;
  const value =
    Math.sin(deltaLatitude / 2) ** 2 +
    Math.cos(first.latitude * radians) *
      Math.cos(second.latitude * radians) *
      Math.sin(deltaLongitude / 2) ** 2;
  return (
    6371000 *
    2 *
    Math.atan2(Math.sqrt(Math.min(1, value)), Math.sqrt(Math.max(0, 1 - value)))
  );
}

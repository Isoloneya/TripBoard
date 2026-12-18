import type { Place } from "./schemas";
type Point = Pick<Place, "lat" | "lng">;
export function distance(a: Point, b: Point) {
  const r = Math.PI / 180;
  return (
    12742 *
    Math.asin(
      Math.sqrt(
        Math.min(
          1,
          Math.sin(((b.lat - a.lat) * r) / 2) ** 2 +
            Math.cos(a.lat * r) *
              Math.cos(b.lat * r) *
              Math.sin(((b.lng - a.lng) * r) / 2) ** 2,
        ),
      ),
    )
  );
}
export function lengthKm(p: Point[]) {
  return p.reduce((s, x, i) => (i ? s + distance(p[i - 1], x) : 0), 0);
}
export async function search(q: string) {
  const r = await fetch(
    "https://photon.komoot.io/api/?limit=5&q=" + encodeURIComponent(q),
  );
  if (!r.ok) throw Error();
  const json = await r.json();
  return json.features.map(
    (f: {
      properties: { name: string; city?: string; country?: string };
      geometry: { coordinates: number[] };
    }) => ({
      name: f.properties.name,
      label: [f.properties.name, f.properties.city, f.properties.country]
        .filter(Boolean)
        .join(", "),
      lat: f.geometry.coordinates[1],
      lng: f.geometry.coordinates[0],
    }),
  ) as (Point & { name: string; label: string })[];
}

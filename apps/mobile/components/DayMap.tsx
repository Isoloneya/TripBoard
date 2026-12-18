import {
  MapView,
  Camera,
  PointAnnotation,
  ShapeSource,
  LineLayer,
  OfflineManager,
} from "@maplibre/maplibre-react-native";
import { Text, View } from "react-native";
import type { Place } from "@trip/shared";
const style =
  process.env.EXPO_PUBLIC_MAP_STYLE ||
  "https://tiles.openfreemap.org/styles/bright";
function bounds(points: Place[]): [number[], number[]] {
  const xs = points.map((p) => p.lng),
    ys = points.map((p) => p.lat);
  return [
    [
      Math.min(180, Math.max(...xs) + 0.008),
      Math.min(85, Math.max(...ys) + 0.008),
    ],
    [
      Math.max(-180, Math.min(...xs) - 0.008),
      Math.max(-85, Math.min(...ys) - 0.008),
    ],
  ];
}
export async function download(
  name: string,
  points: Place[],
  notify: (s: string) => void,
) {
  const box = bounds(points);
  if (box[0][0] - box[1][0] > 2 || box[0][1] - box[1][1] > 2) {
    notify("Область завелика для завантаження");
    return;
  }
  notify("Підготовка карти…");
  if (await OfflineManager.getPack(name)) await OfflineManager.deletePack(name);
  await OfflineManager.createPack(
    { name, styleURL: style, bounds: box, minZoom: 5, maxZoom: 14 },
    (_, s) =>
      notify(
        s.percentage >= 100
          ? "Карта збережена"
          : "Завантаження карти " + Math.floor(s.percentage) + "%",
      ),
    () => notify("Не вдалося завантажити карту"),
  );
}
export default function DayMap({
  points,
  select,
  selected,
  pick,
}: {
  points: Place[];
  selected?: string;
  select: (p: Place) => void;
  pick?: (lng: number, lat: number) => void;
}) {
  const [ne, sw] = bounds(points);
  const coords = points.map((p) => [p.lng, p.lat]);
  return (
    <MapView
      style={{ height: 320 }}
      mapStyle={style}
      onPress={(f) => {
        if (f.geometry.type === "Point")
          pick?.(f.geometry.coordinates[0], f.geometry.coordinates[1]);
      }}
    >
      {points.length ? (
        <Camera
          bounds={{
            ne,
            sw,
            paddingLeft: 30,
            paddingTop: 30,
            paddingRight: 30,
            paddingBottom: 30,
          }}
        />
      ) : (
        <Camera centerCoordinate={[2.32, 48.86]} zoomLevel={10} />
      )}
      {points.length > 1 && (
        <ShapeSource
          id="route"
          shape={{ type: "LineString", coordinates: coords }}
        >
          <LineLayer id="line" style={{ lineColor: "#eb5325", lineWidth: 4 }} />
        </ShapeSource>
      )}
      {points.map((p, i) => (
        <PointAnnotation
          key={p.id + selected}
          id={p.id}
          coordinate={coords[i]}
          onSelected={() => select(p)}
        >
          <View
            style={{
              backgroundColor: p.id === selected ? "#164452" : "#eb5325",
              padding: 8,
              borderRadius: 20,
              width: 36,
            }}
          >
            <Text style={{ textAlign: "center", color: "white" }}>{i + 1}</Text>
          </View>
        </PointAnnotation>
      ))}
    </MapView>
  );
}

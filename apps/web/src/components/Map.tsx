"use client";
import { useEffect, useRef, useState } from "react";
import maplibre, { type Map as GLMap, Marker, LngLatBounds } from "maplibre-gl";
import type { Place } from "@trip/shared";
import { Expand, LocateFixed, Plus, Minus } from "lucide-react";
type Point = Pick<Place, "lat" | "lng">;
export default function MapPanel({
  places,
  selected,
  select,
  pick,
  point,
  invalid,
}: {
  places: Place[];
  selected?: string;
  select?: (id: string) => void;
  pick?: (p: Point) => void;
  point?: Point;
  invalid?: boolean;
}) {
  const el = useRef<HTMLDivElement>(null),
    map = useRef<GLMap | null>(null);
  const [ready, setReady] = useState(false),
    [failed, setFailed] = useState(false);
  const latestFit = useRef(fit);
  latestFit.current = fit;
  const handler = useRef(pick);
  handler.current = pick;
  const key = JSON.stringify(places.map((p) => [p.id, p.lng, p.lat, p.name]));
  function fit() {
    const m = map.current;
    if (!m || !places.length) return;
    const bounds = new LngLatBounds();
    for (const p of places) bounds.extend([p.lng, p.lat]);
    m.fitBounds(bounds, {
      padding: Math.max(
        30,
        Math.min(
          95,
          m.getContainer().clientWidth * 0.16,
          m.getContainer().clientHeight * 0.23,
        ),
      ),
      maxZoom: 15,
      duration: 350,
    });
  }
  useEffect(() => {
    let m: GLMap;
    try {
      m = new maplibre.Map({
        container: el.current!,
        style:
          process.env.NEXT_PUBLIC_MAP_STYLE ||
          "https://tiles.openfreemap.org/styles/bright",
        center: [2.32, 48.86],
        zoom: 12,
        attributionControl: { compact: true },
      });
    } catch {
      setFailed(true);
      return;
    }
    map.current = m;
    m.on("load", () => {
      setReady(true);
      setFailed(false);
    });
    m.on("error", (e) => {
      if (!m.isStyleLoaded()) setFailed(true);
    });
    m.on("click", (e) =>
      handler.current?.({
        lat: +e.lngLat.lat.toFixed(6),
        lng: +e.lngLat.wrap().lng.toFixed(6),
      }),
    );
    if (pick) m.getCanvas().style.cursor = "crosshair";
    const observer = new ResizeObserver(() => {
      m.resize();
      if (m.getContainer().clientWidth) latestFit.current();
    });
    observer.observe(el.current!);
    return () => {
      observer.disconnect();
      m.remove();
      map.current = null;
    };
  }, []);
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    fit();
    if (!ready) return;
    const data = {
      type: "Feature" as const,
      properties: {},
      geometry: {
        type: "LineString" as const,
        coordinates: places.length > 1 ? places.map((p) => [p.lng, p.lat]) : [],
      },
    };
    if (m.getSource("route"))
      (m.getSource("route") as maplibre.GeoJSONSource).setData(data);
    else {
      m.addSource("route", { type: "geojson", data });
      for (const [id, width, color] of [
        ["outline", 8, "#fff"],
        ["line", 4, "#f4602e"],
      ] as const)
        m.addLayer({
          id,
          type: "line",
          source: "route",
          layout: { "line-cap": "round", "line-join": "round" },
          paint: { "line-color": color, "line-width": width },
        });
    }
  }, [ready, key]);
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    const markers = places.map((p, i) => {
      const b = document.createElement("button");
      b.className = "pin" + (p.id === selected ? " chosen" : "");
      b.title = p.name;
      b.innerText = String(i + 1);
      b.onclick = (e) => {
        e.stopPropagation();
        select?.(p.id);
      };
      const marker = new Marker({ element: b })
        .setLngLat([p.lng, p.lat])
        .addTo(m);
      if (p.id === selected) {
        marker
          .setPopup(
            new maplibre.Popup({
              offset: 22,
              closeButton: false,
              closeOnClick: false,
            }).setText(p.name),
          )
          .togglePopup();
        m.easeTo({ center: [p.lng, p.lat], duration: 400 });
      }
      return marker;
    });
    return () => markers.forEach((x) => x.remove());
  }, [key, selected, ready]);
  useEffect(() => {
    const m = map.current;
    if (!m || !point || !Number.isFinite(point.lat + point.lng)) return;
    const loc: [number, number] = [
      Math.max(-180, Math.min(180, point.lng)),
      Math.max(-85, Math.min(85, point.lat)),
    ];
    const pin = new Marker({ color: invalid ? "#dc2626" : "#176553" })
      .setLngLat(loc)
      .addTo(m);
    m.easeTo({ center: loc, duration: 250 });
    return () => {
      pin.remove();
    };
  }, [point?.lat, point?.lng, invalid, ready]);
  return (
    <section className={"map " + (invalid ? "invalid" : "")}>
      <div ref={el} className="absolute inset-0" />
      {failed && (
        <span className="mapError">
          Карта недоступна · координати можна ввести вручну
        </span>
      )}
      <div className="controls">
        <button
          title="Збільшити"
          type="button"
          onClick={() => map.current?.zoomIn()}
        >
          <Plus />
        </button>
        <button
          type="button"
          title="Зменшити"
          onClick={() => map.current?.zoomOut()}
        >
          <Minus />
        </button>
        <button type="button" title="Показати маршрут" onClick={fit}>
          <LocateFixed />
        </button>
      </div>
      {!pick && (
        <button
          className="expand"
          title="На весь екран"
          onClick={() =>
            document.fullscreenElement
              ? document.exitFullscreen()
              : el.current?.parentElement?.requestFullscreen?.()
          }
        >
          <Expand />
        </button>
      )}
    </section>
  );
}

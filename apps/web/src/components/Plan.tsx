import { type Board, days, distance, lengthKm } from "@trip/shared";
import {
  ChevronUp,
  ChevronDown,
  MapPin,
  Route,
  Wallet,
  Plus,
  GripVertical,
  Clock3,
  MoreHorizontal,
} from "lucide-react";
import { useState, useRef } from "react";
import { Art } from "./Art";
import MapPanel from "./Map";
import { cash, dates } from "../lib/data";
import type { Modal } from "./Forms";
export function Plan({
  trip,
  day,
  setDay,
  edit,
  open,
  reorder,
}: {
  trip: Board;
  day: number;
  setDay: (d: number) => void;
  edit: boolean;
  open: (m: Modal) => void;
  reorder: (a: string[], b: string[]) => void;
}) {
  const [map, show] = useState(false),
    [selected, select] = useState<string>();
  const places = trip.places.filter((p) => p.day === day),
    drag = useRef("");
  const money = (n: number) => cash(n, trip.currency);
  function move(from: string, to: number) {
    const ids = places.map((p) => p.id),
      i = ids.indexOf(from);
    if (!edit || i < 0 || i === to || to < 0 || to >= ids.length) return;
    const order = [...ids];
    order.splice(i, 1);
    order.splice(to, 0, from);
    reorder(order, ids);
  }
  return (
    <>
      <div className="switch">
        <button className={!map ? "active" : ""} onClick={() => show(false)}>
          Список
        </button>
        <button className={map ? "active" : ""} onClick={() => show(true)}>
          Карта
        </button>
      </div>
      <div className={"workspace " + (map ? "showMap" : "")}>
        <aside>
          <div className="days">
            {Array.from(
              { length: days(trip.starts_on, trip.ends_on) },
              (_, i) => (
                <button
                  className={day === i + 1 ? "active" : ""}
                  key={i}
                  onClick={() => {
                    setDay(i + 1);
                    select(undefined);
                  }}
                >
                  День {i + 1}
                  <span>{dates(trip.starts_on, i + 1)}</span>
                </button>
              ),
            )}
          </div>
          <div className="summary row">
            <MapPin />
            {places.length} місць <i /> <Route />
            {lengthKm(places).toFixed(1)} км <i /> <Wallet />
            {money(places.reduce((a, p) => a + p.cost, 0))}
            {edit && (
              <button
                className="ml-auto add"
                onClick={() => open({ kind: "place" })}
              >
                <Plus />
                Додати місце
              </button>
            )}
          </div>
          <div className="timeline">
            {places.map((p, i) => (
              <div key={p.id}>
                {i > 0 && (
                  <div className="distance">
                    {distance(places[i - 1], p).toFixed(1)} км
                  </div>
                )}
                <article
                  id={"p" + p.id}
                  className={selected === p.id ? "selected" : ""}
                  draggable={edit}
                  onDragStart={() => (drag.current = p.id)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    move(drag.current, i);
                  }}
                >
                  <b className="num">{i + 1}</b>
                  {edit && (
                    <div className="grip">
                      <GripVertical />
                      <button
                        aria-label="Вище"
                        disabled={!i}
                        onClick={() => move(p.id, i - 1)}
                      >
                        <ChevronUp />
                      </button>
                      <button
                        aria-label="Нижче"
                        disabled={i === places.length - 1}
                        onClick={() => move(p.id, i + 1)}
                      >
                        <ChevronDown />
                      </button>
                    </div>
                  )}
                  <button
                    className="place"
                    onClick={() => {
                      select(p.id);
                      if (innerWidth < 850) show(true);
                    }}
                  >
                    <Art name={p.name} />
                    <div>
                      <h3>{p.name}</h3>
                      <div className="row">
                        {p.visit_time && (
                          <>
                            <Clock3 />
                            {p.visit_time}
                            <i />
                          </>
                        )}
                        {p.cost ? money(p.cost) : "Безкоштовно"}
                      </div>
                      <p>{p.note}</p>
                    </div>
                  </button>
                  {edit && (
                    <button
                      className="more"
                      title="Редагувати місце"
                      onClick={() => open({ kind: "place", data: p })}
                    >
                      <MoreHorizontal />
                    </button>
                  )}
                </article>
              </div>
            ))}
            {!places.length && (
              <p className="box">На цей день ще немає місць.</p>
            )}
          </div>
        </aside>
        <MapPanel
          places={places}
          selected={selected}
          select={(value) => {
            select(value);
            document
              .getElementById("p" + value)
              ?.scrollIntoView({ block: "nearest", behavior: "smooth" });
          }}
        />
      </div>
    </>
  );
}

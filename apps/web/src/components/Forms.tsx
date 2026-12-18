import { useState, type FormEvent } from "react";
import {
  days,
  tripSchema,
  expenseSchema,
  placeSchema,
  itemSchema,
  split,
  search,
  type Board,
  type Expense,
  type Place,
  type Item,
} from "@trip/shared";
import { X, Search, Trash2 } from "lucide-react";
import MapPanel from "./Map";
import { dates } from "../lib/data";
export type Modal = {
  kind: "create" | "update" | "item" | "expense" | "place" | "share";
  data?: Place | Item | Expense;
};
export type Save = (op: string, p?: object) => Promise<void>;
export function Dialog({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: React.ReactNode;
}) {
  return (
    <div
      className="veil"
      onKeyDown={(e) => {
        if (e.key === "Escape") close();
      }}
    >
      <section role="dialog" aria-label={title} className="dialog">
        <div className="row justify-between">
          <h2>{title}</h2>
          <button onClick={close} aria-label="Закрити">
            <X />
          </button>
        </div>
        {children}
      </section>
    </div>
  );
}
export function Form({
  modal,
  trip,
  day,
  close,
  save,
  owner,
  busy,
}: {
  modal: Modal;
  trip: Board | null;
  day: number;
  close: () => void;
  save: Save;
  owner: boolean;
  busy: boolean;
}) {
  const { kind: k, data } = modal;
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [results, setResults] = useState<Awaited<ReturnType<typeof search>>>(
    [],
  );
  const [hint, setHint] = useState("");
  const [q, setQ] = useState("");
  const [fields, set] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      Object.entries(data || (k === "update" ? trip : null) || {}).map(
        ([key, v]) => [key, String(v ?? "")],
      ),
    ),
  );
  const change = (key: string, value: string) => {
    set((s) => ({ ...s, [key]: value }));
    setErrors((s) => ({ ...s, [key]: "" }));
  };
  const field = (
    key: string,
    label: string,
    type = "text",
    fallback = "",
    options?: string[][],
  ) => {
    const props = {
      name: key,
      value: fields[key] ?? fallback,
      onChange: (e: { target: { value: string } }) =>
        change(key, e.target.value),
    };
    return (
      <label>
        {label}
        {options ? (
          <select {...props}>
            {options.map(([v, n]) => (
              <option key={v} value={v}>
                {n}
              </option>
            ))}
          </select>
        ) : (
          <input
            {...props}
            type={type}
            step={type === "number" ? "any" : undefined}
          />
        )}
        {errors[key] && <small>{errors[key]}</small>}
      </label>
    );
  };
  const members = trip?.members.map((m) => [m.user_id, m.label]) || [];
  const [users, setUsers] = useState(
    (data as Expense)?.shares?.map((s) => s.user_id) ||
      members.map((m) => m[0]),
  );
  const number = (key: string) =>
    fields[key]?.trim() ? Number(fields[key]) : NaN;
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget));
    const result =
      k === "place"
        ? placeSchema.safeParse({
            ...f,
            day: Number(f.day),
            lat: number("lat"),
            lng: number("lng"),
            cost: Number(f.cost),
          })
        : k === "expense"
          ? expenseSchema.safeParse({ ...f, amount: number("amount"), users })
          : k === "item"
            ? itemSchema.safeParse({
                ...f,
                checked: (data as Item)?.checked || false,
                assignee: f.assignee || null,
              })
            : tripSchema.safeParse(f);
    if (!result.success) {
      setErrors(
        Object.fromEntries(
          result.error.issues.map((x) => [x.path[0], x.message]),
        ),
      );
      return;
    }
    save(k, {
      ...result.data,
      id: data?.id,
      ...(k === "expense" ? { shares: split(number("amount"), users) } : {}),
    });
  }
  const pick = ({
    lat,
    lng,
    name,
  }: {
    lat: number;
    lng: number;
    name?: string;
  }) => {
    set((s) => ({
      ...s,
      lat: String(lat),
      lng: String(lng),
      name: name || s.name || "Нова точка",
    }));
    setErrors({});
    setResults([]);
  };
  async function find() {
    setHint("Шукаємо…");
    setResults([]);
    try {
      const hits = await search(q);
      setResults(hits);
      setHint(hits.length ? "" : "Нічого не знайдено");
    } catch {
      setHint("Пошук недоступний. Оберіть точку вручну.");
    }
  }
  return (
    <Dialog
      title={
        k === "create"
          ? "Нова поїздка"
          : k === "update"
            ? "Налаштування поїздки"
            : (data ? "Редагувати " : "Додати ") +
              (k === "place" ? "місце" : k === "expense" ? "витрату" : "річ")
      }
      close={close}
    >
      <form onSubmit={submit} noValidate>
        {k === "place" && trip ? (
          <>
            <div className="row">
              <input
                placeholder="Пошук місця"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    find();
                  }
                }}
              />
              <button type="button" className="secondary" onClick={find}>
                <Search />
                Знайти
              </button>
            </div>
            {hint}
            {results.map((x, i) => (
              <button type="button" key={i} onClick={() => pick(x)}>
                {x.label}
              </button>
            ))}
            <MapPanel
              places={trip.places.filter((p) => p.day === day)}
              pick={pick}
              point={{ lat: number("lat"), lng: number("lng") }}
              invalid={!!(errors.lat || errors.lng)}
            />
            {field("name", "Назва")}
            <div className="pair">
              {field("lat", "Широта", "number")}
              {field("lng", "Довгота", "number")}
            </div>
            <div className="pair">
              {field(
                "day",
                "День",
                "",
                String(day),
                Array.from(
                  { length: days(trip.starts_on, trip.ends_on) },
                  (_, i) => [String(i + 1), dates(trip.starts_on, i + 1)],
                ),
              )}
              {field("visit_time", "Час", "time")}
            </div>
            {field("note", "Нотатка")}
            {field("cost", "Вартість, " + trip.currency, "number", "0")}
          </>
        ) : k === "expense" ? (
          <>
            <div className="pair">
              {field("amount", "Сума, " + trip?.currency, "number")}
              {field("category", "Категорія")}
            </div>
            {field("description", "Опис")}
            {field("paid_by", "Хто платив", "", members[0][0], members)}
            <strong>Порівну між учасниками</strong>
            {members.map(([id, label]) => (
              <label className="row" key={id}>
                <input
                  type="checkbox"
                  checked={users.includes(id)}
                  onChange={(e) =>
                    setUsers(
                      e.target.checked
                        ? [...users, id]
                        : users.filter((x) => x !== id),
                    )
                  }
                />
                {label}{" "}
                {users.includes(id) &&
                  Number.isFinite(number("amount")) &&
                  split(number("amount"), users).find((x) => x.user_id === id)
                    ?.share}
              </label>
            ))}
            <small>{errors.users}</small>
          </>
        ) : k === "item" ? (
          <>
            {field("title", "Назва")}
            {field("assignee", "Відповідальний", "", "", [
              ["", "Не призначено"],
              ...members,
            ])}
          </>
        ) : (
          <>
            {field("name", "Назва")}
            <div className="pair">
              {field("starts_on", "Початок", "date")}
              {field("ends_on", "Завершення", "date")}
            </div>
            {field(
              "currency",
              "Валюта",
              "",
              "EUR",
              Array.from(
                new Set([
                  fields.currency || "EUR",
                  "EUR",
                  "UAH",
                  "USD",
                  "PLN",
                  "GBP",
                  "CZK",
                  "JPY",
                  "CHF",
                  "CAD",
                  "TRY",
                ]),
              ).map((x) => [x, x]),
            )}
          </>
        )}
        <div className="row justify-between">
          {(data || (k === "update" && owner)) && (
            <button
              type="button"
              disabled={busy}
              className="danger"
              onClick={() =>
                confirm("Видалити без можливості відновлення?") &&
                save(data ? "delete_" + k : "delete", { id: data?.id })
              }
            >
              <Trash2 />
              Видалити
            </button>
          )}
          <button disabled={busy} className="primary ml-auto">
            Зберегти
          </button>
        </div>
      </form>
    </Dialog>
  );
}

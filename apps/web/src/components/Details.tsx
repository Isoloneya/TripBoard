import { useState } from "react";
import { Copy, Plus, Trash2, MoreHorizontal } from "lucide-react";
import { budget, type Board } from "@trip/shared";
import { labels, cash } from "../lib/data";
import type { Modal, Save } from "./Forms";
export function CopyLink({ path }: { path: string }) {
  const [copied, setCopied] = useState(false);
  const value = location.origin + path;
  return (
    <div className="row grow min-w-0">
      <input readOnly value={value} onFocus={(e) => e.target.select()} />
      <button
        title="Копіювати"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(value);
            setCopied(true);
          } catch {
            prompt("Скопіюйте посилання", value);
          }
        }}
      >
        {copied ? "Скопійовано" : <Copy />}
      </button>
    </div>
  );
}
export function Details({
  tab,
  trip,
  edit,
  owner,
  busy,
  save,
  open,
}: {
  tab: string;
  trip: Board;
  edit: boolean;
  owner: boolean;
  busy: boolean;
  save: Save;
  open: (m: Modal) => void;
}) {
  const totals = budget(trip.members, trip.expenses);
  const money = (n: number) => cash(n, trip.currency);
  const heading = (name: string, kind: "item" | "expense") => (
    <div className="row justify-between">
      <h2>{name}</h2>
      {edit && (
        <button className="primary" onClick={() => open({ kind })}>
          <Plus />
          Додати {kind === "item" ? "річ" : "витрату"}
        </button>
      )}
    </div>
  );
  return tab === "budget" ? (
    <div className="columns">
      <div className="box">
        {heading("Витрати", "expense")}
        {trip.expenses.map((e) => (
          <button
            disabled={!edit}
            key={e.id}
            className="entry"
            onClick={() => open({ kind: "expense", data: e })}
          >
            <span>
              <h3>{e.description || e.category}</h3>
              {e.category} ·{" "}
              {trip.members.find((m) => m.user_id === e.paid_by)?.label}
            </span>
            <strong>{money(e.amount)}</strong>
          </button>
        ))}
      </div>
      <div className="box">
        <p>Усього витрачено</p>
        <h1>{money(totals.total)}</h1>
        <h2 className="mt-6">Баланс учасників</h2>
        {totals.rows.map((m) => (
          <div className="entry" key={m.user_id}>
            <div>
              <h3>{m.label}</h3>Сплачено {money(m.paid)}
            </div>
            <strong className={m.balance < 0 ? "danger" : "green"}>
              {m.balance > 0 ? "+" : ""}
              {money(m.balance)}
            </strong>
          </div>
        ))}
        <p>Плюс — отримати, мінус — повернути.</p>
      </div>
    </div>
  ) : tab === "checklist" ? (
    <div className="box mt-6">
      {heading(
        "Речі · " +
          trip.items.filter((i) => i.checked).length +
          "/" +
          trip.items.length,
        "item",
      )}
      {trip.items.map((item) => (
        <div className="entry" key={item.id}>
          <label className="row">
            <input
              type="checkbox"
              disabled={!edit || busy}
              checked={item.checked}
              onChange={() => save("item", { ...item, checked: !item.checked })}
            />
            <span className={item.checked ? "line-through" : ""}>
              {item.title}
            </span>
          </label>
          <button
            disabled={!edit}
            onClick={() => open({ kind: "item", data: item })}
          >
            {trip.members.find((m) => m.user_id === item.assignee)?.label ||
              "Не призначено"}{" "}
            {edit && <MoreHorizontal />}
          </button>
        </div>
      ))}
    </div>
  ) : (
    <div className="columns">
      <div className="box">
        <h2>Учасники</h2>
        {trip.members.map((m) => (
          <div className="entry" key={m.user_id}>
            <h3>{m.label}</h3>
            {owner && m.role !== "owner" ? (
              <div className="row">
                <select
                  disabled={busy}
                  value={m.role}
                  onChange={(e) =>
                    save("role", { id: m.user_id, role: e.target.value })
                  }
                >
                  <option value="editor">Редактор</option>
                  <option value="viewer">Читач</option>
                </select>
                <button
                  title="Видалити"
                  disabled={busy}
                  onClick={() =>
                    confirm("Видалити учасника?") &&
                    save("remove", { id: m.user_id })
                  }
                >
                  <Trash2 />
                </button>
              </div>
            ) : (
              labels[m.role]
            )}
          </div>
        ))}
      </div>
      {owner && (
        <div className="box">
          <h2>Запрошення</h2>
          <p>Одноразове посилання діє 7 днів.</p>
          <div className="row mt-4 flex-wrap">
            {["viewer", "editor"].map((r) => (
              <button
                key={r}
                disabled={busy}
                className="secondary"
                onClick={() => save("invite", { role: r })}
              >
                <Plus />
                {r === "viewer" ? "Читач" : "Редактор"}
              </button>
            ))}
          </div>
          {trip.invites.map((i) => (
            <div className="entry" key={i.token}>
              {i.role === "editor" ? "Редактор" : "Читач"}
              <CopyLink path={"/invite/" + i.token} />
              <button
                title="Скасувати"
                disabled={busy}
                onClick={() => save("revoke", { id: i.token })}
              >
                <Trash2 />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

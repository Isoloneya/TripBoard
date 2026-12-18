import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Board, Trip } from "./schemas";
export { createClient };
export const errorText = (e: unknown) => {
  const msg = String((e as Error)?.message || e);
  for (const [key, value] of Object.entries({
    "invalid input syntax for type uuid": "Недійсне посилання.",
    conflict: "Порядок змінився. План оновлено.",
    occupied: "Спершу перенесіть місця з видалених днів.",
    invalid_invite: "Запрошення використано, прострочено або ви вже учасник.",
    denied: "Недостатньо прав.",
    shares: "Сума часток не збігається.",
    foreign: "Учасник має витрати або призначені речі.",
    Invalid: "Перевірте пошту та пароль.",
    confirmed: "Підтвердьте пошту.",
    fetch: "Немає зв’язку. Спробуйте ще раз.",
    registered: "Цю адресу вже зареєстровано.",
    offline: "Офлайн · доступний лише перегляд",
    demo: "Додайте ключі Supabase для входу або реєстрації.",
  }))
    if (msg.includes(key)) return value;
  return "Не вдалося виконати дію. Перевірте дані й повторіть.";
};
export class Api {
  constructor(public client: SupabaseClient | null) {}
  private async call(name: string, args: Record<string, unknown> = {}) {
    if (!this.client) {
      const r = await fetch("/api/demo", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name, args }),
      });
      const body = await r.json();
      if (!r.ok) throw Error(body.error);
      return body;
    }
    const { data, error } =
      name === "list"
        ? await this.client
            .from("trips")
            .select("id,name,starts_on,ends_on,currency")
            .order("starts_on")
        : await this.client.rpc(name, args);
    if (error) throw error;
    return data;
  }
  list(): Promise<Trip[]> {
    return this.call("list");
  }
  read(t: string): Promise<Board | null> {
    return this.call("read_board", { t });
  }
  published(token: string): Promise<Board | null> {
    return this.call("public_trip", { token });
  }
  change(op: string, t: string | null, p: object = {}): Promise<string> {
    return this.call("change_board", { op, t, p });
  }
  reorder(
    trip_id: string,
    day: number,
    ids: string[],
    expected: string[],
  ): Promise<string> {
    return this.call("reorder_places", { trip_id, day, ids, expected });
  }
}

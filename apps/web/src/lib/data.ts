import { Api, createClient } from "@trip/shared";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL,
  key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
export const db = new Api(url && key ? createClient(url, key) : null);
export const demo = !url && process.env.NODE_ENV === "development";
export const dates = (date: string, day = 1) =>
  new Date(Date.parse(date) + (day - 1) * 86400000)
    .toLocaleDateString("uk-UA", {
      timeZone: "UTC",
      day: "numeric",
      month: "short",
    })
    .replace(".", "");
export const cash = (n: number, c: string) =>
  n.toLocaleString("uk-UA", {
    style: "currency",
    currency: c,
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
export const labels = { owner: "Власник", editor: "Редактор", viewer: "Читач" };
export const demoId = "20000000-0000-4000-8000-000000000000";

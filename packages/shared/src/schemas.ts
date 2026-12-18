import { z } from "zod";
const title = z
  .string()
  .trim()
  .min(1, "Вкажіть назву")
  .max(100, "До 100 символів");
export const days = (start: string, end: string) =>
  1 + (Date.parse(end) - Date.parse(start)) / 86400000;
export const tripSchema = z
  .object({
    name: title.min(2, "Від 2 символів"),
    starts_on: z.iso.date("Вкажіть дату"),
    ends_on: z.iso.date("Вкажіть дату"),
    currency: z.string().regex(/^[A-Z]{3}$/, "Код валюти"),
  })
  .refine(
    (t) =>
      days(t.starts_on, t.ends_on) >= 1 && days(t.starts_on, t.ends_on) <= 60,
    { path: ["ends_on"], message: "Оберіть період від 1 до 60 днів" },
  );
const money = z
  .number("Вкажіть суму")
  .min(0, "Від 0")
  .max(1e7, "До 10 000 000")
  .multipleOf(0.01, "До двох знаків після коми");
export const placeSchema = z.object({
  name: title,
  day: z.number().int().min(1).max(60),
  lat: z.number("Оберіть точку").min(-90, "Від −90").max(90, "До 90"),
  lng: z.number("Оберіть точку").min(-180, "Від −180").max(180, "До 180"),
  visit_time: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Вкажіть час")
    .or(z.literal("")),
  cost: money,
  note: z.string().max(2000, "До 2000 символів"),
});
export const expenseSchema = z.object({
  category: title,
  description: z.string().max(500, "До 500 символів"),
  amount: money.positive("Сума має бути більшою за 0"),
  paid_by: z.uuid(),
  users: z
    .array(z.uuid())
    .min(1, "Оберіть учасників")
    .refine((a) => new Set(a).size === a.length, "Повтор учасника"),
});
export const itemSchema = z.object({
  title,
  checked: z.boolean(),
  assignee: z.uuid().nullable(),
});
export type Trip = z.infer<typeof tripSchema> & { id: string };
export type Place = z.infer<typeof placeSchema> & {
  id: string;
  position: number;
};
export type Member = {
  user_id: string;
  label: string;
  role: "owner" | "editor" | "viewer";
};
export type Expense = Omit<z.infer<typeof expenseSchema>, "users"> & {
  id: string;
  shares: { user_id: string; share: number }[];
};
export type Item = z.infer<typeof itemSchema> & { id: string };
export type Board = Trip & {
  places: Place[];
  members: Member[];
  expenses: Expense[];
  items: Item[];
  share_token?: string;
  invites: { token: string; role: string; expires_at: string }[];
};

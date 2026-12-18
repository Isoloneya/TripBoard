import type { Expense, Member } from "./schemas";
export function split(amount: number, users: string[]) {
  if (!users.length || new Set(users).size !== users.length)
    throw Error("Оберіть учасників");
  const cents = Math.round(amount * 100);
  return users.map((user_id, i) => ({
    user_id,
    share:
      (Math.floor(cents / users.length) + Number(i < cents % users.length)) /
      100,
  }));
}
export function budget(members: Member[], expenses: Expense[]) {
  const rows = members.map((m) => {
    let paid = 0,
      owed = 0;
    for (const e of expenses) {
      if (m.user_id === e.paid_by) paid += Math.round(100 * e.amount);
      for (const s of e.shares)
        if (s.user_id === m.user_id) owed += Math.round(100 * s.share);
    }
    return { ...m, paid: paid / 100, balance: (paid - owed) / 100 };
  });
  return {
    rows,
    total: expenses.reduce((a, e) => a + Math.round(e.amount * 100), 0) / 100,
  };
}

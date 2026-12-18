import { chromium } from "playwright";
import { existsSync } from "node:fs";
const local =
  process.env.CHROMIUM_PATH ||
  (existsSync(chromium.executablePath())
    ? chromium.executablePath()
    : process.env.LOCALAPPDATA +
      "/ms-playwright/chromium-1248/chrome-win64/chrome.exe");
const browser = await chromium.launch({
  executablePath: existsSync(local) ? local : undefined,
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 1060 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.setDefaultTimeout(12000);
  await p.goto(process.env.BASE_URL || "http://127.0.0.1:3001");
  await p.waitForSelector(".pin", { timeout: 40000 });
  await p.waitForTimeout(9000);
  await p.screenshot({ path: "docs/map.png" });
  await p.getByText("Бюджет", { exact: true }).click();
  await p.getByText("Баланс учасників").waitFor();
  await p.screenshot({ path: "docs/budget.png" });
  const click = (t) => p.getByText(t, { exact: true }).first().click();
  const fill = (key, v) => p.locator('[name="' + key + '"]').fill(v);
  const wait = (t) => p.getByText(t, { exact: true }).first().waitFor();
  const submit = async () => {
    await click("Зберегти");
    await p.locator("[role=dialog]").waitFor({ state: "detached" });
  };
  await click("Мої поїздки");
  await click("Нова поїздка");
  await fill("name", "Перевірка");
  await fill("starts_on", "2027-06-02");
  await fill("ends_on", "2027-06-01");
  await click("Зберегти");
  await wait("Оберіть період від 1 до 60 днів");
  await fill("ends_on", "2027-06-03");
  await submit();
  await wait("Додати місце");
  for (const [i, name] of ["Музей", "Парк"].entries()) {
    await click("Додати місце");
    await fill("name", name);
    await fill("lat", "91");
    await fill("lng", String(30 + i / 100));
    await click("Зберегти");
    await wait("До 90");
    await fill("lat", "50");
    await submit();
    await wait(name);
  }
  await p.locator("article").first().dragTo(p.locator("article").last());
  await p.locator("article").first().getByText("Парк").waitFor();
  await p.getByRole("button", { name: "Поділитися" }).click();
  await click("Створити посилання");
  const url = await p.locator("[readonly]").inputValue();
  const guest = await browser.newPage();
  await guest.goto(url);
  await guest.getByText("Парк", { exact: true }).first().waitFor();
  if (await guest.locator("nav,.more,.add").count())
    throw Error("Public editing");
  await p.bringToFront();
  if (!(await p.locator("[role=dialog]").count()))
    await p.getByRole("button", { name: "Поділитися" }).click();
  await click("Закрити доступ");
  await wait("Створити посилання");
  await guest.reload();
  await guest.getByText(/Посилання недійсне/).waitFor();
  await guest.close();
  await p.getByLabel("Закрити", { exact: true }).click();
  await click("Бюджет");
  await click("Додати витрату");
  await fill("amount", "12.34");
  await fill("category", "Транспорт");
  await submit();
  await p
    .getByText(/Транспорт/)
    .first()
    .waitFor();
  await click("Речі");
  await click("Додати річ");
  await fill("title", "Квитки");
  await submit();
  await p.locator("input[type=checkbox]").click();
  await wait("Речі · 1/1");
  await click("Учасники");
  await p.locator("button").filter({ hasText: "Редактор" }).click();
  await p.locator("[readonly]").waitFor();
  await click("Маршрут");
  await wait("Парк");
  await p.setViewportSize({ width: 390, height: 844 });
  await click("Карта");
  await p.locator(".map").waitFor();
  if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth))
    throw Error("Mobile overflow");
  await click("Список");
  await p.getByTitle("Налаштування").click();
  p.once("dialog", (d) => d.accept());
  await click("Видалити");
  await wait("Нова поїздка");
  if (errors.length) throw Error(errors.join(","));
  console.log("Journey passed");
} finally {
  await browser.close();
}

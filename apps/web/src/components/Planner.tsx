"use client";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { useState, useEffect } from "react";
import {
  type Board,
  type Trip,
  type Place,
  days,
  errorText,
} from "@trip/shared";
import {
  Map as Logo,
  ChevronRight,
  ChevronDown,
  CalendarDays,
  Users,
  Share2,
  Settings2,
  Route,
  Wallet,
  CheckSquare,
  Plus,
  LogOut,
} from "lucide-react";
import { db, demo, demoId, dates } from "../lib/data";
import { Art } from "./Art";
import { Dialog, Form, type Modal } from "./Forms";
import { Plan } from "./Plan";
import { Details, CopyLink } from "./Details";
const tabs = [
  ["", "Маршрут", Route],
  ["budget", "Бюджет", Wallet],
  ["checklist", "Речі", CheckSquare],
  ["members", "Учасники", Users],
] as const;
export default function Planner() {
  const path = usePathname(),
    router = useRouter();
  const [, page, id, tab = ""] = path.split("/"),
    pub = page === "share",
    auth = ["login", "register"].includes(page);
  const [trip, setTrip] = useState<Board | null>(null),
    [list, setList] = useState<Trip[]>([]);
  const [uid, user] = useState(""),
    [loading, load] = useState(true),
    [busy, lock] = useState(false),
    [message, say] = useState("");
  const [modal, open] = useState<Modal>(),
    [day, setDay] = useState(1),
    [menu, toggle] = useState(false);
  const [offline, disconnect] = useState(false);
  const base = "/trips/" + id;
  const role = trip?.members?.find((x) => x.user_id === uid)?.role,
    owner = role === "owner",
    edit = !pub && !offline && (owner || role === "editor");
  async function refresh() {
    if (page === "trips" && id) {
      const data = await db.read(id);
      if (!data) {
        router.replace("/trips");
        return;
      }
      setTrip(data);
      setDay((d) => Math.min(d, days(data.starts_on, data.ends_on)));
    } else if (page === "trips") setList(await db.list());
  }
  useEffect(() => {
    const update = () => disconnect(!navigator.onLine);
    update();
    window.addEventListener("offline", update);
    window.addEventListener("online", update);
    return () => {
      window.removeEventListener("offline", update);
      window.removeEventListener("online", update);
    };
  }, []);
  useEffect(() => {
    let active = true;
    async function init() {
      load(true);
      say("");
      open(undefined);
      toggle(false);
      setTrip(null);
      if (pub) {
        try {
          const b = await db.published(id);
          if (active) setTrip(b);
        } catch {
          if (active) setTrip(null);
        }
        return;
      }
      if (auth) return;
      const me = demo
        ? "10000000-0000-4000-8000-000000000001"
        : (await db.client?.auth.getSession())?.data.session?.user.id;
      if (!me) {
        router.replace(
          "/login" +
            (page === "invite" ? "?invite=" + encodeURIComponent(id) : ""),
        );
        return;
      }
      user(me);
      if (!page) {
        router.replace(demo ? "/trips/" + demoId : "/trips");
        return;
      }
      if (page === "trips") await refresh();
      else if (page !== "invite") router.replace("/trips");
    }
    init()
      .catch((e) => {
        if (active) {
          if (e.code === "22P02") router.replace("/trips");
          else say(errorText(e));
        }
      })
      .finally(() => active && load(false));
    return () => {
      active = false;
    };
  }, [path]);
  async function run(action: () => Promise<void>) {
    if (busy) return;
    lock(true);
    say("");
    try {
      if (offline) throw Error("offline");
      await action();
    } catch (e) {
      say(errorText(e));
      if ((e as Error).message.includes("conflict"))
        await refresh().catch(() => {});
    } finally {
      lock(false);
    }
  }
  function save(op: string, p: object = {}) {
    return run(async () => {
      const next = await db.change(op, trip?.id || null, p);
      if (!["publish", "unpublish"].includes(op)) open(undefined);
      if (["create", "join"].includes(op)) router.push("/trips/" + next);
      else if (op === "delete") router.replace("/trips");
      else {
        await refresh();
        if (op === "place") setDay((p as Place).day);
      }
    });
  }
  const register = page === "register";
  return (
    <>
      <header>
        <div className="wrap row">
          <Link href={pub ? path : "/trips"} className="brand">
            <span>
              <Logo size={23} />
            </span>
            TripBoard
          </Link>
          {!pub && !auth && (
            <>
              <div className="crumb row">
                <Link href="/trips">Мої поїздки</Link>
                {trip && (
                  <>
                    <ChevronRight />
                    {trip.name}
                  </>
                )}
              </div>
              <button className="ml-auto" onClick={() => toggle(!menu)}>
                <b className="avatar">
                  {trip?.members
                    .find((m) => m.user_id === uid)
                    ?.label[0]?.toUpperCase() || "Я"}
                </b>
                <ChevronDown />
              </button>
              {menu && (
                <div className="menu">
                  <Link href="/trips">Мої поїздки</Link>
                  <button
                    onClick={async () => {
                      await db.client?.auth.signOut();
                      router.replace("/login");
                    }}
                  >
                    <LogOut />
                    {demo ? "Вийти з демо" : "Вийти"}
                  </button>
                </div>
              )}
            </>
          )}
          {pub && <span className="ml-auto">Лише перегляд</span>}
        </div>
      </header>
      {offline && (
        <div className="warning">Офлайн · доступний лише перегляд</div>
      )}
      <main className="wrap">
        {loading ? (
          <p className="py-10">Завантаження…</p>
        ) : auth ? (
          <form
            className="box auth"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              run(async () => {
                if (!db.client) throw Error("demo");
                const input = {
                  email: String(f.get("email")),
                  password: String(f.get("password")),
                };
                const token = new URLSearchParams(location.search).get(
                  "invite",
                );
                const next = token
                  ? "/invite/" + encodeURIComponent(token)
                  : "/trips";
                const { data, error } = register
                  ? await db.client.auth.signUp({
                      ...input,
                      options: { emailRedirectTo: location.origin + next },
                    })
                  : await db.client.auth.signInWithPassword(input);
                if (error) throw error;
                if (!data.session) say("Перевірте пошту для підтвердження.");
                else router.replace(next);
              });
            }}
          >
            <h1>{register ? "Реєстрація" : "Вхід"}</h1>
            <label>
              Електронна пошта
              <input name="email" required type="email" />
            </label>
            <label>
              Пароль
              <input name="password" type="password" minLength={6} required />
            </label>
            <button className="primary" disabled={busy}>
              {register ? "Зареєструватися" : "Увійти"}
            </button>
            <Link
              href={
                (register ? "/login" : "/register") +
                (typeof window === "undefined" ? "" : location.search)
              }
            >
              {register ? "У мене є акаунт" : "Створити акаунт"}
            </Link>
            {demo && <Link href="/trips">Відкрити демо</Link>}
          </form>
        ) : page === "invite" ? (
          <div className="box auth">
            <h2>Запрошення до поїздки</h2>
            <button
              className="primary"
              disabled={busy}
              onClick={() => save("join", { id })}
            >
              Приєднатися
            </button>
            <Link href="/trips">Мої поїздки</Link>
          </div>
        ) : page === "trips" && !id ? (
          <>
            <div className="hero row justify-between">
              <h1>Мої поїздки</h1>
              <button
                disabled={offline}
                className="primary"
                onClick={() => open({ kind: "create" })}
              >
                <Plus />
                Нова поїздка
              </button>
            </div>
            <div className="trips">
              {list.map((t) => (
                <Link className="box" key={t.id} href={"/trips/" + t.id}>
                  <div className="row">
                    <Art name={t.id === demoId ? "Ейфелева" : ""} />
                    <div>
                      <h2>{t.name}</h2>
                      {dates(t.starts_on)} – {dates(t.ends_on)}{" "}
                      {t.ends_on.slice(0, 4)} · {t.currency}
                    </div>
                    <ChevronRight className="ml-auto" />
                  </div>
                </Link>
              ))}
            </div>
            {!list.length && <p>Тут з’являться ваші поїздки.</p>}
          </>
        ) : !trip ? (
          <p className="py-10">
            {pub
              ? "Посилання недійсне або власник закрив доступ."
              : "Поїздка недоступна."}
          </p>
        ) : (
          <>
            <div className="hero row justify-between">
              <div>
                <h1>{trip.name}</h1>
                <div className="meta row">
                  <CalendarDays />
                  {dates(trip.starts_on)} – {dates(trip.ends_on)}{" "}
                  {trip.ends_on.slice(0, 4)}
                  {!pub && (
                    <Link href={base + "/members"} className="row people">
                      <span>
                        {trip.members.slice(0, 4).map((m) => (
                          <b className="avatar" key={m.user_id}>
                            {m.label[0].toUpperCase()}
                          </b>
                        ))}
                      </span>
                      {trip.members.length} уч.
                    </Link>
                  )}
                </div>
              </div>
              <div className="row">
                {owner && (
                  <button
                    disabled={offline}
                    className="primary"
                    aria-label="Поділитися"
                    onClick={() => open({ kind: "share" })}
                  >
                    <Share2 />
                    <span>Поділитися</span>
                  </button>
                )}
                {edit && (
                  <button
                    className="secondary"
                    title="Налаштування"
                    onClick={() => open({ kind: "update" })}
                  >
                    <Settings2 />
                  </button>
                )}
              </div>
            </div>
            {!pub && (
              <nav>
                {tabs.map(([key, label, Icon]) => (
                  <Link
                    key={key}
                    className={tab === key ? "active" : ""}
                    href={base + (key ? "/" + key : "")}
                  >
                    <Icon />
                    {label}
                  </Link>
                ))}
              </nav>
            )}
            {pub || !tab ? (
              <Plan
                trip={trip}
                day={day}
                setDay={setDay}
                edit={edit}
                open={open}
                reorder={(ids, expected) =>
                  run(async () => {
                    await db.reorder(id, day, ids, expected);
                    await refresh();
                  })
                }
              />
            ) : (
              <Details
                tab={tab}
                trip={trip}
                edit={edit}
                owner={owner}
                busy={busy || offline}
                save={save}
                open={open}
              />
            )}
          </>
        )}
        {modal?.kind === "share" && trip ? (
          <Dialog title="Поділитися маршрутом" close={() => open(undefined)}>
            <p>
              За посиланням видно місця, час, вартість і нотатки. Лише перегляд.
            </p>
            {trip.share_token && (
              <CopyLink
                key={trip.share_token}
                path={"/share/" + trip.share_token}
              />
            )}
            <div className="row flex-wrap">
              <button
                className="primary"
                disabled={busy}
                onClick={() => save("publish")}
              >
                {trip.share_token ? "Оновити посилання" : "Створити посилання"}
              </button>
              {trip.share_token && (
                <button disabled={busy} onClick={() => save("unpublish")}>
                  Закрити доступ
                </button>
              )}
            </div>
          </Dialog>
        ) : (
          modal && (
            <Form
              modal={modal}
              trip={trip}
              day={day}
              close={() => open(undefined)}
              save={save}
              owner={owner}
              busy={busy}
            />
          )
        )}
        {message && (
          <button className="toast" onClick={() => say("")}>
            {message} ×
          </button>
        )}
      </main>
    </>
  );
}

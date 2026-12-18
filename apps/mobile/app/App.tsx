import { useEffect, useState } from "react";
import {
  View,
  Text,
  Pressable,
  ScrollView,
  TextInput,
  useColorScheme,
  StatusBar,
  SafeAreaView,
  Alert,
} from "react-native";
import NetInfo from "@react-native-community/netinfo";
import { api } from "../lib/client";
import { cached, store, forget } from "../offline/store";
import {
  type Board,
  type Trip,
  type Place,
  budget,
  placeSchema,
  days,
  errorText,
  distance,
} from "@trip/shared";
import DayMap, { download } from "../components/DayMap";

const tabs = ["План", "Карта", "Бюджет", "Речі"];
export default function App() {
  const dark = useColorScheme() === "dark",
    color = dark ? "#fefefe" : "#202531",
    backgroundColor = dark ? "#151821" : "#f6f7fa",
    card = dark ? "#262c39" : "#fff";
  const [uid, user] = useState(""),
    [email, mail] = useState(""),
    [password, pass] = useState(""),
    [online, net] = useState(false),
    [busy, lock] = useState(false);
  const [list, show] = useState<Trip[]>([]),
    [trip, set] = useState<Board>(),
    [day, choose] = useState(1),
    [tab, view] = useState(0),
    [selected, select] = useState<Place>();
  const [draft, form] = useState<Record<string, string>>(),
    [status, notify] = useState(""),
    [stale, mark] = useState(true);
  const points = trip?.places.filter((p) => p.day === day) || [];
  const role = trip?.members.find((m) => m.user_id === uid)?.role;
  const edit = online && !stale && (role === "owner" || role === "editor");
  const totals = budget(trip?.members || [], trip?.expenses || []);
  const label = (s: string, size = 15) => (
    <Text
      style={{ color, fontSize: size, fontWeight: size > 16 ? "700" : "500" }}
    >
      {s}
    </Text>
  );
  const panel = {
    backgroundColor: card,
    borderRadius: 14,
    padding: 15,
    gap: 8,
  };
  const button = (s: string, action: () => void, active = false) => (
    <Pressable
      key={s}
      disabled={busy}
      onPress={action}
      style={{
        ...panel,
        backgroundColor: active ? "#c53d12" : card,
        padding: 11,
      }}
    >
      <Text style={{ fontWeight: "700", color: active ? "white" : color }}>
        {s}
      </Text>
    </Pressable>
  );
  const field = (
    s: string,
    value: string,
    change: (v: string) => void,
    secret = false,
  ) => (
    <View key={s}>
      {label(s)}
      <TextInput
        style={{ ...panel, color, padding: 10 }}
        value={value}
        secureTextEntry={secret}
        autoCapitalize="none"
        onChangeText={change}
      />
    </View>
  );
  async function run(fn: () => Promise<void>) {
    if (busy) return;
    lock(true);
    try {
      await fn();
    } catch (e) {
      Alert.alert("TripBoard", errorText(e));
    } finally {
      lock(false);
    }
  }
  async function read(id: string) {
    let b: Board | null = null;
    if (online) {
      try {
        b = await api.read(id);
      } catch (e) {
        mark(true);
        set(cached(uid).find((x) => x.id === id));
        throw e;
      }
      if (!b) {
        forget(uid, id);
        set(undefined);
        show((l) => l.filter((x) => x.id !== id));
        throw Error("denied");
      }
      store(uid, b);
    } else b = cached(uid).find((x) => x.id === id) || null;
    if (!b) throw Error("offline");
    mark(!online);
    set(b);
    choose((d) => Math.min(d, days(b.starts_on, b.ends_on)));
  }
  useEffect(() => {
    const sub = api.client?.auth.onAuthStateChange((_, session) => {
      user(session?.user.id || "");
      if (!session) {
        set(undefined);
        show([]);
      }
    });
    const off = NetInfo.addEventListener((s) => {
      const ok = !!s.isConnected && s.isInternetReachable !== false;
      net(ok);
      if (!ok) {
        mark(true);
        form(undefined);
      }
    });
    return () => {
      sub?.data.subscription.unsubscribe();
      off();
    };
  }, []);
  useEffect(() => {
    if (!uid) return;
    let active = true;
    const snapshots = cached(uid);
    show(snapshots);
    if (online)
      api
        .list()
        .then((data) => {
          if (!active) return;
          show(data);
          for (const b of snapshots)
            if (!data.some((t) => t.id === b.id)) forget(uid, b.id);
          if (trip && !data.some((t) => t.id === trip.id)) set(undefined);
        })
        .catch(() => mark(true));
    return () => {
      active = false;
    };
  }, [uid, online, trip?.id]);
  const back = () => {
    form(undefined);
    select(undefined);
    view(0);
    choose(1);
    set(undefined);
    notify("");
  };
  const save = (op: string, p: object) =>
    run(async () => {
      if (!trip || !edit || !(await NetInfo.fetch()).isConnected)
        throw Error("offline");
      await api.change(op, trip.id, p);
      form(undefined);
      await read(trip.id);
    });
  const money = (n: number) => n.toFixed(2) + " " + trip?.currency;
  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor, paddingTop: StatusBar.currentHeight }}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: 18, gap: 14 }}
      >
        {label("TripBoard", 26)}
        {!online && label("Офлайн · лише збережені поїздки")}
        {!api.client ? (
          label(
            "Вкажіть EXPO_PUBLIC_SUPABASE_URL та EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY у .env.",
          )
        ) : !uid ? (
          <>
            {field("Пошта", email, mail)}
            {field("Пароль", password, pass, true)}
            {[false, true].map((register) =>
              button(
                register ? "Реєстрація" : "Увійти",
                () =>
                  run(async () => {
                    const auth = api.client!.auth;
                    const { data, error } = register
                      ? await auth.signUp({ email, password })
                      : await auth.signInWithPassword({ email, password });
                    if (error) throw error;
                    pass("");
                    if (!data.session) Alert.alert("Підтвердьте пошту");
                  }),
                !register,
              ),
            )}
          </>
        ) : !trip ? (
          <>
            {label("Мої поїздки", 22)}
            {list.map((t) => (
              <Pressable
                key={t.id}
                disabled={busy}
                style={panel}
                onPress={() => run(() => read(t.id))}
              >
                {label(t.name, 19)}
                {label(t.starts_on + " — " + t.ends_on)}
              </Pressable>
            ))}
            {!list.length &&
              label(
                online
                  ? "Створіть поїздку у вебверсії"
                  : "Немає збережених поїздок",
              )}
            {button("Вийти", () =>
              run(async () => {
                const { error } = await api.client!.auth.signOut({
                  scope: "local",
                });
                if (error) throw error;
                forget(uid);
              }),
            )}
          </>
        ) : (
          <>
            {button("‹ Мої поїздки", back)}
            {label(trip.name, 22)}
            {online &&
              button(
                stale ? "Оновити знімок для редагування" : "Оновити дані",
                () =>
                  run(async () => {
                    await read(trip.id);
                    select(undefined);
                    form(undefined);
                  }),
              )}
            <ScrollView horizontal contentContainerStyle={{ gap: 6 }}>
              {tabs.map((t, i) =>
                button(
                  t,
                  () => {
                    view(i);
                    form(undefined);
                    select(undefined);
                  },
                  tab === i,
                ),
              )}
            </ScrollView>
            {tab < 2 ? (
              <>
                <ScrollView horizontal contentContainerStyle={{ gap: 6 }}>
                  {Array.from(
                    { length: days(trip.starts_on, trip.ends_on) },
                    (_, i) =>
                      button(
                        "День " + (i + 1),
                        () => {
                          choose(i + 1);
                          select(undefined);
                          form(undefined);
                          notify("");
                        },
                        day === i + 1,
                      ),
                  )}
                </ScrollView>
                {(tab === 1 || draft) && (
                  <DayMap
                    key={day}
                    points={points}
                    selected={selected?.id}
                    select={select}
                    pick={
                      draft
                        ? (lng, lat) =>
                            form({
                              ...draft,
                              lat: String(lat),
                              lng: String(lng),
                              name: draft.name || "Нова точка",
                            })
                        : undefined
                    }
                  />
                )}
                {tab === 1 &&
                  online &&
                  !!points.length &&
                  button("Зберегти карту дня офлайн", () =>
                    run(() =>
                      download(uid + trip.id + "-" + day, points, notify),
                    ),
                  )}
                {!!status && label(status)}
                {selected && (
                  <View style={panel}>
                    {label(selected.name, 20)}
                    {label(selected.visit_time + " · " + money(selected.cost))}
                    {label(selected.note)}
                    {label(selected.lat + ", " + selected.lng)}
                    {button("Закрити", () => select(undefined))}
                  </View>
                )}
                {!tab &&
                  !draft &&
                  points.map((p, i) => (
                    <Pressable
                      key={p.id}
                      style={panel}
                      onPress={() => {
                        select(p);
                        view(1);
                      }}
                    >
                      {i > 0 &&
                        label(distance(points[i - 1], p).toFixed(1) + " км")}
                      {label(i + 1 + ". " + p.name, 18)}
                      {label(p.visit_time + " · " + money(p.cost))}
                      {label(p.note)}
                    </Pressable>
                  ))}
                {edit &&
                  (draft ? (
                    <>
                      {Object.entries({
                        name: "Назва",
                        lat: "Широта",
                        lng: "Довгота",
                        visit_time: "Час (ГГ:ХХ)",
                        note: "Нотатка",
                        cost: "Вартість",
                      }).map(([k, s]) =>
                        field(s, draft[k] || "", (v) =>
                          form({ ...draft, [k]: v }),
                        ),
                      )}
                      {button(
                        "Зберегти",
                        () => {
                          const result = placeSchema.safeParse({
                            ...draft,
                            day,
                            lat: parseFloat(draft.lat),
                            lng: parseFloat(draft.lng),
                            cost: Number(draft.cost),
                          });
                          if (!result.success)
                            return Alert.alert(
                              "Перевірте поля",
                              result.error.issues
                                .map((i) => i.message)
                                .join("\n"),
                            );
                          save("place", result.data);
                        },
                        true,
                      )}
                      {button("Скасувати", () => form(undefined))}
                    </>
                  ) : (
                    button(
                      "+ Додати місце",
                      () =>
                        form({ name: "", visit_time: "", note: "", cost: "0" }),
                      true,
                    )
                  ))}
              </>
            ) : tab === 2 ? (
              <>
                {label("Всього " + money(totals.total), 20)}
                {totals.rows.map((m) => (
                  <View key={m.user_id} style={panel}>
                    {label(m.label + " · баланс " + money(m.balance))}
                  </View>
                ))}
                {trip.expenses.map((e) => (
                  <View key={e.id} style={panel}>
                    {label(e.category + " · " + money(e.amount), 18)}
                    {label(
                      e.description +
                        " · " +
                        trip.members.find((m) => m.user_id === e.paid_by)
                          ?.label,
                    )}
                  </View>
                ))}
              </>
            ) : (
              trip.items.map((i) => (
                <Pressable
                  style={panel}
                  key={i.id}
                  disabled={!edit || busy}
                  onPress={() => save("item", { ...i, checked: !i.checked })}
                >
                  {label((i.checked ? "☑ " : "☐ ") + i.title, 18)}
                  {label(
                    trip.members.find((m) => m.user_id === i.assignee)?.label ||
                      "Без відповідального",
                  )}
                </Pressable>
              ))
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

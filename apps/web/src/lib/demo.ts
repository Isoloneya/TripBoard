import { PGlite } from "@electric-sql/pglite";
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
export const owner = "10000000-0000-4000-8000-000000000001";
export const editor = "10000000-0000-4000-8000-000000000002";
export const viewer = "10000000-0000-4000-8000-000000000003";
export const other = "10000000-0000-4000-8000-000000000004";
export const demoId = "20000000-0000-4000-8000-000000000000";
export async function database(root: string) {
  const db = new PGlite();
  await db.exec(`create role anon;create role authenticated;
 create schema auth;create table auth.users(id uuid primary key,email text);
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('test.uid',true),'')::uuid$$;
 insert into auth.users values('${owner}','Олена@demo'),('${editor}','Максим@demo'),('${viewer}','Софія@demo'),('${other}','Тарас@demo');`);
  const migrations = resolve(root, "supabase/migrations");
  for (const name of readdirSync(migrations).filter(file => file.endsWith(".sql")).sort()) {
    await db.exec(readFileSync(resolve(migrations, name), "utf8"));
  }
  await db.exec(`insert into trips values('${demoId}','Вікенд у Парижі','2027-05-14','2027-05-16','EUR');
 insert into trip_members values('${demoId}','${owner}','owner','Олена'),('${demoId}','${editor}','editor','Максим'),('${demoId}','${viewer}','viewer','Софія');
 insert into places(trip_id,day,position,name,lat,lng,note,cost,visit_time) values
 ('${demoId}',1,1,'Ейфелева вежа',48.85837,2.29448,'Квитки на другий поверх',23,'09:00'),
 ('${demoId}',1,2,'Тріумфальна арка',48.87378,2.295,'Панорама Єлисейських Полів',16,'11:30'),
 ('${demoId}',1,3,'Сад Тюїльрі',48.8637,2.3262,'Прогулянка та кава біля фонтану',0,'13:00'),
 ('${demoId}',1,4,'Лувр',48.86061,2.33764,'Вхід через скляну піраміду',22,'15:00'),
 ('${demoId}',1,5,'Собор Паризької Богоматері',48.853,2.3499,'Зустрічаємось на площі',0,'18:30'),
 ('${demoId}',2,1,'Монмартр',48.8865,2.343,'Прогулянка районом',0,'10:00'),
 ('${demoId}',3,1,'Люксембурзький сад',48.8462,2.3372,'Пікнік',0,'12:00');
 insert into checklist_items values(default,'${demoId}','Закордонні паспорти','${owner}',true),(default,'${demoId}','Павербанк','${editor}',false);
 insert into expenses values('30000000-0000-4000-8000-000000000001','${demoId}','${owner}',420,'Житло','Апартаменти'),('30000000-0000-4000-8000-000000000002','${demoId}','${editor}',75,'Їжа','Вечеря');
 insert into expense_shares select e.trip_id,e.id,m.user_id,e.amount/3 from expenses e join trip_members m using(trip_id);`);
  return db;
}
export function query(
  db: PGlite,
  user: string,
  name: string,
  a: Record<string, unknown> = {},
) {
  return db.transaction(async (tx) => {
    await tx.query("select set_config('test.uid',$1,true)", [user]);
    await tx.exec(
      user ? "set local role authenticated" : "set local role anon",
    );
    if (name === "list")
      return (
        await tx.query(
          "select id,name,starts_on::text,ends_on::text,currency from trips order by starts_on",
        )
      ).rows;
    const queries: Record<string, [string, unknown[]]> = {
      read_board: ["read_board($1)", [a.t]],
      public_trip: ["public_trip($1)", [a.token]],
      change_board: [
        "change_board($1,$2,$3)",
        [a.op, a.t, JSON.stringify(a.p)],
      ],
      reorder_places: [
        "reorder_places($1,$2,$3,$4)",
        [a.trip_id, a.day, a.ids, a.expected],
      ],
      trip_balance: ["(select jsonb_agg(x) from trip_balance($1) x)", [a.t]],
    };
    if (!Object.hasOwn(queries, name)) throw Error("denied");
    const [sql, args] = queries[name];
    return (
      await tx.query<{ value: unknown }>("select " + sql + " as value", args)
    ).rows[0].value;
  });
}

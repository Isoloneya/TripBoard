import { openDatabaseSync } from "expo-sqlite";
import type { Board } from "@trip/shared";
const db = openDatabaseSync("tripboard.db");
db.execSync(
  "create table if not exists snapshots(uid text, id text, data text not null, primary key(uid,id))",
);
export function cached(uid: string) {
  return db
    .getAllSync<{ data: string }>("select data from snapshots where uid=?", uid)
    .map((r) => JSON.parse(r.data) as Board);
}
export function store(uid: string, board: Board) {
  const { share_token, invites, ...data } = board;
  db.runSync(
    "insert or replace into snapshots values(?,?,?)",
    uid,
    board.id,
    JSON.stringify(data),
  );
}
export function forget(uid: string, id?: string) {
  if (id) db.runSync("delete from snapshots where uid=? and id=?", uid, id);
  else db.runSync("delete from snapshots where uid=?", uid);
}

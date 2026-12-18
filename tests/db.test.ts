import { test } from "node:test";
import assert from "node:assert/strict";
import {
  database,
  query,
  owner,
  editor,
  viewer,
  other,
  demoId as t,
} from "../apps/web/src/lib/demo";
import {
  split,
  budget,
  distance,
  tripSchema,
  type Board,
} from "../packages/shared/src";
test("money, dates and distance", () => {
  assert.deepEqual(
    split(10, [owner, editor, viewer]).map((s) => s.share),
    [3.34, 3.33, 3.33],
  );
  assert.ok(
    Math.abs(distance({ lat: 0, lng: 179 }, { lat: 0, lng: -179 }) - 222.39) <
      0.01,
  );
  assert.equal(
    tripSchema.safeParse({
      name: "Kyiv",
      currency: "UAH",
      starts_on: "2027-01-01",
      ends_on: "2027-03-02",
    }).success,
    false,
  );
});
test("migration, permissions, transactions and links", async () => {
  const db = await database(".");
  try {
    const read = async (u = owner) =>
      (await query(db, u, "read_board", { t })) as Board;
    const edit = (op: string, p: object = {}, u = owner) =>
      query(db, u, "change_board", { t, op, p });
    assert.equal(await read(other), null);
    assert.deepEqual(await query(db, other, "list"), []);
    await assert.rejects(edit("delete", {}, editor), /denied/);
    await assert.rejects(edit("invite", { role: "editor" }, editor), /denied/);
    await assert.rejects(
      edit("item", { title: "Test", checked: true }, viewer),
      /denied/,
    );
    await assert.rejects(
      query(db, "", "read_board", { t }),
      /permission denied/,
    );
    await assert.rejects(
      db.transaction(async (tx) => {
        await tx.exec("set local role authenticated");
        await tx.query("delete from places where trip_id=$1", [t]);
      }),
      /permission denied/,
    );
    await edit("invite", { role: "viewer" });
    const expired = (await read()).invites[0].token;
    await db.query(
      "update invites set expires_at=now()-interval '1 day' where token=$1",
      [expired],
    );
    await assert.rejects(
      edit("join", { id: expired }, other),
      /invalid_invite/,
    );
    const b = await read();
    await assert.rejects(
      edit("place", { ...b.places[0], lat: 91 }),
      /check constraint/,
    );
    await assert.rejects(edit("place", { ...b.places[0], day: 4 }), /occupied/);
    assert.equal((await read()).places.length, b.places.length);
    const totals = budget(b.members, b.expenses);
    assert.equal(totals.total, 495);
    const rows = (await query(db, viewer, "trip_balance", {
      t,
    })) as typeof totals.rows;
    for (const m of rows)
      assert.equal(
        m.balance,
        totals.rows.find((x) => x.user_id === m.user_id)?.balance,
      );
    await assert.rejects(
      edit("expense", { ...b.expenses[0], shares: [] }),
      /shares/,
    );
    assert.equal((await read()).expenses.length, 2);
    const expected = b.places.filter((p) => p.day === 1).map((p) => p.id);
    const order = () =>
      query(db, editor, "reorder_places", {
        trip_id: t,
        day: 1,
        ids: expected.toReversed(),
        expected,
      });
    await order();
    await assert.rejects(order(), /conflict/);
    assert.equal((await read()).places[0].id, expected.at(-1));
    await edit("publish");
    const token = (await read()).share_token;
    assert.ok(token);
    const pub = () => query(db, "", "public_trip", { token });
    assert.deepEqual(Object.keys((await pub()) as object).sort(), [
      "currency",
      "ends_on",
      "id",
      "name",
      "places",
      "starts_on",
    ]);
    await edit("publish");
    assert.equal(await pub(), null);
    assert.notEqual((await read()).share_token, token);
    await edit("unpublish");
    assert.equal((await read()).share_token, null);
    assert.equal(await pub(), null);
    await edit("invite", { role: "editor" });
    assert.deepEqual((await read(viewer)).invites, []);
    const id = (await read()).invites[0].token;
    await edit("join", { id }, other);
    assert.ok(await read(other));
    await assert.rejects(edit("join", { id }, other), /invalid_invite/);
    await edit("delete");
    assert.equal(await read(), null);
  } finally {
    await db.close();
  }
});

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import pg from "pg";
test("owner migration skips absent accounts, rejects mismatches and grants verified membership idempotently", async () => {
  const db = new pg.Client({
    connectionString: "postgresql://postgres:postgres@127.0.0.1:54322/postgres",
  });
  const sql = readFileSync(
    "supabase/migrations/202612250001_owner_administrator.sql",
    "utf8",
  ).replaceAll("cikramawan@gmail.com", "bootstrap-owner-fixture@example.test");
  const id = "5291bfea-2ea0-4e5c-9981-7909c8315799";
  await db.connect();
  try {
    await db.query("begin");
    assert.equal(
      (await db.query("select id from auth.users where id=$1", [id])).rowCount,
      0,
      "Test requires absent owner identity locally",
    );
    await db.query(sql);
    await db.query(
      "insert into auth.users(id,email) values($1,'synthetic@example.test')",
      [id],
    );
    await db.query("savepoint invalid");
    await assert.rejects(db.query(sql), /approved verified email/);
    await db.query("rollback to invalid");
    await db.query(
      "update auth.users set email='bootstrap-owner-fixture@example.test' where id=$1",
      [id],
    );
    await db.query("savepoint unverified");
    await assert.rejects(db.query(sql), /approved verified email/);
    await db.query("rollback to unverified");
    await db.query(
      "update auth.users set email_confirmed_at=now() where id=$1",
      [id],
    );
    await db.query(sql);
    await db.query(sql);
    assert.equal(
      (
        await db.query(
          "select user_id from learning_private.admins where user_id=$1",
          [id],
        )
      ).rowCount,
      1,
    );
  } finally {
    await db.query("rollback");
    await db.end();
  }
});

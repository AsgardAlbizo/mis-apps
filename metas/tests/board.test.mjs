import test from "node:test";
import assert from "node:assert/strict";
import { examples, left, saved, percent, money } from "../src/model.ts";
import {
  readLocal,
  writeLocal,
  readBackup,
  exportBoard,
  localKey,
} from "../src/storage.ts";
import { openBoard, makeHandler } from "../server.mjs";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable } from "node:stream";
const goals = examples("2027-01-01");
const original = { version: 1, goals };
test("Los importes se conservan en centavos hasta completar la meta", () => {
  const goal = structuredClone(goals[0]);
  goal.target = 125050;
  goal.entries = [{ amount: 30000, date: "2027-01-01", note: "" }];
  assert.equal(money(left(goal)), "$950.50");
  assert.equal(percent(saved(goal), goal.target), 24);
  goal.entries.push({ amount: 95049, date: "2027-01-02", note: "" });
  assert.equal(percent(saved(goal), goal.target), 99);
  goal.entries[1].amount++;
  assert.equal(left(goal), 0);
  assert.equal(percent(saved(goal), goal.target), 100);
});
test("Se mantiene el tablero al recargar y se rechazan ediciones desactualizadas", () => {
  const data = new Map([["planner", "independiente"]]);
  const store = {
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => data.set(k, v),
  };
  assert.equal(readLocal(store).goals, null);
  assert.equal(writeLocal(store, 0, goals), 1);
  assert.deepEqual(readLocal(store), original);
  assert.throws(() => writeLocal(store, 0, []));
  assert.equal(data.get("planner"), "independiente");
  assert.equal(writeLocal(store, 1, []), 2);
  assert.deepEqual(readLocal(store).goals, []);
  data.set(localKey, "{}");
  assert.throws(() => readLocal(store));
});
test("Solo se restauran respaldos válidos, incluidos los de la versión anterior", () => {
  assert.deepEqual(readBackup(exportBoard(original)), original);
  assert.deepEqual(readBackup(JSON.stringify(original)), original);
  for (const bad of [
    "abc",
    "{}",
    JSON.stringify({ ...original, goals: [goals[0], goals[0]] }),
    JSON.stringify({ ...original, goals: [{ ...goals[1], target: 1 }] }),
    JSON.stringify({
      ...original,
      goals: [{ ...goals[1], due: "2030-02-30" }],
    }),
  ])
    assert.throws(() => readBackup(bad));
});
test("La base de datos opcional persiste y no reemplaza una edición más reciente", () => {
  const dir = mkdtempSync(join(tmpdir(), "mis-metas-"));
  try {
    const path = join(dir, "temp.sqlite");
    const db = openBoard(path);
    const body = exportBoard({ version: 0, goals });
    assert.equal(db.save(body), 1);
    db.close();
    const again = openBoard(path);
    assert.equal(again.save(body), null);
    assert.deepEqual(again.read(), original);
    again.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
test("El servidor opcional limita la lectura a archivos de la aplicación y valida las escrituras", async () => {
  const db = openBoard(":memory:");
  const run = makeHandler(db, 3210);
  async function request(
    url,
    method = "GET",
    value = "",
    origin = "http://localhost:3210",
  ) {
    const req = Readable.from([Buffer.from(value)]);
    Object.assign(req, {
      method,
      url,
      headers: {
        host: "localhost:3210",
        "content-type": "application/json",
        origin,
      },
    });
    const res = {
      setHeader() {},
      writeHead(code) {
        this.code = code;
      },
      end(body) {
        this.body = body;
      },
    };
    await run(req, res);
    return res;
  }
  assert.match((await request("/")).body, /data-storage="server"/);
  assert.equal((await request("/../server.mjs")).code, 404);
  assert.equal(
    (await request("/api/board", "PUT", "{}", "https://example.org")).code,
    403,
  );
  assert.equal((await request("/api/board", "PUT", "{}")).code, 400);
  const first = exportBoard({ version: 0, goals });
  assert.equal((await request("/api/board", "PUT", first)).code, 200);
  assert.equal((await request("/api/board", "PUT", first)).code, 409);
  assert.deepEqual(JSON.parse((await request("/api/board")).body), original);
  db.close();
});

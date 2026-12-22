import "fake-indexeddb/auto";
import { it, expect } from "vitest";
import { createRepository, StaleStateError } from "../../src/storage";
import { openDB } from "idb";
import {
  parseBackup,
  serializeBackup,
} from "../../src/features/coaching/backup";
import { emptyState } from "../../src/domain";
it("stores and reloads profile, lesson progress and an unfinished session across repository instances", async () => {
  const name = crypto.randomUUID();
  const a = createRepository(name);
  expect(await a.load()).toEqual(emptyState);
  const state = {
    ...emptyState,
    player: {
      id: "p",
      name: "Ola",
      age: 11,
      preferredRole: "strzelec",
      preferredHand: "prawa",
      createdAt: "2026-10-06",
    },
    lessons: ["one"],
    draft: {
      id: "d",
      drillId: "point-basic",
      startedAt: "2026-10-06",
      difficulty: "średni" as const,
      plan: [{ distance: 7, mode: "point" as const }],
      results: [],
      score: 0,
      targetSize: 50,
      boundary: 40,
    },
  };
  await a.save(state);
  expect(await createRepository(name).load()).toEqual(state);
});

it("rejects stale saves and imports atomically without replacing history or recovery", async () => {
  const name = crypto.randomUUID();
  const a = createRepository(name),
    b = createRepository(name);
  await Promise.all([a.load(), b.load()]);
  const latest = { ...structuredClone(emptyState), lessons: ["routine"] };
  await a.save(latest);
  await expect(b.save(emptyState)).rejects.toBeInstanceOf(StaleStateError);
  await expect(b.restore(emptyState)).rejects.toBeInstanceOf(StaleStateError);
  expect(await a.load()).toEqual(latest);
  expect(await b.loadRecovery()).toBeUndefined();
  await b.load();
  await b.save({ ...latest, lessons: ["one"] });
  expect((await a.load()).lessons).toEqual(["one"]);
});

it("allows only one simultaneous writer of the same revision", async () => {
  const name = crypto.randomUUID();
  const a = createRepository(name),
    b = createRepository(name);
  await Promise.all([a.load(), b.load()]);
  const results = await Promise.allSettled([
    a.save({ ...emptyState, lessons: ["one"] }),
    b.save({ ...emptyState, lessons: ["routine"] }),
  ]);
  expect(
    results.filter((result) => result.status === "fulfilled"),
  ).toHaveLength(1);
  const failed = results.find((result) => result.status === "rejected");
  expect(failed?.status === "rejected" && failed.reason).toBeInstanceOf(
    StaleStateError,
  );
});

it("rejects an old UI snapshot even after a newer save in the same repository", async () => {
  const repo = createRepository(crypto.randomUUID());
  const first = await repo.load();
  const latest = { ...first, lessons: ["routine"] };
  await repo.save(latest, first);
  await expect(
    repo.save({ ...first, lessons: ["one"] }, first),
  ).rejects.toBeInstanceOf(StaleStateError);
  expect(await repo.load()).toEqual(latest);
});

it("adopts legacy data without a revision and protects it after the first write", async () => {
  const name = crypto.randomUUID();
  const db = await openDB(name, 1, {
    upgrade(db) {
      db.createObjectStore("state");
    },
  });
  await db.put("state", { ...emptyState, lessons: ["one"] }, "local");
  const a = createRepository(name),
    b = createRepository(name);
  const [state] = await Promise.all([a.load(), b.load()]);
  await a.save({ ...state, lessons: ["one", "routine"] });
  await expect(b.save(state)).rejects.toBeInstanceOf(StaleStateError);
  expect((await b.load()).lessons).toEqual(["one", "routine"]);
  db.close();
});

it("loads a valid local history above the upload cap without a JSON round trip", async () => {
  const state = {
    ...structuredClone(emptyState),
    awards: Array.from({ length: 2200 }, (_, i) => ({
      id: String(i),
      name: "Odznaka",
      description: "a".repeat(5000),
      unlockedAt: "2026-12-07",
    })),
  };
  expect(() => parseBackup(serializeBackup(state))).toThrow("10 MB");
  const name = crypto.randomUUID();
  await createRepository(name).save(state);
  expect(await createRepository(name).load()).toEqual(state);
});

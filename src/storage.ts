import { validateStoredState } from "./features/coaching/backup";
import { openDB, type DBSchema } from "idb";
import { emptyState, type State } from "./domain";
interface AppDB extends DBSchema {
  state: { key: string; value: State | string };
}
export class StaleStateError extends Error {
  constructor() {
    super(
      "Dane zmieniły się w innej karcie. Zapis został wstrzymany, aby chronić treningi. Odśwież aplikację i ponów zmianę.",
    );
    this.name = "StaleStateError";
  }
}
export interface Repository {
  load(): Promise<State>;
  save(state: State, baseline?: State): Promise<void>;
  restore(state: State, baseline?: State): Promise<void>;
  loadRecovery(): Promise<State | undefined>;
  loadRaw(): Promise<unknown>;
}
export const createRepository = (name = "jedna-kula"): Repository => {
  let revision: string | undefined;
  let loaded = false;
  const snapshots = new WeakMap<State, string | undefined>();
  const db = openDB<AppDB>(name, 1, {
    upgrade(db) {
      db.createObjectStore("state");
    },
  });
  async function write(state: State, restoring: boolean, baseline?: State) {
    if (baseline && !snapshots.has(baseline)) throw new StaleStateError();
    const expected = baseline ? snapshots.get(baseline) : revision;
    const tx = (await db).transaction("state", "readwrite");
    const nextRevision = crypto.randomUUID();
    try {
      const currentRevision = await tx.store.get("revision");
      // Regular saves need only the revision, not another copy of the history.
      const previous =
        restoring || !loaded ? await tx.store.get("local") : undefined;
      if (currentRevision !== expected || (!loaded && previous !== undefined))
        throw new StaleStateError();
      if (restoring && previous !== undefined)
        await tx.store.put(previous, "before-import");
      await tx.store.put(state, "local");
      await tx.store.put(nextRevision, "revision");
      await tx.done;
      revision = nextRevision;
      loaded = true;
      snapshots.set(state, nextRevision);
    } catch (error) {
      try {
        tx.abort();
      } catch {
        /* Already aborted or committed. */
      }
      await tx.done.catch(() => undefined);
      throw error;
    }
  }
  return {
    async load() {
      const tx = (await db).transaction("state", "readonly");
      const stored = await tx.store.get("local");
      const currentRevision = await tx.store.get("revision");
      await tx.done;
      if (stored === undefined) {
        revision = undefined;
        loaded = true;
        const fresh = structuredClone(emptyState);
        snapshots.set(fresh, undefined);
        return fresh;
      }
      try {
        validateStoredState(stored);
      } catch {
        throw new Error(
          "Zapisane dane są uszkodzone. Nie zostały usunięte. Zachowaj dane witryny i skontaktuj się z pomocą w sprawie odzyskania kopii.",
        );
      }
      revision =
        typeof currentRevision === "string" ? currentRevision : undefined;
      loaded = true;
      snapshots.set(stored as State, revision);
      // Older releases have no revision. The marker is installed atomically
      // by the first write, while still comparing against this loaded state.
      return stored as State;
    },
    async save(state, baseline) {
      await write(state, false, baseline);
    },
    async restore(state, baseline) {
      await write(state, true, baseline);
    },
    async loadRecovery() {
      return (await db).get("state", "before-import") as Promise<
        State | undefined
      >;
    },
    async loadRaw() {
      return (await db).get("state", "local");
    },
  };
};
export const repository = createRepository();

import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import {
  awardAchievements,
  emptyState,
  stats,
  summarize,
  type Mode,
} from "../../src/domain";
import { createRepository } from "../../src/storage";
import {
  parseBackup,
  serializeBackup,
} from "../../src/features/coaching/backup";
import { undoLastThrow } from "../../src/features/coaching/session";
import {
  awardDevelopment,
  xpLevel,
} from "../../src/features/development/model";
import { auditNow, trainingSeries } from "../support/long-term";

describe.each<Mode>(["point", "shoot", "lob", "target", "boundary"])(
  "calculation persistence: %s",
  (mode) => {
    it("preserves undo, resumed results, one saved session and one XP reward across repeated saves", async () => {
      const name = `calculation-audit-${crypto.randomUUID()}`;
      const full = trainingSeries(101, {
        mode,
        distance: 6,
        hits: 8,
        attempts: 10,
      });
      const draft = { ...full, completedAt: undefined };
      const corrected = undoLastThrow(draft);
      const state = { ...structuredClone(emptyState), draft: corrected };
      await createRepository(name).save(state);
      const restored = await createRepository(name).load();
      expect(restored.draft).toEqual(corrected);
      expect(summarize(restored.draft!)).toMatchObject({ hits: 8, misses: 1 });
      expect(restored.draft!.score).toBe(
        corrected.results.reduce((n, a) => n + a.points, 0),
      );

      const saved = awardAchievements(
        awardDevelopment(
          restored,
          { ...restored, draft: null, sessions: [full] },
          auditNow,
        ),
      );
      const repeated = awardAchievements(
        awardDevelopment(saved, saved, auditNow),
      );
      expect(repeated.coaching?.xpEvents).toEqual(saved.coaching?.xpEvents);
      expect(repeated.awards).toEqual(saved.awards);
      const repo = createRepository(name);
      expect(await repo.load()).toEqual(restored);
      await repo.save(saved);
      await repo.save(repeated);
      const final = await createRepository(name).load();
      expect(final.sessions).toHaveLength(1);
      expect(summarize(final.sessions[0])).toMatchObject({
        hits: 8,
        misses: 2,
      });
      expect(stats(final).count).toBe(1);
      expect(xpLevel(final.coaching?.xpEvents).xp).toBe(35);
      expect(parseBackup(serializeBackup(final))).toEqual(final);
    });
  },
);

it("keeps recorded scores, XP and awards when the same player edits their profile", () => {
  const history = [trainingSeries(101, { hits: 8, attempts: 10 })];
  const initial = awardAchievements(
    awardDevelopment(
      emptyState,
      { ...emptyState, sessions: history },
      auditNow,
    ),
  );
  const changed = {
    ...initial,
    player: {
      id: "player",
      name: "Ola",
      preferredRole: "puenter",
      preferredHand: "lewa",
      trainingGoal: "shoot" as const,
      audience: "junior" as const,
      level: "advanced" as const,
      createdAt: auditNow.toISOString(),
    },
  };
  const saved = awardAchievements(awardDevelopment(initial, changed, auditNow));
  expect(saved.sessions).toEqual(initial.sessions);
  expect(saved.coaching?.xpEvents).toEqual(initial.coaching?.xpEvents);
  expect(saved.awards).toEqual(initial.awards);
  expect(parseBackup(serializeBackup(saved))).toEqual(saved);
});

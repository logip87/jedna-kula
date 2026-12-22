import { describe, it, expect } from "vitest";
import { readFileSync, existsSync } from "node:fs";
import {
  categories,
  rules,
  sources,
  quickHelp,
  findRule,
} from "../../src/features/rules/catalog";
import { jackOutResult, normalize } from "../../src/features/rules/model";
describe("official rules catalog", () => {
  it("covers every requested category and quick help scenario with resolvable sources", () => {
    expect(categories).toHaveLength(15);
    expect(quickHelp).toHaveLength(14);
    expect(new Set(rules.map((r) => r.id)).size).toBe(rules.length);
    for (const cat of categories)
      expect(rules.some((r) => r.category === cat.id)).toBe(true);
    for (const item of quickHelp)
      expect(findRule(item.ruleId)?.verification).toBeUndefined();
    for (const r of rules) {
      const s = sources[r.sourceId];
      expect(s).toBeDefined();
      expect(r.sourceDocument).toBe(s.name);
      expect(r.sourceDate).toBe(s.date);
      expect(r.action.length).toBeGreaterThan(10);
      for (const extra of r.additionalSources ?? []) {
        expect(sources[extra.sourceId]).toBeDefined();
        expect(extra.article).toBeTruthy();
      }
      expect(r.verification || r.sourceArticle).toBeTruthy();
      expect(r.related?.every((id) => findRule(id)) ?? true).toBe(true);
    }
    for (const s of Object.values(sources)) {
      expect([
        "game_rules",
        "pfp_general",
        "pfp_competition",
        "ranking",
        "precision_shooting",
      ]).toContain(s.sourceType);
      expect(new URL(s.url).hostname).toBe("petanque.pl");
      expect(existsSync(`public/rule-sources/${s.file}`)).toBe(true);
      expect(
        readFileSync(`public/rule-sources/${s.file}`).subarray(0, 4).toString(),
      ).toBe("%PDF");
    }
  });
  it("handles all three dead-jack branches regardless of balls already on the court", () => {
    expect(jackOutResult("both", 4).points).toBe(0);
    expect(jackOutResult("none", 0).points).toBe(0);
    expect(jackOutResult("one", 2).points).toBe(2);
    expect(jackOutResult("one", 6).points).toBe(6);
  });
  it("supports searches without Polish diacritics", () => {
    expect(normalize("Świnka, KÓŁKO i mierzenie")).toBe(
      "swinka, kolko i mierzenie",
    );
  });
});

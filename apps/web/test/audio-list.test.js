import { describe, expect, it } from "vitest";
import { audioFiles, audioTexts, keyOf } from "../src/lib/audio-list.ts";
import { keyOf as scriptKey, texts } from "../../../scripts/audio-texts.mjs";

// The download page keeps the same recordings the site plays: every one on the Dutch pages, Wegwijs elsewhere.
describe("the recordings to download", () => {
  it("are, for Dutch, exactly the recorded texts", () => {
    expect(new Set(audioTexts("nl"))).toEqual(new Set(texts().map((x) => x.text)));
    expect(keyOf("Een beetje. Ik leer elke dag.")).toBe(scriptKey("Een beetje. Ik leer elke dag."));
  });
  it("are fewer for another language, and all exist", () => {
    const nl = audioFiles("nl");
    const ar = audioFiles("ar");
    expect(ar.files.length).toBeGreaterThan(100);
    expect(ar.files.length).toBeLessThan(nl.files.length);
    expect(nl.files.length).toBe(texts().length);
    expect(ar.bytes).toBeGreaterThan(0);
  });
});

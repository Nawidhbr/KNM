import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { audioDir, keyOf, norm, texts } from "../../../scripts/audio-texts.mjs";

// Dutch is played from recordings (scripts/make-audio.py), so every Dutch text of a lesson, a question or Wegwijs needs
// its file. A text added or changed without one fails here: run scripts/make-audio.py.
describe("Dutch recordings", () => {
  it("every Dutch text has its recording", () => {
    const missing = texts().filter((x) => !existsSync(join(audioDir, `${x.key}.mp3`)));
    expect(missing.slice(0, 5).map((x) => x.text), `${missing.length} text(s) without a recording: run scripts/make-audio.py`).toEqual([]);
  });
  it("the key is the same however the text is spaced or marked", () => {
    expect(keyOf("Hallo,  ik ben…")).toBe(keyOf("Hallo, ik ben"));
    expect(norm("⁦UWV⁩ helpt")).toBe("UWV helpt");
  });
});

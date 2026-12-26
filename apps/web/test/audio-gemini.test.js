import { describe, expect, it } from "vitest";
import { align, castOf, cutAt, genderOf, plausible, tokens } from "../../../scripts/make-audio-gemini.mjs";

// The recordings are made by scripts/make-audio-gemini.mjs: texts spoken in batches, cut apart by the word times of a
// transcription. These tests keep the parts that decide what goes on the site: who speaks with which voice, how a
// transcript is lined up with the texts, and where a recording is cut.

describe("voices in a conversation", () => {
  it("knows men and women by the names in the content", () => {
    expect(genderOf("Ahmad")).toBe("m");
    expect(genderOf("Samira")).toBe("f");
    expect(genderOf("Buurvrouw Ellen")).toBe("f");
    expect(genderOf("Medewerker")).toBeNull();
  });
  it("gives a speaker named by a job the other voice than the person they talk to", () => {
    expect(castOf([{ nl: "Kassamedewerker" }, { nl: "Ahmad" }])).toEqual(["f1", "m1"]);
    expect(castOf([{ nl: "Huisarts" }, { nl: "Samira" }])).toEqual(["m1", "f1"]);
  });
  it("gives two women or two men two different voices", () => {
    expect(castOf([{ nl: "Samira" }, { nl: "Fatima" }])).toEqual(["f1", "f2"]);
    expect(castOf([{ nl: "Ahmad" }, { nl: "Karim" }])).toEqual(["m1", "m2"]);
  });
});

describe("lining a transcript up with the texts", () => {
  const items = [{ text: "A" }, { text: "Pardon, waar is de rijst?" }, { text: "In gang drie." }];
  const heard = [["A", 0.2, 0.3], ["Pardon", 1.8, 2.2], ["waar", 2.3, 2.5], ["is", 2.5, 2.6], ["de", 2.6, 2.7], ["rijst?", 2.7, 3.1], ["In", 4.4, 4.5], ["gang", 4.5, 4.8], ["drie.", 4.8, 5.2]]
    .map(([w, s, e]) => ({ w, s, e }));

  it("compares words without case or punctuation", () => {
    expect(tokens("Pardon, waar is de rijst?")).toEqual(["pardon", "waar", "is", "de", "rijst"]);
  });
  it("finds each text's stretch and scores it", () => {
    const spans = align(items, heard);
    expect(spans.map((s) => s.score)).toEqual([1, 1, 1]);
    expect(spans[1]).toMatchObject({ s: 1.8, e: 3.1 });
  });
  it("scores a text lower when words are missing or added", () => {
    const wrong = heard.filter((h) => h.w !== "rijst?").concat({ w: "graag", s: 3.0, e: 3.2 }).sort((a, b) => a.s - b.s);
    expect(align(items, wrong)[1].score).toBeLessThan(0.85);
  });
  it("cuts in the silence between two texts", () => {
    const rate = 24000, pcm = Buffer.alloc(rate * 2 * 6);
    for (const [s, e] of [[0.2, 0.3], [1.8, 3.1], [4.4, 5.2]]) for (let i = Math.floor(s * rate); i < e * rate; i++) pcm.writeInt16LE(i % 2 ? 8000 : -8000, i * 2);
    const pieces = cutAt(pcm, align(items, heard));
    const at = (k) => pieces.slice(0, k).reduce((a, p) => a + p.length, 0) / 2 / rate;
    expect(at(1)).toBeGreaterThan(0.3); expect(at(1)).toBeLessThan(1.8);
    expect(at(2)).toBeGreaterThan(3.1); expect(at(2)).toBeLessThan(4.4);
  });
});

describe("length of a recording", () => {
  it("accepts a normal length and rejects one far too long", () => {
    expect(plausible("Pardon, waar is de rijst?", 2.4)).toBe(true);
    expect(plausible("Pardon, waar is de rijst?", 17)).toBe(false);
  });
});

describe("numbers, times and joined words", () => {
  it("reads number words and times the way a transcript writes them", () => {
    expect(tokens("Twaalf mei, om 16.30 uur")).toEqual(["12", "mei", "om", "16", "30", "uur"]);
    expect(tokens("om 16:30 uur")).toEqual(["om", "16", "30", "uur"]);
  });
  it("accepts a transcript that splits or joins a word", () => {
    const items = [{ text: "Alleen als haar familie dat goedvindt." }];
    const heard = "Alleen als haar familie dat goed vindt.".split(" ").map((w, i) => ({ w, s: i * 0.4, e: i * 0.4 + 0.3 }));
    expect(align(items, heard)[0].score).toBeGreaterThanOrEqual(0.85);
  });
});

// The home page's intro film: Flow's film (media/intro/flow-base.mp4, made in Google Flow without text) with the welcome
// word of every language laid over it, because AI video misspells other scripts. The words are the dictionaries'
// start.title. Run from the repository root after adding a language: node scripts/intro-film.mjs (needs ffmpeg).
import { chromium } from "playwright";
import { readFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
const b64 = (p) => readFileSync(p).toString("base64");
const css = `
@font-face{font-family:IT;src:url(data:font/woff2;base64,${b64("node_modules/@fontsource/inter-tight/files/inter-tight-latin-600-normal.woff2")})}
@font-face{font-family:IT;src:url(data:font/woff2;base64,${b64("node_modules/@fontsource/inter-tight/files/inter-tight-latin-ext-600-normal.woff2")});unicode-range:U+0100-024F}
@font-face{font-family:VZ;src:url(data:font/woff2;base64,${b64("node_modules/@fontsource/vazirmatn/files/vazirmatn-arabic-500-normal.woff2")})}
@font-face{font-family:ET;src:url(data:font/woff2;base64,${b64("node_modules/@fontsource/noto-sans-ethiopic/files/noto-sans-ethiopic-ethiopic-500-normal.woff2")})}
html,body{margin:0;width:1920px;height:1080px;background:transparent;overflow:hidden}
span{position:absolute;white-space:nowrap;color:#111;transform:translate(-50%,-50%);font-family:IT,sans-serif;font-weight:600;letter-spacing:-0.01em}
span.rtl{font-family:VZ;font-weight:500;letter-spacing:0} span.et{font-family:ET;font-weight:500;letter-spacing:0}
`;
// word, class, x, y (fractions), size px, start s
const W = [
 ["Welkom","",0.19,0.20,84,0.35],["Welcome","",0.81,0.22,72,0.55],
 ["خوش آمدید","rtl",0.21,0.42,68,0.75],["أهلًا وسهلًا","rtl",0.79,0.44,68,0.95],
 ["Hoş geldiniz","",0.19,0.63,58,1.15],["እንቋዕ ብደሓን መጻእኩም","et",0.80,0.65,48,1.35],
 ["Bi xêr hatin","",0.27,0.86,56,1.55],["بەخێربێن","rtl",0.71,0.86,62,1.70],
 ["Soo dhawoow","",0.50,0.12,52,1.85],["Bienvenido","",0.50,0.90,48,2.0],["Bienvenue","",0.90,0.83,46,2.1],
];
const html = `<html><head><meta charset=utf-8><style>${css}</style></head><body>${W.map(([w,c,x,y,s],i)=>`<span id=w${i} class="${c}" ${c==="rtl"?'dir="rtl"':''} style="left:${x*1920}px;top:${y*1080}px;font-size:${s}px;opacity:0">${w}</span>`).join("")}</body></html>`;
const dir = mkdtempSync(join(tmpdir(), "intro-"));
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
await p.setContent(html); await p.evaluate(() => document.fonts.ready);
const FPS = 24, N = Math.round(5.0 * FPS), PEAK = 0.27, OUT0 = 3.3, OUT1 = 4.2;
const ease = (u) => u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u);
for (let f = 0; f < N; f++) {
  const t = f / FPS;
  const st = W.map(([, , , , , s0], i) => {
    const a = ease((t - s0) / 0.7) * (1 - ease((t - OUT0 - i * 0.03) / (OUT1 - OUT0)));
    const dy = -14 * (t - s0);
    return [i, (a * PEAK).toFixed(3), dy.toFixed(1)];
  });
  await p.evaluate((st) => { for (const [i, o, dy] of st) { const e = document.getElementById("w" + i); e.style.opacity = o; e.style.transform = `translate(-50%,calc(-50% + ${dy}px))`; } }, st);
  await p.screenshot({ path: join(dir, `w${String(f).padStart(3, "0")}.png`), omitBackground: true });
}
await b.close();
// Lay the words over Flow's film (scaled to 1080p), without sound, and write the files the home page uses.
const out = "apps/web/public/video/home-intro-hd";
const ff = (...a) => execFileSync("ffmpeg", ["-v", "error", "-y", ...a], { stdio: "inherit" });
ff("-i", "media/intro/flow-base.mp4", "-framerate", String(FPS), "-i", join(dir, "w%03d.png"), "-filter_complex",
  "[0:v]scale=1920:1080:flags=lanczos,format=rgba[b];[b][1:v]overlay=format=auto,format=yuv420p[v]", "-map", "[v]", "-an",
  "-frames:v", String(N), "-c:v", "libx264", "-preset", "slow", "-crf", "20", "-movflags", "+faststart", out + ".mp4");
ff("-i", out + ".mp4", "-an", "-c:v", "libvpx-vp9", "-b:v", "0", "-crf", "33", "-row-mt", "1", "-deadline", "good", "-cpu-used", "2", out + ".webm");
ff("-i", out + ".mp4", "-frames:v", "1", "-c:v", "libwebp", "-quality", "85", out + "-start.webp");
ff("-sseof", "-0.05", "-i", out + ".mp4", "-frames:v", "1", "-c:v", "libwebp", "-quality", "85", out + "-end.webp");
rmSync(dir, { recursive: true });
console.log("wrote", out + ".{mp4,webm}", "and its first and last frames");

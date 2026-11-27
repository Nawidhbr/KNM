"""Record the Dutch texts of the site as speech (apps/web/public/audio/nl/<key>.mp3), for the ones without a file.

The voice is Piper's nl_NL "alex" (medium), a free, open voice that runs on this machine; slightly slower than its
default, for learners. Run after adding or changing Dutch content; the test apps/web/test/audio.test.js fails while a
text has no file.

    pip install piper-tts                     # once
    python3 scripts/make-audio.py --voice /path/to/nl_NL-alex-medium.onnx

The voice files: https://huggingface.co/rhasspy/piper-voices/tree/main/nl/nl_NL/alex/medium
Needs ffmpeg. The list of texts and their keys comes from scripts/audio-texts.mjs.
"""
import argparse, io, json, os, subprocess, sys, wave
from concurrent.futures import ThreadPoolExecutor

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "apps", "web", "public", "audio", "nl")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--voice", required=True, help="the .onnx file of nl_NL-alex-medium")
    ap.add_argument("--speed", type=float, default=1.15, help="length scale: above 1 is slower")
    ap.add_argument("--all", action="store_true", help="record every text again, not only the missing ones")
    a = ap.parse_args()
    from piper import PiperVoice
    from piper.config import SynthesisConfig

    args = ["node", os.path.join(ROOT, "scripts", "audio-texts.mjs")] + ([] if a.all else ["--missing"])
    todo = json.loads(subprocess.check_output(args, cwd=ROOT))
    os.makedirs(OUT, exist_ok=True)
    print(f"{len(todo)} text(s) to record", flush=True)
    voice = PiperVoice.load(a.voice)
    cfg = SynthesisConfig(length_scale=a.speed)

    def encode(key, wav_bytes):
        subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", "pipe:0", "-ac", "1", "-ar", "22050", "-b:a", "32k",
                        os.path.join(OUT, f"{key}.mp3")], input=wav_bytes, check=True)

    with ThreadPoolExecutor(4) as pool:
        for i, item in enumerate(todo, 1):
            buf = io.BytesIO()
            with wave.open(buf, "wb") as w:
                voice.synthesize_wav(item["text"], w, syn_config=cfg)
            pool.submit(encode, item["key"], buf.getvalue())
            if i % 100 == 0:
                print(f"{i}/{len(todo)}", flush=True)
    print("done")


if __name__ == "__main__":
    sys.exit(main())

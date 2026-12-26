import subprocess, sys
# The Wegwijs film "Bij de kassa", realistic version (26 December 2026): three Veo 3.1 Lite clips made in Flow, each from
# one still to the next (Nano Banana stills of the same two people: groceries on the belt, own bag, paying, receipt),
# timed to the conversation spoken in Google AI Studio (Gemini TTS, voices Lumi and Rami). Run from media/wegwijs/;
# then encode the WebM and WebP as in the commit.
#   kassa-1.mp4  groceries and own bag  -> lines 1-4  (0.00 - 8.85 s)
#   kassa-2.mp4  amount and card        -> lines 5-6  (8.85 - 15.83 s)
#   kassa-3.mp4  tap, receipt, goodbye  -> lines 7-9  (15.83 - 25.00 s)
# The clips' own sound (supermarket ambience) is laid under the voices, quietly, when --ambience is given.
AUD = "kassa-gesprek.wav"; END = 25.0
CLIPS = [("kassa-1.mp4", 0.00, 8.85), ("kassa-2.mp4", 8.85, 15.83), ("kassa-3.mp4", 15.83, END)]
amb = "--ambience" in sys.argv
ins = []; fc = []; vs = []; as_ = []
for i, (f, a, b) in enumerate(CLIPS):
    ins += ["-i", f]
    dur = float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f]))
    k = (b - a) / dur  # stretch (>1 slower) so the clip fills its part of the conversation
    fc.append(f"[{i}:v]setpts=PTS*{k:.4f},fps=24,scale=1280:720,setsar=1,trim=duration={b-a:.3f}[v{i}]")
    vs.append(f"[v{i}]")
    if amb:
        fc.append(f"[{i}:a]atempo={1/k:.4f},volume=0.18,atrim=duration={b-a:.3f},apad=whole_dur={b-a:.3f}[a{i}]")
        as_.append(f"[a{i}]")
ins += ["-i", AUD]; n = len(CLIPS)
fc.append("".join(vs) + f"concat=n={n}:v=1:a=0,format=yuv420p[v]")
fc.append(f"[{n}:a]loudnorm=I=-16:TP=-1.5:LRA=11,apad=whole_dur={END},atrim=duration={END}[voice]")
if amb:
    fc.append("".join(as_) + f"concat=n={n}:v=0:a=1[amb]")
    fc.append("[voice][amb]amix=inputs=2:duration=first:normalize=0[a]")
else:
    fc.append("[voice]anull[a]")
cmd = ["ffmpeg", "-v", "error", "-y", *ins, "-filter_complex", ";".join(fc), "-map", "[v]", "-map", "[a]"]
subprocess.run(cmd + ["-c:v", "libx264", "-preset", "slow", "-crf", "28", "-c:a", "aac", "-b:a", "64k", "-ar", "48000",
                      "-movflags", "+faststart", "out-kassa.mp4"], check=True)
print("ok")

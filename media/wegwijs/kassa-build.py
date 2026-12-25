import subprocess, sys
# The Wegwijs film "Bij de kassa": Flow's 7-second film timed to the conversation spoken in Google AI Studio
# (Gemini TTS, voices Lumi and Rami). Run from media/wegwijs/; then encode the WebM and WebP as in the commit.
SRC = "kassa-flow.mp4"; AUD = "kassa-gesprek.wav"; END = 25.0
# (source start, source end, target start, played duration); each holds its last frame until the next start.
SEG = [(0.00,1.20,0.00,2.4),(1.20,2.00,4.71,1.2),(2.00,2.80,6.33,1.2),(2.80,3.40,11.54,1.0),
       (3.40,3.95,16.90,0.85),(3.95,5.45,18.40,2.4),(5.45,7.04,22.69,2.0)]
parts=[]; fc=[]
for i,(a,b,t,p) in enumerate(SEG):
    nxt = SEG[i+1][2] if i+1<len(SEG) else END
    hold = round(nxt - t - p, 3)
    f = p/(b-a)
    fc.append(f"[0:v]trim=start={a}:end={b},setpts=(PTS-STARTPTS)*{f:.4f},fps=24,tpad=stop_mode=clone:stop_duration={hold}[v{i}]")
    parts.append(f"[v{i}]")
fc.append("".join(parts)+f"concat=n={len(SEG)}:v=1:a=0,colorlevels=rimax=0.93:gimax=0.93:bimax=0.93,trim=duration={END},format=yuv420p[v]")
fc.append(f"[1:a]loudnorm=I=-16:TP=-1.5:LRA=11,apad=whole_dur={END},atrim=duration={END}[a]")
cmd=["ffmpeg","-v","error","-y","-i",SRC,"-i",AUD,"-filter_complex",";".join(fc),"-map","[v]","-map","[a]"]
subprocess.run(cmd+["-c:v","libx264","-preset","slow","-crf","24","-c:a","aac","-b:a","64k","-ar","48000","-movflags","+faststart","out-kassa.mp4"],check=True)
print("ok")

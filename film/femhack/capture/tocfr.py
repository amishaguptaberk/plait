# Turns a screencast pass (frames-<pass>/ + marks-<pass>.json with per-frame timestamps) into a
# constant 30 fps H.264 clip whose time 0 is rec_start, so marks map straight onto clip time.
import json, subprocess, sys
p = sys.argv[1]; out = sys.argv[2]
d = json.load(open(f'marks-{p}.json')); fr = d['frames']
end = max(fr[-1], max((m['t'] for m in d['marks'] if 't' in m and m['t'] < 1e6), default=0)) + 0.5
lines = []
for i, t in enumerate(fr):
    nxt = fr[i + 1] if i + 1 < len(fr) else end
    lines.append(f"file 'frames-{p}/f{i:05d}.jpg'\nduration {max(nxt - t, 0.001):.4f}")
lines.append(f"file 'frames-{p}/f{len(fr)-1:05d}.jpg'")
open(f'concat-{p}.txt', 'w').write('\n'.join(lines) + '\n')
lead = fr[0]  # first frame arrives slightly after rec_start; pad so clip time == mark time
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', f'concat-{p}.txt',
  '-vf', f'tpad=start_duration={lead:.3f}:start_mode=clone,fps=30,format=yuv420p', '-c:v', 'libx264', '-crf', '14', '-preset', 'medium', out], check=True)
print(p, 'frames', len(fr), 'span', round(end, 2))

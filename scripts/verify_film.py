"""Automatic acceptance check for a rendered film — run it BEFORE a human watches.

usage:
  python verify_film.py film.mp4 [--src src/myfilm] [--out out/verify] [--min-end 2.5] [--max-still 1.5]

Checks (PASS / WARN / FAIL), all measured from the pixels unless noted:
  duration        length in seconds (and against --max-dur if given)
  first-frame     frame 0 is not blank (a film must open on a composition)
  blank           near-uniform frames (blank paper / black) — counted, with the runs listed
  still           runs where nothing moves for > --max-still s (end card excluded) — a frozen hold
  cuts            hard cuts (frame-diff spikes vs the local median); count, rate, and cadence regularity
  cadence         energy in 0.5 s bins: coefficient of variation; a near-uniform cadence = slideshow feel
  end-hold        the last stable run must be ≥ --min-end s (the end card has to be readable)
  edge            strong detail touching the frame edge during holds (possible cropped text) — WARN only
  glyphs (--src)  emoji / dingbats in string literals → FAIL (tofu boxes); CJK → FAIL unless the source loads a
                  CJK webfont (@remotion/google-fonts/NotoSansSC etc.), then WARN
Writes: <out>/report.md, <out>/report.json, <out>/sheet.png (1 fps, flagged seconds outlined red),
        <out>/energy.png (motion energy over time with cuts and still runs).
Exit code 1 if any FAIL.
"""
import argparse, json, os, re, subprocess, sys
import numpy as np
import io, struct
from PIL import Image, ImageDraw

ap = argparse.ArgumentParser()
ap.add_argument('film'); ap.add_argument('--src'); ap.add_argument('--out')
ap.add_argument('--min-end', type=float, default=2.5); ap.add_argument('--max-still', type=float, default=1.5)
ap.add_argument('--max-dur', type=float)
a = ap.parse_args()
out = a.out or os.path.splitext(a.film)[0] + '_verify'
os.makedirs(out, exist_ok=True)

def probe(path):
    r = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries',
                        'stream=r_frame_rate,width,height:format=duration', '-of', 'json', path], capture_output=True, text=True, check=True)
    j = json.loads(r.stdout); s = j['streams'][0]; n, d = s['r_frame_rate'].split('/')
    return float(n) / float(d), float(j['format']['duration']), s['width'], s['height']

fps, dur, W, H = probe(a.film)
w, h = 192, 108
raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', a.film, '-vf', f'scale={w}:{h}:flags=area', '-c:v', 'png', '-f', 'image2pipe', '-'], capture_output=True, check=True).stdout
colour = []; pos = 0
while pos < len(raw):
    start = pos
    if raw[pos:pos+8] != b'\x89PNG\r\n\x1a\n': raise ValueError('invalid PNG stream')
    pos += 8
    while True:
        length = struct.unpack('>I', raw[pos:pos+4])[0]; kind = raw[pos+4:pos+8]; pos += 12 + length
        if kind == b'IEND': break
    colour.append(Image.open(io.BytesIO(raw[start:pos])).convert('RGB'))
fr = np.stack([np.asarray(im.convert('L'), dtype=np.float32) for im in colour])
N = len(fr)
rows = []
def row(name, level, value, note=''):
    rows.append({'check': name, 'level': level, 'value': value, 'note': note})

# --- per-frame stats
std = fr.reshape(N, -1).std(1)
diff = np.zeros(N); diff[1:] = np.abs(fr[1:] - fr[:-1]).mean((1, 2))
flat = fr.reshape(N, -1)
rng = np.percentile(flat, 99.7, axis=1) - np.percentile(flat, 0.3, axis=1)
blank = rng < 10  # no detail at all (tiny text or a single dot still counts as content)
moving = diff > 0.35  # mean abs change in 0–255 grey; drift and small motion count as moving

# --- duration
row('duration', 'FAIL' if a.max_dur and dur > a.max_dur + 0.05 else 'PASS', f'{dur:.2f} s', f'{N} frames @ {fps:g} fps')

# --- first frame
row('first-frame', 'FAIL' if blank[0] else 'PASS', f'range {rng[0]:.0f}', 'frame 0 must already be a composition')

# --- blank frames
def runs(mask):
    r, i = [], 0
    while i < len(mask):
        if mask[i]:
            j = i
            while j < len(mask) and mask[j]: j += 1
            r.append((i, j)); i = j
        else: i += 1
    return r
br = [(s, e) for s, e in runs(blank) if s > 0]
long_blank = [(s, e) for s, e in br if (e - s) >= 3]
row('blank', 'FAIL' if any((e - s) / fps > 0.5 for s, e in long_blank) else ('WARN' if long_blank else 'PASS'),
    f'{int(blank.sum())} frames', ', '.join(f'{s/fps:.2f}–{e/fps:.2f}s' for s, e in long_blank[:8]) or '—')

# --- cuts: spikes far above the local median
med = np.array([np.median(diff[max(1, i - 15):i + 16]) for i in range(N)])
cut = (diff > np.maximum(18, med * 6)) & (diff > 12)
cut_idx = np.where(cut)[0]
# merge cuts closer than 2 frames
cuts = []
for c in cut_idx:
    if not cuts or c - cuts[-1] > 2: cuts.append(int(c))
rate = len(cuts) / dur * 60
row('cuts', 'PASS', f'{len(cuts)} cuts · {rate:.0f}/min', ' '.join(f'{c/fps:.1f}' for c in cuts[:30]))

# --- still runs (end hold handled separately)
st = runs(~moving)
end_run = st[-1] if st and st[-1][1] >= N - 1 else None
mid_still = [(s, e) for s, e in st if (e - s) / fps > a.max_still and (end_run is None or (s, e) != end_run)]
row('still', 'FAIL' if any((e - s) / fps > a.max_still * 2 for s, e in mid_still) else ('WARN' if mid_still else 'PASS'),
    f'{len(mid_still)} frozen holds > {a.max_still}s', ', '.join(f'{s/fps:.1f}–{e/fps:.1f}s' for s, e in mid_still[:8]) or '—')

# --- end hold: last run where the picture barely changes
calm = diff < 1.2
er = runs(calm)
last = er[-1] if er and er[-1][1] >= N - 1 else (N - 1, N)
end_hold = (last[1] - last[0]) / fps
row('end-hold', 'WARN' if end_hold < a.min_end else 'PASS', f'{end_hold:.2f} s', f'target ≥ {a.min_end}s so the end card can be read')

# --- cadence: energy in 0.5 s bins
binf = max(1, int(round(fps / 2)))
nb = N // binf
energy = diff[:nb * binf].reshape(nb, binf).mean(1)
active = energy[energy > 0.35]
cv = float(active.std() / active.mean()) if len(active) > 4 else 0.0
gaps = np.diff(cuts) / fps if len(cuts) > 3 else np.array([])
gcv = float(gaps.std() / gaps.mean()) if len(gaps) else None
slideshow = (gcv is not None and gcv < 0.25 and len(cuts) >= 5) or (cv < 0.35 and len(active) > 8)
row('cadence', 'WARN' if slideshow else 'PASS', f'energy CV {cv:.2f}' + (f' · cut-gap CV {gcv:.2f}' if gcv is not None else ''),
    'uniform cadence reads as a slideshow; aim for contrast (bursts and breaths)' if slideshow else 'contrast between bursts and breaths')

# --- edge detail during holds (possible cropped text)
edge_hits = []
for s, e in er:
    if (e - s) / fps < 0.6: continue
    f = fr[(s + e) // 2]
    gx = np.abs(np.diff(f, axis=1)); gy = np.abs(np.diff(f, axis=0))
    border = np.concatenate([gx[:, :3].ravel(), gx[:, -3:].ravel(), gy[:3, :].ravel(), gy[-3:, :].ravel()])
    # text-like = sparse, very strong edges on an otherwise flat border (full-bleed photos have dense mid gradients)
    if (border > 45).mean() > 0.03 and np.median(border) < 2.5 and (border > 12).mean() < 0.25: edge_hits.append(s)
row('edge', 'WARN' if edge_hits else 'PASS', f'{len(edge_hits)} holds', 'strong detail at the frame edge (cropped text?) at ' + ', '.join(f'{s/fps:.1f}s' for s in edge_hits[:8]) if edge_hits else '—')

# --- glyphs in source (CJK is allowed when the source loads a CJK webfont; emoji never are)
if a.src:
    cjk, emoji, cjk_font = [], [], False
    pc = re.compile(r'[぀-ヿ㐀-鿿가-힯]')
    pe = re.compile(r'[\U0001F300-\U0001FAFF☀-➿]')
    pf = re.compile(r'google-fonts/Noto(Sans|Serif)(SC|TC|HK|JP|KR)|Noto (Sans|Serif) (SC|TC|HK|JP|KR|CJK)')
    for root, _, files in os.walk(a.src):
        for fn in files:
            if not fn.endswith(('.tsx', '.ts', '.jsx', '.js', '.html', '.json', '.css')): continue
            p = os.path.join(root, fn)
            for ln, line in enumerate(open(p, encoding='utf8', errors='ignore'), 1):
                if pf.search(line): cjk_font = True
                if line.lstrip().startswith(('//', '*', '/*')): continue
                m = pe.search(line)
                if m: emoji.append(f'{os.path.relpath(p, a.src)}:{ln} “{m.group(0)}”')
                m = pc.search(line)
                if m: cjk.append(f'{os.path.relpath(p, a.src)}:{ln} “{m.group(0)}”')
    bad = emoji + ([] if cjk_font else cjk)
    lvl = 'FAIL' if bad else ('WARN' if cjk else 'PASS')
    note = '; '.join(bad[:6]) if bad else (f'CJK in {len(cjk)} lines, CJK webfont loaded — check the zh frames by eye' if cjk else 'no CJK / emoji in source')
    row('glyphs', lvl, f'{len(bad)} bad lines', note)

# --- outputs: energy plot + sheet with flagged seconds
flag_sec = set()
for s, e in long_blank + mid_still: flag_sec.update(range(int(s / fps), int(e / fps) + 1))
for s in edge_hits: flag_sec.add(int(s / fps))
# Same measured data, rendered with the existing Pillow runtime.
plot = Image.new('RGB', (1400,260), '#faf9f5'); pen=ImageDraw.Draw(plot)
peak=max(float(diff.max()),1)
pts=[(30+i/(N-1)*1340,225-float(v)/peak*185) for i,v in enumerate(diff)]
pen.line(pts, fill='#153B32', width=2)
pen.text((30,12),'Frame difference / time (seconds)', fill='#153B32')
for sec in range(int(dur)+1):
    x=30+sec/dur*1340;pen.text((x,236),str(sec),fill='#777777')
plot.save(f'{out}/energy.png')
nsec=int(np.ceil(dur));cols=5;tilew=384;tileh=242
sheet=Image.new('RGB',(cols*tilew,((nsec+cols-1)//cols)*tileh),'#202622');pen=ImageDraw.Draw(sheet)
for sec in range(nsec):
    ix=min(N-1,int((sec+.5)*fps));im=colour[ix].resize((384,216));x=sec%cols*tilew;y=sec//cols*tileh
    sheet.paste(im,(x,y));pen.text((x+10,y+221),f'{sec+.5:.1f} s',fill='white')
    if sec in flag_sec:pen.rectangle((x,y,x+383,y+215),outline='red',width=3)
sheet.save(f'{out}/sheet.png')

lv = {'PASS': 0, 'WARN': 1, 'FAIL': 2}
worst = max((r['level'] for r in rows), key=lambda x: lv[x])
md = [f'# verify — {os.path.basename(a.film)}  →  **{worst}**', '', '| check | result | value | note |', '|---|---|---|---|']
md += [f"| {r['check']} | {r['level']} | {r['value']} | {r['note']} |" for r in rows]
md += ['', f'sheet: `{out}/sheet.png` (red = flagged seconds) · energy: `{out}/energy.png`']
open(f'{out}/report.md', 'w').write('\n'.join(md) + '\n')
json.dump({'film': a.film, 'result': worst, 'checks': rows, 'cuts_s': [c / fps for c in cuts]}, open(f'{out}/report.json', 'w'), indent=1)
print('\n'.join(md))
sys.exit(1 if worst == 'FAIL' else 0)


import React from 'react';
import { AbsoluteFill, Audio, Easing, Freeze, Img, OffthreadVideo, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';

/* Plait · FemHack pitch film · ~2:06 at 30 fps, 1920×1080.
 * Every phone shot is real footage captured from https://plait-diane-demo.vercel.app by ../capture/capture.mjs.
 * Clip times are seconds into those captures (see ../capture/marks-*.json). Each shot plays a list of
 * segments back to back; taps are given in capture time and mapped onto the film, so every highlight and
 * tap sound lands on the frame where the real tap happened. Narration: ../voice (ElevenLabs). */
export const FPS = 30;
const f = (s: number) => Math.round(s * FPS);

// Scene starts (seconds) and lengths.
/* The call, in one take */
const CALLU: [number, number, string][] = [
  [5.19, 9.77, 'c1_diane'], [11.76, 14.08, 'c2_plait'], [15.42, 15.9, 'c3_diane'], [23.96, 26.27, 'c5_plait'],
  [28.05, 29.71, 'c6_diane'], [30.17, 33.17, 'c7_plait'], [34.95, 36.61, 'c8_diane'], [37.07, 43.04, 'c9_plait'],
  [44.78, 48.41, 'c10_diane'], [48.91, 50.86, 'c11_plait'], [52.65, 54.64, 'c12_diane'], [57.04, 62.32, 'c13_plait'],
  [64.03, 67.68, 'c14_diane'], [69.95, 73.56, 'c15_plait'],
];
const TTS: Record<string, number> = { c1_diane: 4.876, c2_plait: 2.833, c3_diane: 0.882, c5_plait: 3.529, c6_diane: 2.09, c7_plait: 3.019, c8_diane: 2.183, c9_plait: 6.269,
  c10_diane: 3.622, c11_plait: 1.579, c12_diane: 2.508, c13_plait: 5.108, c14_diane: 3.251, c15_plait: 3.158 };
const CALL_INTRO: Seg[] = [{ from: 0.6, dur: 4.4 }];                              // Home → Talk to Plait → Call (taps 2.63, 4.04)
const buildCall = () => {
  const segs: Seg[] = [...CALL_INTRO]; const voice: [string, number][] = [];
  let t = CALL_INTRO.reduce((a, x) => a + x.dur, 0);
  CALLU.forEach(([st, en, id], i) => {
    const from = i === 0 ? 5.0 : st - 0.2;
    const until = i === 0 ? 11.6 : en + 0.3;                                      // first turn keeps “Checking Elena’s Friday schedule…”
    const lead = st - from;
    voice.push([id, t + lead]);
    segs.push({ from, dur: +(until - from).toFixed(2) }); t += until - from;
    const need = lead + TTS[id] + 0.35 - (until - from);
    if (need > 0.05) { segs.push({ from: en + 0.15, dur: +need.toFixed(2), hold: true }); t += need; }
  });
  segs.push({ from: 73.8, dur: 1.4, hold: true }); t += 1.4;
  return { segs, voice, len: +t.toFixed(2) };
};
const CALLB = buildCall();
const callLen = () => CALLB.len;

const ORDER: [string, number][] = [
  ['problem', 8.0], ['reveal', 2.4], ['intake', 15.0], ['m4', 3.9], ['callfull', 0], ['friday', 7.4], ['memocards', 17.6], ['end', 7.4],
];
const ORDER_FIXED = ORDER.map(([k, d]) => [k, k === 'callfull' ? callLen() : d] as [string, number]);
const S = Object.fromEntries(ORDER_FIXED.reduce<[string, [number, number]][]>((acc, [k, d]) => {
  const at = acc.length ? acc[acc.length - 1][1][0] + acc[acc.length - 1][1][1] : 0;
  return [...acc, [k, [+at.toFixed(2), d]]];
}, [])) as Record<string, [number, number]>;
export const FILM_FRAMES = f(S.end[0] + S.end[1]);

const INK = '#222326', BODY = '#747679', BLUSH = '#f7b9d0', ROSE_TEXT = '#b83a68', PAPER = '#fbf3f7';
const FONT = 'system-ui, -apple-system, "SF Pro Display", Inter, "Segoe UI", sans-serif';
const ease = Easing.bezier(0.22, 1, 0.36, 1);
const lerp = (fr: number, a: number, b: number, from: number, to: number) => interpolate(fr, [a, b], [from, to], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: ease });

/* ---------- type ---------- */
const Words = ({ lines, at, size = 76, color = INK, hi = [], hiLine = [], hiColor = ROSE_TEXT, stagger = 3, weight = 600 }:
  { lines: string[]; at: number; size?: number; color?: string; hi?: string[]; hiLine?: number[]; hiColor?: string; stagger?: number; weight?: number }) => {
  const fr = useCurrentFrame();
  let k = 0;
  return (
    <div style={{ fontFamily: FONT, fontWeight: weight, fontSize: size, lineHeight: 1.06, letterSpacing: -size * 0.028, color }}>
      {lines.map((ln, li) => (
        <div key={li}>{ln.split(' ').map((w, wi) => {
          const p = interpolate(fr - at - (k++) * stagger, [0, 10], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: ease });
          const isHi = hiLine.includes(li) || hi.some(h => w.replace(/[“”.,!?’']/g, '').toLowerCase() === h.toLowerCase());
          return <span key={wi} style={{ display: 'inline-block', marginRight: size * 0.24, opacity: p, filter: `blur(${(1 - p) * 10}px)`, transform: `translateY(${(1 - p) * 14}px)`, color: isHi ? hiColor : color }}>{w}</span>;
        })}</div>
      ))}
    </div>
  );
};
const Eyebrow = ({ text, at, color = BODY }: { text: string; at: number; color?: string }) => {
  const fr = useCurrentFrame();
  return <div style={{ fontFamily: FONT, fontWeight: 600, fontSize: 21, letterSpacing: 3.2, textTransform: 'uppercase', color, opacity: lerp(fr, at, at + 12, 0, 1), marginBottom: 22, lineHeight: 1.5 }}>{text}</div>;
};
/* ---------- backgrounds ---------- */
const Dark = () => (
  <AbsoluteFill style={{ background: '#1d0f1b' }}>
    <AbsoluteFill style={{ background: 'radial-gradient(circle at 24% 40%, rgba(244,132,159,.20), transparent 38%), radial-gradient(circle at 82% 88%, rgba(185,166,255,.14), transparent 36%)' }} />
  </AbsoluteFill>
);
const Light = () => {
  const d = Math.sin(useCurrentFrame() / 90);
  return (
    <AbsoluteFill style={{ background: PAPER }}>
      <AbsoluteFill style={{ background: `radial-gradient(circle at ${18 + d}% 22%, rgba(247,185,208,.50), transparent 34%), radial-gradient(circle at 88% ${80 + d}%, rgba(217,196,247,.40), transparent 32%), radial-gradient(circle at 70% 10%, rgba(255,255,255,.9), transparent 30%)` }} />
    </AbsoluteFill>
  );
};

/* ---------- the little phone, segments, taps ---------- */
type Rect = { x: number; y: number; w: number; h: number };
type Seg = { from: number; dur: number; hold?: boolean };       // capture seconds; hold = freeze the frame at `from`
type Tap = { clip: number; rect: Rect };                           // tap at capture time `clip`
const placeSegs = (segs: Seg[]) => { let at = 0; return segs.map(s => { const p = { ...s, at }; at += f(s.dur); return p; }); };
// Capture time → scene frame, if that moment is inside one of the played segments.
const mapClip = (segs: Seg[], t: number) => { const P = placeSegs(segs); const s = P.find(g => !g.hold && t >= g.from && t < g.from + g.dur); return s ? s.at + f(t - s.from) : null; };

const TapMark = ({ at, rect, s }: { at: number; rect: Rect; s: number }) => {
  const fr = useCurrentFrame();
  const d = fr - at;
  // Visible only up to the tap: a tap can change the layout, so the mark must not linger on the old spot.
  if (d < -10 || d > 7) return null;
  const inP = lerp(d, -10, -2, 0, 1), outP = lerp(d, 0, 7, 1, 0), ring = lerp(d, 0, 7, 0, 1), pad = 6;
  return (
    <>
      <div style={{ position: 'absolute', left: (rect.x - pad) * s, top: (rect.y - pad) * s, width: (rect.w + 2 * pad) * s, height: (rect.h + 2 * pad) * s,
        borderRadius: 14 * s, background: 'rgba(244,132,159,.20)', border: `${2.5 * Math.max(1, s * 0.8)}px solid #f4849f`, opacity: inP * outP, transform: `scale(${0.94 + 0.06 * inP})` }} />
      <div style={{ position: 'absolute', left: (rect.x + rect.w / 2) * s - 30 * s, top: (rect.y + rect.h / 2) * s - 30 * s, width: 60 * s, height: 60 * s, borderRadius: '50%',
        border: `${2 * s}px solid rgba(244,132,159,${(1 - ring) * 0.8})`, transform: `scale(${0.4 + ring * 1.2})`, opacity: d >= 0 ? 1 : 0 }} />
    </>
  );
};
const Phone = ({ x, y, s, children, marks = [], opacity = 1 }:
  { x: number; y: number; s: number; children: React.ReactNode; marks?: { at: number; rect: Rect }[]; opacity?: number }) => {
  const W = 390 * s, H = 844 * s, b = 9 + 4 * s, R = 52 * s;
  return (
    <div style={{ position: 'absolute', left: x - b, top: y - b, width: W + 2 * b, height: H + 2 * b, borderRadius: R + b, background: '#1f2025', opacity,
      boxShadow: '0 40px 90px -30px rgba(58,29,54,.45), 0 0 0 1.5px rgba(255,255,255,.25) inset' }}>
      <div style={{ position: 'absolute', left: b, top: b, width: W, height: H, borderRadius: R, overflow: 'hidden', background: '#fff' }}>
        <div style={{ position: 'absolute', inset: 0 }}>{children}</div>
        {marks.map((m, i) => <TapMark key={i} {...m} s={s} />)}
      </div>
    </div>
  );
};
const Video = ({ src, from, hold }: { src: string; from: number; hold?: boolean }) => {
  const v = <OffthreadVideo src={staticFile(`clips/${src}.mp4`)} startFrom={f(from)} muted style={{ width: '100%' }} />;
  return hold ? <Freeze frame={0}>{v}</Freeze> : v;
};
const Footage = ({ src, segs }: { src: string; segs: Seg[] }) => (
  <>{placeSegs(segs).map((g, i) => <Sequence key={i} from={g.at} durationInFrames={f(g.dur)} layout="none"><Video src={src} from={g.from} hold={g.hold} /></Sequence>)}</>
);
const tapsOn = (segs: Seg[], taps: Tap[]) => taps.map(t => ({ at: mapClip(segs, t.clip), rect: t.rect })).filter((t): t is { at: number; rect: Rect } => t.at !== null);
const TapSounds = ({ marks }: { marks: { at: number }[] }) => <>{marks.map((m, i) => <Sfx key={i} name="tap" at={Math.max(0, m.at - 1)} volume={0.5} />)}</>;
// One phone on the left, playing segments with mapped taps.
const PhoneShot = ({ src, segs, taps = [], x = 360, y = 96, s = 1.04, cam }: { src: string; segs: Seg[]; taps?: Tap[]; x?: number; y?: number; s?: number; cam?: (fr: number) => { x: number; y: number; s: number } }) => {
  const fr = useCurrentFrame(); const { fps } = useVideoConfig();
  const inP = spring({ frame: fr, fps, config: { damping: 200 } });
  const marks = tapsOn(segs, taps);
  const c = cam ? cam(fr) : { x, y, s };
  return (<>
    <Phone x={c.x} y={c.y + (1 - inP) * 40} s={c.s} opacity={inP} marks={marks}><Footage src={src} segs={segs} /></Phone>
    <TapSounds marks={marks} />
  </>);
};

/* ---------- sound ---------- */
const Sfx = ({ name, at, volume = 0.5, dur }: { name: string; at: number; volume?: number; dur?: number }) => (
  <Sequence from={at} durationInFrames={dur} layout="none"><Audio src={staticFile(`sfx/${name}.wav`)} volume={volume} /></Sequence>
);
const Vo = ({ id, at, volume = 1 }: { id: string; at: number; volume?: number }) => (
  <Sequence from={f(at)} layout="none"><Audio src={staticFile(`vo/${id}.mp3`)} volume={volume} /></Sequence>
);

/* ================= Diane’s moment ================= */
const Problem = () => {
  const fr = useCurrentFrame(); const { fps } = useVideoConfig();
  const up = spring({ frame: fr - 4, fps, config: { damping: 200 } });
  const note = spring({ frame: fr - 34, fps, config: { damping: 18, stiffness: 120 } });
  return (
    <AbsoluteFill>
      <Dark />
      <Phone x={380} y={120 + (1 - up) * 50} s={0.97} opacity={up}>
        <AbsoluteFill style={{ background: 'linear-gradient(170deg, #4a2442 0%, #241020 60%, #1a0c18 100%)', fontFamily: FONT, color: '#fff', alignItems: 'center' }}>
          <div style={{ marginTop: 92, fontSize: 19, fontWeight: 500, opacity: 0.8 }}>Thursday, September 24</div>
          <div style={{ fontSize: 92, fontWeight: 600, letterSpacing: -3, lineHeight: 1 }}>12:40</div>
          <div style={{ position: 'absolute', top: 300, left: 16, right: 16, borderRadius: 26, padding: '16px 18px', background: 'rgba(255,255,255,.16)',
            transform: `translateY(${(1 - note) * -30}px) scale(${0.96 + 0.04 * note})`, opacity: note }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, opacity: 0.75, letterSpacing: 0.4 }}><span>PRESTON HOLLOW PRIMARY CARE</span><span>now</span></div>
            <div style={{ fontSize: 17, fontWeight: 600, marginTop: 6 }}>Dr. Patel</div>
            <div style={{ fontSize: 16, lineHeight: 1.35, marginTop: 3, opacity: 0.95 }}>After your bone-density scan, I’d like you to start supervised strength training.</div>
          </div>
        </AbsoluteFill>
      </Phone>
      <div style={{ position: 'absolute', left: 930, top: 300, width: 900 }}>
        <Eyebrow text="Diane, 52 · design-firm founder · caring for her mom" at={18} color="rgba(255,255,255,.62)" />
        <Words lines={['“I want to try strength.', 'I just don’t know', 'where to start.”']} at={30} color="#fff" hiLine={[2]} hiColor={BLUSH} size={78} stagger={4} />
        <div style={{ fontFamily: FONT, fontSize: 22, color: 'rgba(255,255,255,.55)', marginTop: 30, opacity: lerp(fr, 120, 135, 0, 1) }}>Diane, the day she joined Plait</div>
      </div>
    </AbsoluteFill>
  );
};

/* ================= Meet Plait ================= */
const Wordmark = ({ h = 112 }: { h?: number }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: h * 0.36 }}>
    <Img src={staticFile('plait-mark.png')} style={{ height: h * 1.34, filter: 'brightness(0)', opacity: 0.88 }} />
    <Img src={staticFile('plait-wordmark.png')} style={{ height: h, filter: 'brightness(0)', opacity: 0.88 }} />
  </div>
);
const Reveal = () => {
  const fr = useCurrentFrame();
  const p = lerp(fr, 0, 14, 0, 1);
  return (
    <AbsoluteFill>
      <Light />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 400, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <div style={{ fontFamily: FONT, fontWeight: 600, fontSize: 30, letterSpacing: 6, color: BODY, textTransform: 'uppercase', opacity: p }}>Meet</div>
        <div style={{ marginTop: 26, opacity: p, transform: `translateY(${(1 - p) * 16}px) scale(${1 + lerp(fr, 0, 78, 0, 0.03)})`, filter: `blur(${(1 - p) * 8}px)` }}><Wordmark /></div>
      </div>
    </AbsoluteFill>
  );
};

/* ================= Diane’s moments: her week, in her voice ================= */
const MOMENT: Record<string, [string, string[], string[], string]> = {
  m1: ['Wednesday · 3:04 AM', ['“It’s three a.m. again.', 'Is that showing up anywhere?”'], ['three', 'a.m.'], 'd1'],
  m2: ['Wednesday · 8:10 AM · new lab results', ['“My new labs came in.', 'What actually changed?”'], ['changed?”'], 'd2'],
  m3: ['Wednesday · 12:30 PM', ['“I always forget what', 'I meant to ask Dr. Patel.”'], ['forget'], 'd3'],
  m4: ['Wednesday · 6:40 PM', ['“Mom’s appointment moved', 'to Thursday. That’s my session.”'], ['Thursday.'], 'd4'],
  m5: ['Friday · 2:28 PM · Plait strength room', ['“Okay. I’m here.”'], ['here.”'], 'd5'],
  m6: ['Sunday · week four', ['“I didn’t think I’d', 'still be doing this.”'], ['still'], 'd6'],
};
const Moment = ({ k }: { k: string }) => {
  const fr = useCurrentFrame();
  const [when, lines, hi, voice] = MOMENT[k];
  const D = f(S[k][1]);
  return (
    <AbsoluteFill>
      <Dark />
      <div style={{ position: 'absolute', left: 240, top: 360, width: 1440 }}>
        <Eyebrow text={`Diane · ${when}`} at={2} color="rgba(255,255,255,.62)" />
        <Words lines={lines} at={8} color="#fff" hi={hi} hiColor={BLUSH} size={84} stagger={3} />
      </div>
      <Sequence from={f(0.35)} layout="none"><Audio src={staticFile(`vo/${voice}.mp3`)} volume={1} /></Sequence>
      <AbsoluteFill style={{ background: PAPER, opacity: lerp(fr, D - 10, D, 0, 1) }} />
    </AbsoluteFill>
  );
};
const moments = Object.fromEntries(Object.keys(MOMENT).map(k => [k, () => <Moment k={k} />])) as Record<string, React.FC>;

/* ================= showcase scenes ================= */
// Crossfading single headline for a phone shot: [fromFrame, eyebrow, lines, hi].
type Beat = [number, string, string[], string[]];
const Headline = ({ beats, left = 1000, top = 380 }: { beats: Beat[]; left?: number; top?: number }) => {
  const fr = useCurrentFrame();
  const i = beats.reduce((a, [t], k) => (fr >= t ? k : a), -1);
  if (i < 0) return null;
  const [t, eb, lines, hi] = beats[i];
  const out = i + 1 < beats.length ? lerp(fr, beats[i + 1][0] - 8, beats[i + 1][0], 1, 0) : 1;
  return (
    <div key={i} style={{ position: 'absolute', left, top, width: 820, opacity: out }}>
      <Eyebrow text={eb} at={t} />
      <Words lines={lines} at={t + 4} hi={hi} />
    </div>
  );
};

/* Day one: her answer, her profile woven, her scores, her why */
const INTAKE_SEGS: Seg[] = [
  { from: 0.4, dur: 3.2 }, { from: 3.6, dur: 0.6, hold: true },                   // she types her answer
  { from: 6.3, dur: 1.3 },                                                        // Weaving your profile
  { from: 13.4, dur: 1.1, hold: true }, { from: 16.0, dur: 0.95, hold: true },    // Move 59 · Mend 41
  { from: 18.6, dur: 0.95, hold: true }, { from: 21.2, dur: 0.95, hold: true },   // Mind 43 · Maintain 49
  { from: 23.6, dur: 1.3 }, { from: 24.9, dur: 1.15, hold: true },               // Your PLAIT profile
  { from: 10.7, dur: 3.5, hold: true },                                           // Lock in your focus · her why
];
const Intake = () => {
  const P = placeSegs(INTAKE_SEGS);
  return (
    <AbsoluteFill>
      <Light />
      <PhoneShot src="scores" segs={INTAKE_SEGS} s={1.12} x={360} y={56} />
      <Headline beats={[
        [0, 'Day one · intake', ['In her', 'own words.'], ['own']],
        [P[2].at, 'Day one · her profile', ['Where she’s', 'starting.'], ['starting.']],
        [P[9].at, 'Day one · her goals', ['And why', 'it matters.'], ['why']],
      ]} />
    </AbsoluteFill>
  );
};

const CALL_TAPS2: Tap[] = [{ clip: 2.628, rect: { x: 20, y: 123.4, w: 350, h: 59 } }, { clip: 4.04, rect: { x: 294, y: 12, w: 76, h: 32 } }];
const PEOPLE: [string, string, string, number][] = [['Elena', 'her coach', '#1fb8a6', 300], ['Oura', 'her sleep', '#b9a6ff', 520], ['Dr. Patel', 'her doctor', '#f4849f', 740]];
const CallFull = () => {
  const fr = useCurrentFrame(); const { fps } = useVideoConfig();
  const settle = spring({ frame: fr, fps, config: { damping: 200, stiffness: 90 } });
  const vAt = (id: string) => f(CALLB.voice.find(v => v[0] === id)![1]);
  const zoomAt = f(4.2);
  const z = lerp(fr, zoomAt, zoomAt + 24, 0, 1);
  const s = 1.04 + (1.62 - 1.04) * z, x = 360 + (250 - 360) * z, y = 96 + (60 - 96) * z;
  const marks = tapsOn([...CALL_INTRO], CALL_TAPS2);
  const group = fr < vAt('c7_plait') ? 0 : fr < vAt('c10_diane') ? 1 : 2;
  const chipsIn = lerp(fr, zoomAt + 10, zoomAt + 26, 0, 1);
  const cap = { x: x + 195 * s, y: y + 300 * s };
  // handoffs: what Plait moves between people
  const hand = (at: number, text: string, fromPt: { x: number; y: number }, toPt: { x: number; y: number }, c: string) => {
    const p = lerp(fr, at, at + 30, 0, 1); const vis = fr >= at && fr < at + 60 ? 1 - lerp(fr, at + 44, at + 60, 0, 1) : 0;
    if (vis <= 0) return null;
    const cx = fromPt.x + (toPt.x - fromPt.x) * p, cy = fromPt.y + (toPt.y - fromPt.y) * p - Math.sin(p * Math.PI) * 70;
    return <div style={{ position: 'absolute', left: cx, top: cy, transform: 'translate(-50%, -50%)', opacity: vis, background: '#fff', borderRadius: 999, padding: '12px 22px',
      boxShadow: '0 16px 36px -12px rgba(58,29,54,.35)', fontFamily: FONT, fontWeight: 600, fontSize: 26, color: INK, whiteSpace: 'nowrap', display: 'flex', alignItems: 'center', gap: 10 }}>
      <span style={{ width: 12, height: 12, borderRadius: 6, background: c }} />{text}</div>;
  };
  const chipPt = (i: number) => ({ x: 1300, y: PEOPLE[i][3] + 40 });
  return (
    <AbsoluteFill>
      <Light />
      <Phone x={x} y={y} s={s} opacity={settle} marks={marks}><Footage src="callfull" segs={CALLB.segs} /></Phone>
      <TapSounds marks={marks} />
      <div style={{ position: 'absolute', left: 1180, top: 150, opacity: chipsIn, fontFamily: FONT, fontWeight: 600, fontSize: 21, letterSpacing: 3.2, textTransform: 'uppercase', color: BODY }}>Talk to Plait · live voice</div>
      {PEOPLE.map(([n, sub, c, top], i) => {
        const on = i === group;
        return (
          <div key={n} style={{ position: 'absolute', left: 1180, top, opacity: chipsIn * (on ? 1 : 0.38), transform: `scale(${on ? 1 : 0.94})`, transformOrigin: 'left center',
            display: 'flex', alignItems: 'center', gap: 18, background: on ? '#fff' : 'rgba(255,255,255,.4)', borderRadius: 999, padding: '20px 34px', boxShadow: on ? '0 20px 44px -18px rgba(58,29,54,.35)' : 'none' }}>
            <span style={{ width: 18, height: 18, borderRadius: 9, background: c }} />
            <span style={{ fontWeight: 600, fontSize: 44, color: INK, fontFamily: FONT, letterSpacing: -1 }}>{n}</span>
            <span style={{ fontWeight: 500, fontSize: 28, color: BODY, fontFamily: FONT }}>{sub}</span>
          </div>
        );
      })}
      {hand(vAt('c5_plait') + 12, 'Friday 2:30 with Elena', cap, chipPt(0), '#1fb8a6')}
      {hand(vAt('c9_plait') + 6, '6 h 48 m → 5 h 54 m', chipPt(1), cap, '#b9a6ff')}
      {hand(vAt('c15_plait') + 10, 'Mon 11:00 · her note', cap, chipPt(2), '#f4849f')}
      {CALLB.voice.map(([id, at]) => <Sequence key={id} from={f(at)} layout="none"><Audio src={staticFile(`vo/${id}.mp3`)} volume={0.95} /></Sequence>)}
    </AbsoluteFill>
  );
};

/* Friday: Elena's code travels to Diane's phone */
const Friday = () => {
  const fr = useCurrentFrame(); const { fps } = useVideoConfig();
  const inP = spring({ frame: fr, fps, config: { damping: 200 } });
  const s = 1.0, top = 112, ex = 640, dx = 1150, D = f(S.friday[1]);
  const flyAt = f(1.3), typeAt = f(2.3), plaited = typeAt + f(1.9 + 0.95), flip = plaited + 10;
  const p = lerp(fr, flyAt, flyAt + 26, 0, 1), vis = fr >= flyAt && fr < typeAt + 6 ? 1 - lerp(fr, typeAt - 4, typeAt + 6, 0, 1) : 0;
  const from = { x: ex + 195 * s, y: top + 527 * s }, to = { x: dx + 195 * s, y: top + 682 * s };
  const cx = from.x + (to.x - from.x) * p, cy = from.y + (to.y - from.y) * p - Math.sin(p * Math.PI) * 140;
  const dianeSegs: Seg[] = [{ from: 11.0, dur: 2.3, hold: true }, { from: 11.4, dur: 1.9 }, { from: 13.3, dur: 1.5 }, { from: 14.9, dur: S.friday[1] - 5.7, hold: true }];
  const label = (t: string, x: number) => <div style={{ position: 'absolute', left: x, top: top + 844 * s + 30, width: 390 * s, textAlign: 'center', fontFamily: FONT, fontWeight: 600, fontSize: 24, color: INK, opacity: inP }}>{t}</div>;
  return (
    <AbsoluteFill>
      <Light />
      <div style={{ position: 'absolute', left: 90, top: 380, width: 500 }}>
        <Eyebrow text="Friday · 2:30 PM" at={4} />
        <Words lines={['She shows up.', 'Elena sees it too.']} at={10} size={64} hi={['Elena']} />
      </div>
      <Phone x={ex} y={top + (1 - inP) * 40} s={s} opacity={inP}>
        <Sequence from={0} durationInFrames={flip} layout="none"><Video src="checkin" from={5.6} hold /></Sequence>
        <Sequence from={flip} durationInFrames={D - flip} layout="none"><Video src="checkin" from={20.0} hold /></Sequence>
      </Phone>
      <Phone x={dx} y={top + (1 - inP) * 40} s={s} opacity={inP}><Footage src="checkin" segs={dianeSegs} /></Phone>
      {label('Elena · her coach', ex)}
      {label('Diane', dx)}
      {vis > 0 && <div style={{ position: 'absolute', left: cx, top: cy, transform: `translate(-50%, -50%) scale(${1 + Math.sin(p * Math.PI) * 0.12})`, opacity: vis, background: '#fff', borderRadius: 18,
        padding: '14px 26px', boxShadow: '0 20px 44px -14px rgba(58,29,54,.4)', fontFamily: FONT, fontWeight: 600, fontSize: 40, letterSpacing: 6, color: INK }}>283 917</div>}
      <Sfx name="glide" at={flyAt} volume={0.35} />
      <Sfx name="confirm" at={plaited} volume={0.3} />
    </AbsoluteFill>
  );
};

/* The Memo: four weeks, four cards */
const MEMO2_SEGS: Seg[] = [
  { from: 19.4, dur: 1.6 },                                      // Profile → Open memo (tap 20.578)
  { from: 21.0, dur: 3.9 },                                      // Hi, Diane · her words · 2/10
  { from: 28.4, dur: 3.3 },                                      // 180 minutes · 6 sessions
  { from: 33.9, dur: 3.9 },                                      // Thursday didn’t work. Friday did.
  { from: 39.2, dur: 4.3 }, { from: 43.5, dur: 0.9, hold: true }, // You knew what to ask for · 2 → 4 · Elena’s reply
];
const MemoCards = () => {
  const P = placeSegs(MEMO2_SEGS);
  return (
    <AbsoluteFill>
      <Light />
      <PhoneShot src="finale" segs={MEMO2_SEGS} taps={[{ clip: 20.578, rect: { x: 36, y: 317, w: 102.1, h: 32 } }]} s={1.12} x={360} y={56} />
      <Headline beats={[
        [0, 'Week four · her Plait Memo', ['What her', 'month added up to.'], ['month']],
        [P[2].at, 'Week four · her Plait Memo', ['180 minutes.', 'Six sessions.'], ['Six']],
        [P[3].at, 'Week four · her Plait Memo', ['Thursday didn’t work.', 'Friday did.'], ['Friday']],
        [P[4].at, 'Week four · her Plait Memo', ['She knew what', 'to ask for.'], ['ask']],
      ]} />
    </AbsoluteFill>
  );
};

/* ================= the idea: three strands, one plan ================= */
type StrandKey = 'coach' | 'records' | 'doctor';
const IDEA: [StrandKey, string, string, string][] = [
  ['coach', 'Her coach', 'Elena · sessions, check-ins', '#1fb8a6'],
  ['records', 'Her health records', 'Oura sleep · lab reports', '#b9a6ff'],
  ['doctor', 'Her doctor', 'Dr. Patel · visit prep', '#f4849f'],
];
// One braid path per strand: apart on the left, braided after `mx`, as one plan on the right.
const braidPath = (i: number, x0: number, mx: number, x1: number, cy: number, gap: number, amp: number) => {
  const pts: string[] = [];
  for (let x = x0; x <= x1; x += 6) {
    const m = Math.min(1, Math.max(0, (x - (mx - 260)) / 260)), e = m * m * (3 - 2 * m);
    const y = cy + (i - 1) * gap * (1 - e) + amp * e * Math.sin((x - mx) / 46 + (i * 2 * Math.PI) / 3);
    pts.push(`${pts.length ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`);
  }
  return pts.join(' ');
};
const Braid = ({ draw, x0, mx, x1, cy, gap = 120, amp = 20, w = 16 }: { draw: (i: number) => number; x0: number; mx: number; x1: number; cy: number; gap?: number; amp?: number; w?: number }) => (
  <svg width={1920} height={1080} style={{ position: 'absolute', inset: 0 }}>
    {IDEA.map(([k, , , c], i) => (
      <path key={k} d={braidPath(i, x0, mx, x1, cy, gap, amp)} fill="none" stroke={c} strokeWidth={w} strokeLinecap="round" pathLength={1}
        strokeDasharray="1 1" strokeDashoffset={1 - draw(i)} />
    ))}
  </svg>
);
const End = () => {
  const fr = useCurrentFrame();
  const at = (t: number) => f(0.15 + t);                                  // n15 word onsets
  const nouns = [at(1.22), at(2.08), at(3.0)], woven = at(3.9);
  const draw = (i: number) => 0.42 * lerp(fr, nouns[i] - 4, nouns[i] + 12, 0, 1) + 0.58 * lerp(fr, woven, woven + 26, 0, 1);
  const tag = lerp(fr, woven + 20, woven + 34, 0, 1);
  return (
    <AbsoluteFill>
      <Light />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 180, display: 'flex', justifyContent: 'center' }}><Wordmark h={92} /></div>
      <Braid draw={draw} x0={560} mx={1000} x1={1360} cy={560} gap={56} amp={12} w={12} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 690, textAlign: 'center', fontFamily: FONT }}>
        <div style={{ fontWeight: 600, fontSize: 50, color: INK, letterSpacing: -1.2, opacity: lerp(fr, nouns[0] - 4, nouns[0] + 10, 0, 1) }}>
          Her coach, her records, her doctor.
        </div>
        <div style={{ fontWeight: 600, fontSize: 50, color: ROSE_TEXT, letterSpacing: -1.2, marginTop: 6, opacity: lerp(fr, woven, woven + 12, 0, 1) }}>
          One wellness plan that fits her week.
        </div>
        <div style={{ fontWeight: 500, fontSize: 26, color: BODY, marginTop: 34, opacity: tag }}>Holistic wellness for women in midlife.</div>
      </div>
    </AbsoluteFill>
  );
};

const SCENES: [string, React.FC][] = [
  ['problem', Problem], ['reveal', Reveal], ['intake', Intake], ['m4', moments.m4], ['callfull', CallFull], ['friday', Friday], ['memocards', MemoCards], ['end', End],
];
// Narration (voice/voice.mjs), placed relative to its scene.
const NARRATION: [string, string, number][] = [
  ['n01', 'problem', 0.3], ['n02', 'reveal', 0.25], ['n03', 'intake', 3.9], ['n11', 'friday', 0.4], ['n14', 'memocards', 0.3], ['n14a', 'memocards', 6.0], ['n14b', 'memocards', 9.65], ['n14c', 'memocards', 13.2], ['n15', 'end', 0.15],
];

export const Film = () => (
  <AbsoluteFill style={{ background: PAPER }}>
    {SCENES.map(([k, C]) => <Sequence key={k} from={f(S[k][0])} durationInFrames={f(S[k][1])}><C /></Sequence>)}
    {NARRATION.map(([id, sc, off]) => <Vo key={id} id={id} at={S[sc][0] + off} />)}
    <Sfx name="reveal" at={f(S.reveal[0]) - 4} volume={0.22} dur={f(2.6)} />
  </AbsoluteFill>
);

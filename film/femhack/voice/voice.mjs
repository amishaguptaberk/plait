// Renders the film's narration and the live-call voices with ElevenLabs.
// Narration is one continuous story: each segment is requested with its neighbours as
// previous_text / next_text so the read keeps one delivery across cuts.
// The call lines are the exact captions the deployed demo shows on the live call.
// Key: ELEVENLABS_API_KEY in plait-/.env.local (never printed).
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const env = Object.fromEntries(readFileSync(new URL('../../../.env.local', import.meta.url), 'utf8').split('\n')
  .map(l => l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)).filter(Boolean).map(m => [m[1], m[2].replace(/^['"]|['"]$/g, '')]));
const KEY = env.ELEVENLABS_API_KEY; if (!KEY) { console.error('ELEVENLABS_API_KEY missing in plait-/.env.local'); process.exit(1); }
const VOICE = {
  narrator: env.ELEVEN_VOICE_NARRATOR || 'cgSgspJ2msm6clMCkdW9',  // Jessica: warm, conversational
  diane: env.ELEVEN_VOICE_DIANE || 'XrExE9yKIg1WjnnlVkGX',        // same voices as film/render-eleven.mjs
  plait: env.ELEVEN_VOICE_PLAIT || 'EXAVITQu4vr4xnSDxMaL',
};
const OUT = new URL('../remotion/public/vo/', import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });

export const NARRATION = [
  ['n01', 'Diane is fifty-two. She runs her own design firm, she helps care for her mom, and her doctor just told her to start lifting.'],
  ['n01b', 'Her coach, her doctor, and her sleep data all live in different places. Diane is the one holding it all together.'],
  ['n02', 'Meet Plait.'],
  ['n02b', 'Plait weaves her coach, her health records, and her doctor into one wellness plan that fits her week.'],
  ['n03', 'On day one, Plait shows her where she is starting.'],
  ['n05', 'So she brings in her sleep from her Oura Ring, and sees the last three nights.'],
  ['n06', 'Her lab results land in Plait, right next to her sleep.'],
  ['n07', 'Plait saves her question for Dr. Patel, and books the follow-up.'],
  ['n10', 'She does not start over. She just asks.'],
  ['n11', 'She shows up, and Elena sees it too.'],
  ['n12', 'Every session adds to her progress.'],
  ['n13', 'And her club is right there with her.'],
  ['n13b', 'Diane never has to be the go-between. Plait keeps her coach, her doctor, and her data in step.'],
  ['n14', 'Four weeks in, Plait shows her what it all added up to.'],
  ['n14a', 'A hundred and eighty minutes. Six sessions.'],
  ['n14b', 'Thursday didn’t work. Friday did.'],
  ['n14c', 'And she knew exactly what to ask for.'],
  ['n15', 'Plait. Her coach, her records, and her doctor, woven into one wellness plan that fits her week.'],
];
// Diane, in her own voice: the moments that open each part of her week.
export const MOMENTS = [
  ['d1', 'It is three a.m. again. Is that showing up anywhere?'],
  ['d2', 'My new labs came in. What actually changed?'],
  ['d3', 'I always forget what I meant to ask Dr. Patel.'],
  ['d4', 'Mom’s appointment moved to Thursday. That’s my session.'],
  ['d5', 'Okay. I’m here.'],
  ['d6', 'I didn’t think I’d still be doing this.'],
];
export const CALL = [
  ['c1_diane', 'diane', 'I can’t make Thursday. My mom needs me at her appointment. Is Elena free Friday?'],
  ['c2_plait', 'plait', 'Elena can do Friday at two-thirty or three-thirty.'],
  ['c3_diane', 'diane', 'Two-thirty.'],
  ['c3b_plait', 'plait', 'Want me to move Thursday to Friday at two-thirty with Elena? It’s still included.'],
  ['c4_diane', 'diane', 'Yes, please.'],
  ['c5_plait', 'plait', 'Okay, Friday at two-thirty is yours. Same coach.'],
  ['c6_diane', 'diane', 'Thank you. That’s one less thing.'],
  ['c7_plait', 'plait', 'How’d you sleep last night? You said Tuesday was rough.'],
  ['c8_diane', 'diane', 'Not great. Was it actually shorter?'],
  ['c9_plait', 'plait', 'Across the last three nights you brought in, it went from just under seven hours to just under six.'],
  ['c10_diane', 'diane', 'I woke up sweaty again. I keep meaning to call Dr. Patel.'],
  ['c11_plait', 'plait', 'Want me to see when she’s free?'],
  ['c12_diane', 'diane', 'Monday after Pilates, if she has anything.'],
  ['c13_plait', 'plait', 'She has a video visit Monday at eleven. That fits after Pilates. Want me to book it?'],
  ['c14_diane', 'diane', 'Yes, please. And can you save what I said about waking up?'],
  ['c15_plait', 'plait', 'You’re set for eleven. I saved what you said for your visit.'],
];

// The team says "plate"; the TTS reads "Plait" as "plat", so it gets a phonetic spelling. Captions keep "Plait".
const say = t => t && t.replace(/\bPlait\b/g, 'Plate');
async function tts(file, voice, text, prev, next, settings) {
  text = say(text); prev = say(prev); next = say(next);
  if (existsSync(OUT + file + '.mp3') && !process.argv.includes('--force')) return;
  const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voice}?output_format=mp3_44100_128`, {
    method: 'POST', headers: { 'xi-api-key': KEY, 'content-type': 'application/json' },
    body: JSON.stringify({ text, model_id: 'eleven_multilingual_v2', previous_text: prev || undefined, next_text: next || undefined, voice_settings: settings }),
  });
  if (!r.ok) throw new Error(`${file}: HTTP ${r.status} ${(await r.text()).slice(0, 200)}`);
  writeFileSync(OUT + file + '.mp3', Buffer.from(await r.arrayBuffer()));
}
const dur = f => +execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', OUT + f + '.mp3']).toString().trim();

const narr = { stability: 0.55, similarity_boost: 0.8, style: 0.15, use_speaker_boost: true };
const call = { stability: 0.45, similarity_boost: 0.8, style: 0.35, use_speaker_boost: true };
for (let i = 0; i < NARRATION.length; i++) {
  const [id, text] = NARRATION[i];
  await tts(id, VOICE.narrator, text, NARRATION.slice(Math.max(0, i - 2), i).map(x => x[1]).join(' '), NARRATION[i + 1]?.[1], narr);
}
for (const [id, who, text] of CALL) await tts(id, VOICE[who], text, null, null, call);
const inner = { stability: 0.45, similarity_boost: 0.8, style: 0.35, use_speaker_boost: true };
for (const [id, text] of MOMENTS) await tts(id, VOICE.diane, text, null, null, inner);
const durations = Object.fromEntries([...NARRATION.map(n => n[0]), ...CALL.map(c => c[0]), ...MOMENTS.map(m => m[0])].map(id => [id, +dur(id).toFixed(3)]));
writeFileSync(OUT + 'durations.json', JSON.stringify(durations, null, 1));
console.log(durations);

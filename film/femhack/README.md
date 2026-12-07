# Plait · FemHack showcase film

[`plait-femhack-showcase.mp4`](plait-femhack-showcase.mp4) is a 2:02, 1920×1080 film with no music. It shows the Diane demo as one continuous story. Every phone shot is real footage captured from the deployed demo, https://plait-diane-demo.vercel.app. The only drawn screen is the opening lock-screen notification.

The pitch deck explains the product; this film is there to show how the app looks and feels.

## The cut

| Time | Scene | What's on screen |
|---|---|---|
| 0:00 | Diane | Lock-screen note from Dr. Patel. "I want to try strength. I just don't know where to start." |
| 0:08 | Meet Plait | The wordmark on blush |
| 0:10 | Intake | She types her answer into the real intake field, then *Weaving your profile*, then the score pages (Move 59, Mend 41, Mind 43, Maintain 49), then her PLAIT profile, then *Lock in your focus* with her why |
| 0:25 | Her thought | "Mom's appointment moved to Thursday. That's my session." |
| 0:29 | The call (one take) | Talk to Plait, live voice. Moves Thursday to Friday 2:30 with Elena. Plait asks "How'd you sleep last night?" and shows the Oura trend (just under seven hours to just under six). Offers Dr. Patel and books Monday 11:00. Saves her note for the visit. The chips for Elena, Oura and Dr. Patel light up as each comes in, and handoff cards show what Plait passes between them. |
| 1:30 | Friday | Elena's code (283 917) flies from her coach view to Diane's phone. "You're Plaited in." Elena's card turns to Attended. |
| 1:37 | Plait Memo | Hi, Diane; 180 minutes and 6 sessions; Thursday didn't work, Friday did; She knew what to ask for (2 → 4) |
| 1:55 | Close | The braid: her coach, her records, her doctor. One wellness plan that fits her week. |

## Layout

| Path | What it is |
|---|---|
| `remotion/src/Film.tsx` | The whole cut: scenes, clip segments, tap highlights, voice placement |
| `remotion/public/clips/` | Captured footage: `scores` (intake), `callfull` (the call), `checkin` (Friday), `finale` (Memo) |
| `remotion/public/vo/` | Narration (`n*`), Diane's thought (`d4`) and the call voices (`c*`) |
| `remotion/public/sfx/` | Tap, glide, confirm and reveal cues |
| `capture/capture.mjs` | Drives the deployed demo in headless Chromium and records the screen. Passes: `scores`, `callfull`, `checkin`, `finale` |
| `capture/marks-*.json` | The time of every real action, and the rectangle of each control tapped |
| `capture/tocfr.py` | Turns a capture into a constant 30 fps clip whose clock matches its marks |
| `voice/voice.mjs` | ElevenLabs voices. It reads `ELEVENLABS_API_KEY` from `plait-/.env.local` and spells Plait as "Plate" so it's pronounced correctly |
| `reference/pinkypromise-scenes.csv` | Scene cuts in the reference film (PinkyPromise, HackUTD 2026) |

## Rebuild

```bash
cd film/femhack/capture
node capture.mjs callfull && python3 tocfr.py callfull ../remotion/public/clips/callfull.mp4   # same for scores, checkin, finale
cd ../voice && node voice.mjs
cd ../remotion && npm install
npx remotion studio src/index.ts      # preview and edit
npx remotion render src/index.ts PlaitFemHack out/plait-femhack.mp4 --codec=h264 --crf=17
```

Captures need Playwright's Chromium (`chromium-1223`) in `~/Library/Caches/ms-playwright`. If Remotion can't download its own browser, pass `--browser-executable` pointing at Playwright's `chrome-headless-shell`.

## Notes

- **Demo data:** all people, records and integrations come from the demo's synthetic seed (`web/src/demo/diane-seed.json`). The demo's own UI labels them "Demo" and "Simulated".
- **Off-camera setup for the call:** Oura is connected before the call starts, as in the demo's own film. Diane's turns come from the demo's scripted presenter cues. After the call, the saved state shows the session moved and Dr. Patel's visit booked.
- **Voices** are synthesized: Diane and Plait use the same ElevenLabs voices as `film/render-eleven.mjs`.
- **Music:** none. The ElevenLabs key doesn't have music permission, and ChatCut music needs a Pro plan.
- **Audio level:** the delivered MP4 is normalized to −16 LUFS integrated, −1.5 dB true peak (`ffmpeg loudnorm`).

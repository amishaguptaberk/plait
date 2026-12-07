# Plait

Project-wide agent guidance (issue tracker, domain docs) lives in `AGENTS.md`.

## Motion for UI changes

Applies to every change to the member app prototype (`web/`) or any other UI in this repo.

Standing rule: for every UI change, inspect the current design and run
`find-animation-opportunities` when available. Implement motion where it improves feedback,
then review it in the actual flow. Preserve the project's visual system and verify reduced
motion. Choose other skills based on what the work needs. Every UI change ships with three
checks: an animation opportunity pass, an actual click-through in the running prototype, and a
reduced-motion check.

Run them in this order: audit (compare against the original screen at the same phone width) →
motion review → click-through that follows each link to the record it opens and back again.
Finish with paired screenshots at the same width.

1. Run `/find-animation-opportunities` on the affected flow, not only the edited component.
2. Implement the selected moments with `/animate`. Leave out the moments it rejects.
3. Run `/review-animations` against the running interface (`cd web && npm run dev`) to check
   the motion in the actual UI, not only in code.
4. Bring in other skills (for example `animation-performance`, `better-accessibility`,
   `mobile-native`) only when the review names a specific need.

Constraints:

- Preserve the existing design system in `docs/design/style.md`. Use its timings (160ms taps,
  240ms cards and list insertions, about 300ms sheets with no overshoot, 500ms one-time ring and
  chart draw-in), ease-out curves, and the 0.97 press scale. Nothing bounces on data and nothing
  scales on hover.
- Support `prefers-reduced-motion`: drop every transform and keep only short opacity fades
  (120ms), as the style guide specifies. Check reduced motion as part of the review.
- Reuse the motion helpers already in `web/src/lib/core.js` (segment and choice thumbs, sheet
  resize, progress draw-in) before adding new ones.

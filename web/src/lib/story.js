// Does Diane's typed message continue the step of Diane's demo that's waiting for her?
// Kept free of app state so the rule is tested on its own (test/story.test.js).
//
// - The scripted line, typed with small differences (quotes, spacing, case, end punctuation),
//   always continues the step.
// - When Plait has just asked an open question ("How did Friday work for you?"), her own words
//   answer it. That keeps the story on its scripted path, so the demo behaves the same every time.
// - Steps that act for her (move, book, set up check-ins) need her scripted line, so a "no"
//   never books or moves anything. Everything else goes to the coordinator agent.

export const normalize = t => String(t || '').normalize('NFKC')
  .replace(/[‘’]/g, "'").replace(/[“”]/g, '"')
  .replace(/\s+/g, ' ').trim().replace(/[.!?…]+$/, '').toLowerCase();

// Step → the question Plait asks right before it.
const OPEN_QUESTIONS = {
  reply: /\bhow did friday\b/i,
  sleep: /\bhow['’]?d you sleep\b/i,
};

export function storyStep({ next, expected, text, askedSinceHer = [] }) {
  if (!next || !normalize(text)) return null;
  if (expected && normalize(text) === normalize(expected)) return next;
  const q = OPEN_QUESTIONS[next];
  return q && askedSinceHer.some(m => q.test(m)) ? next : null;
}

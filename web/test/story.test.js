import { test } from 'node:test';
import assert from 'node:assert/strict';
import { storyStep } from '../src/lib/story.js';

const LINE = 'The time was good. I just felt silly asking how to set up the equipment.';
const ASKED = ['How did Friday at 2:30 work for you?'];

test('the exact scripted line continues the waiting step', () => {
  assert.equal(storyStep({ next: 'reply', expected: LINE, text: LINE }), 'reply');
});

test('small typing differences still match: curly quotes, spacing, case, end punctuation', () => {
  assert.equal(storyStep({ next: 'reply', expected: LINE, text: '  the time was good.  I just felt silly asking how to set up the equipment!' }), 'reply');
  assert.equal(storyStep({ next: 'x', expected: 'I can’t make Thursday.', text: "I can't make thursday" }), 'x');
});

test("Diane's own words answer an open question Plait just asked", () => {
  // Sunday: Plait asked how Friday went; any answer continues to the Ask Elena offer.
  assert.equal(storyStep({ next: 'reply', expected: LINE, text: 'It went well, but I was lost with the equipment.', askedSinceHer: ASKED }), 'reply');
  assert.equal(storyStep({ next: 'sleep', expected: 'Not great.', text: 'Up at three again', askedSinceHer: ['How’d you sleep last night? You said Tuesday was rough.'] }), 'sleep');
});

test('without that question on screen, other words go to the coordinator', () => {
  assert.equal(storyStep({ next: 'reply', expected: LINE, text: 'It went well, but I was lost with the equipment.' }), null);
  assert.equal(storyStep({ next: 'reply', expected: LINE, text: 'It went well.', askedSinceHer: ['Your nights were shorter this week. Want to do anything with that?'] }), null);
});

test('consent steps need the exact line, so a "no" never books or moves anything', () => {
  for (const next of ['move', 'docyes', 'docask', 'checkin']) {
    assert.equal(storyStep({ next, expected: 'Yes, please.', text: 'No thanks', askedSinceHer: ['Want me to book it?', 'How did Friday at 2:30 work for you?'] }), null, next);
  }
});

test('nothing waiting means nothing to continue', () => {
  assert.equal(storyStep({ next: null, expected: undefined, text: LINE, askedSinceHer: ASKED }), null);
  assert.equal(storyStep({ next: 'reply', expected: LINE, text: '   ', askedSinceHer: ASKED }), null);
});

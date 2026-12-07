import { I } from './icons.js';
import { SAMPLE } from './data.js';
import { S, resetState } from './state.js';
import { closeSheet, go } from './core.js';
import { playSplash } from '../screens/onboarding.js';
import { BLOCK, dianeItems, ovr } from '../screens/plan.js';

/* ---------- Demo entry points ---------- */
export function loadDiane(){S.persona=true;S.user.first='Diane';S.user.last='';Object.assign(S.ans,SAMPLE);S.goals=['race','sleep','community'];
 S.base={...BLOCK.base,overall:ovr(BLOCK.base),social:80};S.scores={...BLOCK.w4,overall:ovr(BLOCK.w4),social:82};
 S.why="Training is where I reset from a demanding job. I want to toe the line in December strong instead of fried, and do it with the people who make Plait feel like home.";S.whyTags=['Perform in my sport','Be part of a community','Feel like myself again'];
 S.plan={items:dianeItems()};S.credits=14;
 S.charges=[['Nov 10','Recovery shake + guest smoothie',22,'fuel'],['Nov 4','20-credit pack',190,'credit'],['Nov 3','Cold brew',6,'fuel'],['Nov 1','Plait Run Club hat',28,'shop']];S.onboarded=true}
export function seedMember(){if(!S.persona)loadDiane()}
export function demo(where){closeSheet();
 // Diane is the only member: every entry point lands in her state.
 if(where==='new'||where==='diane'){window.startDiane();return}
 if(!S.dd){window.startDiane()}
 if(where==='member'){go('home');return}
 go(where);return;
 seedMember();
 if(where==='results'){go('results');return}
 if(where==='member'){go('home');return}
 if(where==='wallet'){go('wallet');return}
 go(where);
}

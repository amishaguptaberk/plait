import { I } from './icons.js';
import { S, resetState } from './state.js';
import { closeSheet, go } from './core.js';
import { playSplash } from '../screens/onboarding.js';

/* ---------- Demo entry points ---------- */
// Maya's sample persona scores (demo only; her plan now comes from the API week).
const MAYA_BASE={move:74,mend:46,mind:58,maint:54},MAYA_W4={move:76,mend:53,mind:61,maint:58};
const ovr=s=>Math.round((s.move+s.mend+s.mind+s.maint)/4);
export function loadMaya(){S.persona=true;S.user.first='Maya';S.user.last='';S.goals=['race','sleep','community'];
 S.base={...MAYA_BASE,overall:ovr(MAYA_BASE),social:80};S.scores={...MAYA_W4,overall:ovr(MAYA_W4),social:82};
 S.why="Training is where I reset from a demanding job. I want to toe the line in December strong instead of fried, and do it with the people who make Plait feel like home.";S.whyTags=['Perform in my sport','Be part of a community','Feel like myself again'];
 S.credits=14;
 S.charges=[['Nov 10','Recovery shake + guest smoothie',22,'fuel'],['Nov 4','20-credit pack',190,'credit'],['Nov 3','Cold brew',6,'fuel'],['Nov 1','Plait Run Club hat',28,'shop']];S.onboarded=true}
export function seedMember(){if(!S.persona)loadMaya()}
export function demo(where){closeSheet();
 if(where==='new'){resetState();go('welcome');playSplash();return}
 seedMember();
 if(where==='results'){go('results');return}
 if(where==='member'){go('home');return}
 if(where==='wallet'){go('wallet');return}
 go(where);
}

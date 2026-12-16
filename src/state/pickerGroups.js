// look picker sections (chosen by the owner on 2026-12-16 over a flat grid
// and over sections with use filters). Labels live in i18n.js under picker.*;
// this file holds only ids.

// sections, in order. open: shown unfolded the first time (the user's own
// choice is remembered afterwards). Looks missing from every section (none
// today) fall into the last one, and the user's saved looks get their own
// section on top.
export const PICKER_GROUPS = [
  { id: 'poster', open: true,
    ids: ['prismFlute', 'lensLetters', 'nocturneArc', 'xeroxRiot', 'glitchStripes', 'botanicalPass', 'overprint', 'bigDots', 'speedBars'] },
  { id: 'texture', open: true,
    ids: ['printGrunge', 'grainGradient', 'popGlitch', 'cleanCmyk', 'newsprint', 'fractalGlass', 'lightStreaks', 'colorGlow'] },
  { id: 'old', open: false,
    ids: ['risoSwiss', 'lateSet', 'soulRevue', 'quietLine', 'risoZine'] },
];

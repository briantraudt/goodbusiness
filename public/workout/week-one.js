// Each cell is one illustration from Brian's original printable strength plan.
export const illustrationIds = [
  'pushups','chestpress','fly','pushdown','rotation',
  'dbrow','bandrow','curl','hammer','pullapart',
  'squat','bridge','legext','sideleg','hipband',
  'crunch','deadbug','reverse','bird','heel',
  'lateral','front','torso','shoulder','recoveryleg',
];
export const showIllustrations = day => typeof day === 'string' && day >= '2027-01-01' && day <= '2027-01-07';
export function illustrationPosition(id) {
  const i=illustrationIds.indexOf(id);
  if(i===-1)throw new Error('No illustration for '+id);
  return (i%5)*25+'% '+Math.floor(i/5)*25+'%';
}

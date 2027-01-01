// Photos are two-step demonstrations, grouped in compact contact sheets.
// Crop each row precisely to its photographed panel boundaries, without editing the photos.
const groups = [
  {asset:new URL('./photos/situps.webp',import.meta.url).href, ids:['situps'], rows:[0,512,1024],width:1536},
  {asset:new URL('./photos/strength-upper.webp',import.meta.url).href, ids:['shoulderpress','overheadtriceps','thighrow','shrug'], rows:[0,384,768,1152,1536]},
  {asset:new URL('./photos/strength-legs.webp',import.meta.url).href, ids:['gobletsquat','suitcasesquat','weightedbridge','suitcasemarch'], rows:[0,384,768,1152,1536]},
  {asset:new URL('./photos/recovery-mat.webp',import.meta.url).href, ids:['hamcurl','openbook','kneechest','trunkroll'], rows:[0,384,768,1152,1536]},
  {asset:new URL('./photos/mat-dumbbells.webp',import.meta.url).href, ids:['floortriceps','hingerow','reversefly','squatfree'], rows:[0,384,768,1152,1536]},
  {asset:new URL('./photos/mat-floor.webp',import.meta.url).href, ids:['dbrdl','clamshell','catcow','plank'], rows:[0,414,800,1184,1536]},
  {asset:new URL('./photos/push-pull.webp',import.meta.url).href, ids:['pushups','chestpress','fly','pushdown','rotation'], rows:[0,307,614,921,1228,1536]},
  {asset:new URL('./photos/back-arms.webp',import.meta.url).href, ids:['dbrow','bandrow','curl','hammer','pullapart'], rows:[0,307,614,921,1228,1536]},
  {asset:new URL('./photos/legs.webp',import.meta.url).href, ids:['squat','bridge','legext','sideleg','hipband'], rows:[0,307,614,921,1228,1536]},
  {asset:new URL('./photos/core.webp',import.meta.url).href, ids:['crunch','deadbug','reverse','bird','heel'], rows:[0,324,618,924,1233,1536]},
  {asset:new URL('./photos/shoulders-recovery.webp',import.meta.url).href, ids:['lateral','front','torso','shoulder','recoveryleg'], rows:[0,308,615,921,1241,1536]},
];
export const illustrationIds=groups.flatMap(group=>group.ids);
export const showIllustrations=day=>typeof day==='string'&&day>='2027-01-01'&&day<='2027-01-07';
export function demonstration(id) {
  if(id==='dailyplank')id='plank'; // Same demonstrated knee-forearm variation; a separate timed log.
  const group=groups.find(g=>g.ids.includes(id));
  if(!group)throw new Error('No photo for '+id);
  const i=group.ids.indexOf(id), top=group.rows[i],height=group.rows[i+1]-top,total=group.rows.at(-1);
  return {asset:group.asset,height,scale:100*total/height,y:100*top/(total-height),width:group.width??1024};
}
export function applyPhoto(node,id,half=null){
  const photo=demonstration(id);
  node.style.backgroundImage='url("'+photo.asset+'")';
  node.style.backgroundSize=(half===null?'100%':'200%')+' '+photo.scale+'%';
  node.style.backgroundPosition=(half===1?'100%':'0%')+' '+photo.y+'%';
  node.style.aspectRatio=(half===null?photo.width:photo.width/2)+' / '+photo.height;
}

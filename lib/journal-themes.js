// Descriptive primary themes for complete entries and gratitude excerpts.
// Classifications are derived from their text, not from invented content.
export const JOURNAL_THEMES=Object.freeze({
 faith:'Faith & spiritual growth',
 work:'Work & purpose',
 provision:'Provision & finances',
 relationships:'Family & relationships',
 wellness:'Health & sobriety',
 peace:'Peace, rest & reassurance',
 service:'Ministry & serving others',
 everyday:'Home, travel & everyday blessings',
 growth:'Personal growth & reflections',
 blessings:'Gratitude for life & blessings',
 unclear:'Unclear or incomplete'
});
export const THANKFUL_THEMES=JOURNAL_THEMES;
const signals={
 faith:/\b(?:faith|god(?:s|'s)?|easter|spirit.filled|salvation|savior|saviour|jesus|christ|gospel|scripture|bible|worship|holy spirit|forgiven|forgiveness|lord|prayer|trust(?:ing)? god|god(?:s|'s)? (?:love|grace|mercy|faithfulness|goodness|presence|word|will)|chosen|spiritual|relationship with god)\b/gi,
 work:/\b(?:work(?:ing|place)?|job|career|professional(?:ly)?|business|clients?|customers?|apps?|developer|software|projects?|proposals?|prototype|meetings?|presentations?|build(?:ing|s)?|maps|opportunit(?:y|ies)|pitch|income opportunity|company|offer|employment|office|team|deal|contracts?|launch|code|coding|partnership)\b/gi,
 provision:/\b(?:provision|provide[ds]?|financial(?:ly)?|finances?|money|income|paycheck|pay(?:ment|ing)?|salary|rent|mortgage|tax(?:es)?|invest(?:ment|ing)?|wealth|debt|bills?|afford|sale|sales|sold|buy|buying|purchase|land contract|tractor sale|stewardship)\b/gi,
 relationships:/\b(?:family|families|friends?|time w(?:ith)?|talks? w(?:ith)?|walk w(?:ith)?|call w(?:ith)?|convo w(?:ith)?|conversations? with|life partner|wife|husband|marriage|married|wedding|honeymoon|engagement|birthday|graduation|pregnan(?:t|cy)|daughter|son|children|child|kids?|boys|girls|baby|buddy|grandchild|grandchildren|grandpa|grandma|parents?|mom|mother|dad|father|sister|brother|uncle|aunt|neighbou?rs?|neighborhood|love[ds]? (?:me|each other)|spouse|fianc[eé]|reunion|together|relationships?)\b/gi,
 wellness:/\b(?:health(?:y|ier)?|healing|healed|heal|sick(?:ness)?|cancer|doctor|hospital|medicine|medical|pain|foot|heel|weight|pounds?|lbs?|eating|diet|sobriety|sober|alcohol|drinking|exercise|workout|walking|gym|strength|energy|body|recovery|feel(?:ing)? better|bite|self.control|food temptation|fitness|sleep apnea)\b/gi,
 peace:/\b(?:peace(?:ful)?|rest(?:ed|ful)?|sleep(?:ing)?|slept|calm(?:ness)?|anxious|anxiety|worr(?:y|ied)|fear|comfort(?:ed|ing)?|resting|routine|no alarm|busyness|quiet|reassur(?:ance|ed)|stillness|relax|restoration|hope)\b/gi,
 service:/\b(?:ministry|minist(?:er|ering)|mentor(?:ing|ship)?|witness(?:ing)?|testimony|share (?:the )?(?:gospel|good news|story)|bible stud(?:y|ies)|life group|small group|retirement home|serve|serving|servants? heart|help (?:the sick|others|people)|bless(?:ing)? others|lead(?:ing)? men|people to help|others in need|church|community)\b/gi,
 everyday:/\b(?:home|house|weather|rain|sunshine|sunrise|mornings?|day|weekend|vacation|trip|travel|flight|drive|car|truck|meal|food|cook(?:ing)?|bread|coffee|garden|plants?|outdoors|safe(?:ty)?|fun|hotel|water|water damage|floor|repair|warm|nature|beautiful|land|tractor|football|game|holiday|christmas|thanksgiving|party|dinner|room|spa|born in)\b/gi,
 growth:/\b(?:growth|chang(?:e|ed|es|ing)|new beginnings?|new things|new life|life changing|purpose|patience|bold(?:ness)?|discipline|perseverance|gratitude|learning|wisdom|direction|journey|progress|transformation|determination|courage|obedience|surrender|humi(?:lity|ble)|character|focus|clarity|going|keep going|rhythm)\b/gi,
 blessings:/\b(?:bless(?:ing|ings|ed)|thankful for (?:what|all)|amazing life|great life|life (?:i|we) have|grateful for life|what (?:i|we) have)\b/gi
};
const weight={faith:1.5,work:2.2,provision:2.4,relationships:2.4,wellness:2.1,peace:2.0,service:2.8,everyday:0.9,growth:1.4,blessings:1.2};
function score(text,factor,scores){
 for(const [key,re] of Object.entries(signals)){
  const matches=Array.from(String(text||'').matchAll(re),m=>m[0].toLowerCase());
  // Repeated words in a single clause do not drown out other topics.
  scores[key]+=(new Set(matches).size)*weight[key]*factor;
 }
}
export function classifyJournalTheme(text,{gratitude=false}={}){
 const raw=String(text||'');
 const meaningful=raw.replace(/\[[^\]]*\]|\((?:illegible|unreadable|unclear)\)|\b(?:illegible|unreadable|unclear|see)\b|[\d/\-.:!\s]/gi,'').trim();
 if(meaningful.length<4)return 'unclear';
 const scores=Object.fromEntries(Object.keys(signals).map(k=>[k,0]));
 score(raw,1,scores);
 if(!gratitude){
  // Prioritize explicitly described daily concerns and gratitude over generic
  // repeated encouragement, while retaining the full entry.
  for(const line of raw.split(/\r?\n/))if(/^\s*(?:(?:i|so|very)\s+)?(?:pray|praying|thankful|thankfully|grateful|thanks for)\b/i.test(line))score(line,1.4,scores);
 }
 const [key,total]=Object.entries(scores).sort((a,b)=>b[1]-a[1])[0];
 return total>0?key:gratitude?'blessings':'growth';
}
export function countThemes(items,labels,themeOf){
 const totals=Object.fromEntries(Object.keys(labels).map(k=>[k,0]));
 for(const item of items){
  const theme=themeOf(item);
  if(!Object.hasOwn(totals,theme))throw Error('Theme not represented in the theme list');
  totals[theme]++;
 }
 return Object.entries(totals).filter(([,count])=>count>0).sort((a,b)=>b[1]-a[1]);
}
// One shared filter UI across all four tabs.
export function renderThemeFilters({container,clear,items,labels,themeOf,active,onChange}){
 container.replaceChildren();
 const ranked=countThemes(items,labels,themeOf);
 if(active&&!ranked.some(([key])=>key===active)&&Object.hasOwn(labels,active))ranked.push([active,0]);
 for(const [key,total] of ranked){
  const btn=document.createElement('button');btn.type='button';btn.className='theme-choice';btn.setAttribute('aria-pressed',String(active===key));btn.setAttribute('aria-label',labels[key]+': '+total);
  const label=document.createElement('span');label.className='theme-label';label.textContent=labels[key];
  const bar=document.createElement('span');bar.className='theme-bar';bar.setAttribute('aria-hidden','true');const fill=document.createElement('span');fill.style.width=(items.length?100*total/items.length:0)+'%';bar.append(fill);
  const count=document.createElement('span');count.className='theme-count';count.textContent=String(total);
  btn.append(label,bar,count);btn.onclick=()=>onChange(active===key?null:key);container.append(btn);
 }
 clear.hidden=!active;clear.onclick=()=>onChange(null);
}

// Exact excerpts from explicit gratitude statements in transcriptions.
// Original journal entries remain the source of truth.
const gratitude=/\b(?:thankfull?\b|thankfully\b|grateful\b|thanks?\s+for\b|thank\s+(?:you\b|God\b)|praise\s+(?:God\b|Jesus\b|(?:the\s+)?Lord\b)|PTL\b|(?:feel(?:ing)?|am|so|very)\s+(?:so\s+|very\s+)?blessed\b)/i;
const prayerBoundary=/\s*(?:[.!?]+\s+|\s+[-–—]\s+)(?=(?:pray(?:ing)?\b|i\s+pray\b|please\s+(?:Lord|God)\b))/i;
const sectionStart=/^\s*(?:(?:so|very|really|extremely|super|especially|most)\s+)*(?:thankfull?\b|thankfully\b|grateful\b|thanks?\s+for\b|thank\s+(?:you\b|God\b)|praise\s+(?:God\b|Jesus\b|(?:the\s+)?Lord\b)|(?:i(?:'m| am|m)?\s+)(?:so\s+)?(?:thankful|grateful)|blessed\b)/i;
function trimPrayer(text){const match=prayerBoundary.exec(text);if(!match)return text.trim();const end=match.index+(match[0].match(/^[.!?]+/)?.[0].length||0);return text.slice(0,end).trim();}
export function extractThanks(text){
 const lines=String(text||'').split(/\r?\n/),out=[];
 const add=t=>{t=trimPrayer(t);if(t&&!out.includes(t))out.push(t);};
 for(let i=0;i<lines.length;i++){
   const line=lines[i].trim();if(!line)continue;
   // A gratitude list may be introduced by a heading rather than individual
   // "thankful" prefixes. Only include it when the writer explicitly confirms it.
   if(/^(?:things|blessings)\b.*\b(?:today|thankful|grateful|have)\b.*:\s*$/i.test(line)){
     const end=lines.findIndex((l,k)=>k>i&&/\bthankful for all (?:of )?(?:these|those) things\b/i.test(l));
     if(end>i){add(lines.slice(i,end+1).join('\n'));i=end;continue;}
   }
   const m=gratitude.exec(line);if(!m)continue;
   // Exclude prayers merely asking to become grateful, and quoted words directed
   // at the writer rather than the writer's expressions of gratitude.
   if(/^\s*(?:pray|praying|please|i pray)\b/i.test(line)||/^\s*(?:you are|you're)\s+blessed\b/i.test(line))continue;
   if(/^thanks\s+(?!for\b)/i.test(m[0]))continue;
   // Keep a complete dedicated gratitude line, or the exact gratitude clause in
   // a morning reflection. Preserve the writer's original punctuation.
   let excerpt=sectionStart.test(line)?line:line.slice(m.index);
   if(sectionStart.test(line)&&/\b(?:at|with|for|of|in|to|and|my|the)\s*$/i.test(line)&&lines[i+1]&&!/^\s*(?:pray|praying|please|thank|grateful|praise)\b/i.test(lines[i+1])){
     excerpt+='\n'+lines[++i].trim();
   }
   add(excerpt);
 }
 return out;
}

// Explicit transcription uncertainty markers; never guess the missing words.
const marker=()=>/\[[^\]\r\n]*\b(?:illegible|unreadable|indecipherable|unclear)\b[^\]\r\n]*\]|\((?:illegible|unreadable|indecipherable|unclear)\)|\billegible\b/gi;
export function hasIllegible(text){return marker().test(String(text||''));}
export function splitIllegible(text){
 const raw=String(text||''),out=[];let last=0;
 for(const m of raw.matchAll(marker())){if(last<m.index)out.push({text:raw.slice(last,m.index),illegible:false});out.push({text:m[0],illegible:true});last=m.index+m[0].length;}
 if(last<raw.length)out.push({text:raw.slice(last),illegible:false});return out;
}
export function appendJournalText(element,text){
 for(const piece of splitIllegible(text)){if(piece.illegible){const mark=document.createElement('mark');mark.className='illegible';mark.textContent=piece.text;element.append(mark);}else element.append(document.createTextNode(piece.text));}
 return element;
}

// A set completion is stored in the existing numeric log (10 reps or 10 seconds).
// Keep historical counts exactly as recorded unless the user changes that set.
export function readSetControl(button) {
  return button.dataset.value===''?null:Number(button.dataset.value);
}
export function createSetControl(doc,index,value,seconds,onToggle,canToggle=()=>true){
  const button=doc.createElement('button');
  button.type='button';
  button.className='set-toggle';
  button.dataset.field='rep';
  button.textContent='Set '+(index+1);
  button.setAttribute('aria-label','Set '+(index+1)+' — '+(seconds?'10 seconds':'10 reps'));
  function display(next){
    button.dataset.value=next===null?'':String(next);
    button.setAttribute('aria-pressed',String(next!==null&&next>=10));
  }
  display(value);
  button.onclick=()=>{
    if(!canToggle())return;
    display(button.getAttribute('aria-pressed')==='true'?null:10);
    onToggle();
  };
  return button;
}

// Offer 5-pound increments, without changing a historical non-standard weight.
export const defaultWeight=15;
export function weightChoices(value){
  const choices=Array.from({length:20},(_,i)=>(i+1)*5);
  if(typeof value==='number'&&!choices.includes(value))choices.push(value);
  return choices.sort((a,b)=>a-b);
}

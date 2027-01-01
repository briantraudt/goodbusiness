// Elapsed wall-clock time, not interval ticks: mobile browser timer throttling
// cannot cause missed seconds when a phone locks or a tab is backgrounded.
export const MAX_PLANK_SECONDS=3600;
export const formatPlankTime=seconds=>{
  const value=Math.max(0,Math.floor(seconds??0));
  return Math.floor(value/60)+':'+String(value%60).padStart(2,'0');
};
export function createPlankTimer(now=Date.now){
  let started=null,recorded=null;
  const elapsed=()=>started===null?recorded??0:Math.min(MAX_PLANK_SECONDS,Math.max(0,Math.floor((now()-started)/1000)));
  return {
    get running(){return started!==null;},
    get recorded(){return recorded;},
    elapsed,
    reset(value=null){started=null;recorded=value;},
    start(){if(started===null)started=now();},
    stop(){if(started!==null){recorded=elapsed();started=null;}return recorded;},
    // Cancel an in-progress attempt without erasing the already recorded hold.
    // When stopped, Clear removes the recorded duration.
    clear(){if(started!==null)started=null;else recorded=null;return recorded;},
  };
}

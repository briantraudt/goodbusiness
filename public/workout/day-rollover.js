// Track the calendar day, not the last workout the user viewed. A suspended
// Home Screen app can resume without reloading, so reconcile on foreground
// events and periodically while visible. Never acknowledge a blocked rollover.
export function watchWorkoutDay({initialDay,getDay,isBlocked,goToDay,document,window,intervalMs=5000}){
  let observedDay=initialDay,inFlight=false;
  async function sync(){
    if(document.visibilityState!=='visible'||inFlight||isBlocked())return false;
    const day=getDay();
    if(day===observedDay)return false;
    inFlight=true;
    try{
      if(!await goToDay(day))return false;
      observedDay=day;
      return true;
    }finally{inFlight=false;}
  }
  const wake=()=>{void sync();};
  document.addEventListener('visibilitychange',wake);
  window.addEventListener('pageshow',wake);
  window.addEventListener('focus',wake);
  const timer=window.setInterval(wake,intervalMs);
  return {
    sync,
    reset(day){observedDay=day;},
    dispose(){
      document.removeEventListener('visibilitychange',wake);
      window.removeEventListener('pageshow',wake);
      window.removeEventListener('focus',wake);
      window.clearInterval(timer);
    }
  };
}

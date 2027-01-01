import {createClient} from '@supabase/supabase-js';
import {normalizeWorkout,normalizeBodyWeight,validDay} from '../public/workout/plan.js';

// Use the same owner and Supabase account as the existing private journal.
const owner='b8edeee8-06f8-4a93-be63-03f4fb5a7f56';
const workoutFields='day,entries,notes,updated_at';
const weightFields='day,weight_lb,updated_at';
export function createWorkoutHandler({makeClient=createClient,env=process.env}={}) {
  return async function workout(req,res) {
    res.setHeader('Cache-Control','private, no-store');
    res.setHeader('X-Robots-Tag','noindex, nofollow');
    res.setHeader('X-Content-Type-Options','nosniff');
    const reply=(status,data)=>res.status(status).json(data);
    if(!['GET','POST'].includes(req.method))return reply(405,{error:'Method not allowed.'});
    if(!env.SUPABASE_URL||!env.SUPABASE_SERVICE_ROLE_KEY)return reply(503,{error:'Workout service is not configured.'});
    try {
      let b={};
      if(req.method==='POST'){
        try{b=typeof req.body==='string'?JSON.parse(req.body):req.body||{};}catch{return reply(400,{error:'Invalid request.'});}
        if(!b||typeof b!=='object'||Array.isArray(b))return reply(400,{error:'Invalid request.'});
      }
      const db=makeClient(env.SUPABASE_URL,env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
      if(req.method==='POST'&&['login','refresh'].includes(b.action)){
        const result=b.action==='login'
          ? await db.auth.signInWithPassword({email:typeof b.email==='string'?b.email.trim().slice(0,254):'',password:typeof b.password==='string'?b.password:''})
          : await db.auth.refreshSession({refresh_token:typeof b.refresh_token==='string'?b.refresh_token:''});
        if(result.error||result.data?.user?.id!==owner||!result.data?.session)return reply(401,{error:'Invalid credentials or expired session.'});
        return reply(200,{token:result.data.session.access_token,refresh_token:result.data.session.refresh_token});
      }
      const token=String(req.headers.authorization||'').replace(/^Bearer /,'');
      if(!token)return reply(401,{error:'Sign in required.'});
      const auth=await db.auth.getUser(token);
      if(auth.error||auth.data?.user?.id!==owner)return reply(401,{error:'Sign in required.'});
      if(req.method==='GET'){
        const year=String(req.query?.year??'2027');
        if(!/^\d{4}$/.test(year)||Number(year)<2027||Number(year)>2100)return reply(400,{error:'Invalid year.'});
        const first=year+'-01-01',next=(Number(year)+1)+'-01-01';
        const [w,m]=await Promise.all([
          db.from('gb_workout_sessions').select(workoutFields).eq('owner_id',owner).gte('day',first).lt('day',next).order('day').limit(366),
          db.from('gb_weight_checkins').select(weightFields).eq('owner_id',owner).gte('day',first).lt('day',next).order('day').limit(366)
        ]);
        if(w.error||m.error)throw Error('Read failed');
        return reply(200,{sessions:w.data,weights:m.data});
      }
      if(!['saveWorkout','saveWeight','deleteWeight'].includes(b.action)||!validDay(b.day))return reply(400,{error:'Choose a valid action and date.'});
      if(!(b.revision===null||typeof b.revision==='string'&&b.revision.length<=80&&Number.isFinite(Date.parse(b.revision))))return reply(400,{error:'Missing or invalid revision.'});
      let patch,table,fields;
      if(b.action==='saveWorkout'){
        try{patch=normalizeWorkout(b.day,b.entries,b.notes);}catch(e){return reply(400,{error:e.message});}
        table='gb_workout_sessions';fields=workoutFields;
      }else{
        table='gb_weight_checkins';fields=weightFields;
        if(b.action==='saveWeight')try{patch={weight_lb:normalizeBodyWeight(b.weight_lb)};}catch(e){return reply(400,{error:e.message});}
      }
      if(b.action==='deleteWeight'){
        if(!b.revision)return reply(400,{error:'A saved check-in is required.'});
        const q=await db.from(table).delete().eq('owner_id',owner).eq('day',b.day).eq('updated_at',b.revision).select('day').maybeSingle();
        if(q.error)throw q.error;
        return q.data?reply(200,{deleted:true,day:b.day}):reply(409,{error:'This check-in changed. Reload and try again.'});
      }
      patch.updated_at=new Date().toISOString();
      const q=b.revision===null
        ? await db.from(table).insert({owner_id:owner,day:b.day,...patch}).select(fields).single()
        : await db.from(table).update(patch).eq('owner_id',owner).eq('day',b.day).eq('updated_at',b.revision).select(fields).maybeSingle();
      if(q.error?.code==='23505'||(!q.error&&!q.data))return reply(409,{error:'This entry changed on another device. Reload to see the saved version.'});
      if(q.error)throw q.error;
      return reply(200,{entry:q.data});
    }catch{return reply(500,{error:'Workout operation failed. Please try again.'});}
  };
}
export default createWorkoutHandler();

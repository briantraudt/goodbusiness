import {createClient} from '@supabase/supabase-js';
import {scryptSync,timingSafeEqual} from 'node:crypto';
import {normalizeWorkout,normalizeBodyWeight,validDay} from '../public/workout/plan.js';

// Workout membership is separate from Good Business's other tools.
async function isMember(db,id){
  if(typeof id!=='string'||!id)return false;
  const q=await db.from('gb_workout_members').select('user_id').eq('user_id',id).maybeSingle();
  if(q.error)throw q.error;
  return q.data?.user_id===id;
}
async function matchingInvite(db,email,password){
  if(!email||email.length>254||!password||password.length>256)return false;
  const q=await db.from('gb_workout_invites').select('salt,password_hash,expires_at').eq('email',email).maybeSingle();
  if(q.error)throw q.error;
  const invite=q.data;
  if(!invite||Date.parse(invite.expires_at)<=Date.now()||! /^[a-f0-9]{32}$/.test(invite.salt)||! /^[a-f0-9]{64}$/.test(invite.password_hash))return false;
  return timingSafeEqual(scryptSync(password,invite.salt,32),Buffer.from(invite.password_hash,'hex'));
}
async function enroll(db,auth,email,password,result){
  if(!await matchingInvite(db,email,password))return result;
  // The only path to account creation is an unexpired, exact private invitation.
  // The password is never stored by the application; Supabase Auth owns it.
  if(result.error||!result.data?.user?.id){
    const created=await db.auth.admin.createUser({email,password,email_confirm:true});
    // If another request already created the account, login must still prove ownership.
    if(created.error&&!['email_exists','user_already_exists'].includes(created.error.code))return created;
    result=await auth.auth.signInWithPassword({email,password});
  }
  if(result.error||!result.data?.session||result.data?.user?.email?.toLowerCase()!==email)return result;
  const id=result.data.user.id;
  const granted=await db.from('gb_workout_members').upsert({user_id:id},{onConflict:'user_id',ignoreDuplicates:true});
  if(granted.error)throw granted.error;
  const consumed=await db.from('gb_workout_invites').delete().eq('email',email);
  if(consumed.error)throw consumed.error;
  return result;
}
const workoutFields='day,entries,notes,pushup_reps,pushup_variation,plank_seconds,situp_reps,updated_at';
const weightFields='day,weight_lb,updated_at';
const cookieName='__Secure-gb_workout_refresh';
const cookieAttributes='Path=/api/workout; HttpOnly; Secure; SameSite=Strict';
const cookieValue=(req)=>{
  const item=String(req.headers.cookie||'').split(';').map(v=>v.trim()).find(v=>v.startsWith(cookieName+'='));
  try{return item?decodeURIComponent(item.slice(cookieName.length+1)):'';}catch{return '';}
};
function remember(res,refreshToken){
  res.setHeader('Set-Cookie',cookieName+'='+encodeURIComponent(refreshToken)+'; '+cookieAttributes+'; Max-Age=2592000');
}
function forget(res){
  res.setHeader('Set-Cookie',cookieName+'=; '+cookieAttributes+'; Max-Age=0');
}
function validOrigin(req){
  if(['cross-site','same-site'].includes(req.headers['sec-fetch-site']))return false;
  const origin=req.headers.origin;
  if(!origin)return true;
  try{const u=new URL(origin);return (u.protocol==='https:'&&['www.goodbusinesshq.com','goodbusinesshq.com'].includes(u.hostname))||u.host===req.headers.host;}catch{return false;}
}
export function createWorkoutHandler({makeClient=createClient,env=process.env}={}) {
  return async function workout(req,res) {
    res.setHeader('Cache-Control','private, no-store');
    res.setHeader('X-Robots-Tag','noindex, nofollow');
    res.setHeader('X-Content-Type-Options','nosniff');
    const reply=(status,data)=>res.status(status).json(data);
    if(!['GET','POST'].includes(req.method))return reply(405,{error:'Method not allowed.'});
    if(req.method==='POST'&&!validOrigin(req))return reply(403,{error:'Cross-origin requests are not allowed.'});
    if(!env.SUPABASE_URL||!env.SUPABASE_SERVICE_ROLE_KEY)return reply(503,{error:'Workout service is not configured.'});
    try {
      let b={};
      if(req.method==='POST'){
        try{b=typeof req.body==='string'?JSON.parse(req.body):req.body||{};}catch{return reply(400,{error:'Invalid request.'});}
        if(!b||typeof b!=='object'||Array.isArray(b))return reply(400,{error:'Invalid request.'});
      }
      const db=makeClient(env.SUPABASE_URL,env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
      if(req.method==='POST'&&['login','refresh'].includes(b.action)){
        const stored=cookieValue(req);
        if(b.action==='refresh'&&!stored){forget(res);return reply(401,{error:'Sign in required.'});}
        // Auth operations use a separate client; DB queries retain the server role.
        const authClient=makeClient(env.SUPABASE_URL,env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
        const email=typeof b.email==='string'?b.email.trim().toLowerCase():'';
        const password=typeof b.password==='string'?b.password:'';
        let result=b.action==='login'
          ? await authClient.auth.signInWithPassword({email,password})
          : await authClient.auth.refreshSession({refresh_token:stored});
        if(result.error&&(result.error.status===429||result.error.status>=500))return reply(503,{error:'Sign-in service is temporarily unavailable. Please retry.'});
        if(b.action==='login'&&(result.error||!await isMember(db,result.data?.user?.id))){
          result=await enroll(db,authClient,email,password,result);
        }
        if(result.error||!result.data?.session||!await isMember(db,result.data?.user?.id)){
          if(b.action==='refresh')forget(res);
          return reply(401,{error:'Invalid credentials or expired session.'});
        }
        remember(res,result.data.session.refresh_token);
        return reply(200,{token:result.data.session.access_token});
      }
      if(req.method==='POST'&&b.action==='logout'){
        // The cookie is scoped to this workout and logout revokes only this browser's session.
        const stored=cookieValue(req);
        if(stored){
          const authClient=makeClient(env.SUPABASE_URL,env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
          const result=await authClient.auth.refreshSession({refresh_token:stored});
          if(!result.error&&result.data?.session?.access_token)
            await db.auth.admin.signOut(result.data.session.access_token,'local');
        }
        forget(res);
        return reply(200,{signedOut:true});
      }
      const token=String(req.headers.authorization||'').replace(/^Bearer /,'');
      if(!token)return reply(401,{error:'Sign in required.'});
      const auth=await db.auth.getUser(token);
      const owner=auth.data?.user?.id;
      if(auth.error||!await isMember(db,owner))return reply(401,{error:'Sign in required.'});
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
      if(!['saveWorkout','clearPlank','saveWeight','deleteWeight'].includes(b.action)||!validDay(b.day))return reply(400,{error:'Choose a valid action and date.'});
      if(!(b.revision===null||typeof b.revision==='string'&&b.revision.length<=80&&Number.isFinite(Date.parse(b.revision))))return reply(400,{error:'Missing or invalid revision.'});
      let patch,table,fields;
      if(b.action==='saveWorkout'){
        let savedEntries=null,previousPlank=null,previousSitups=null;
        if(b.revision!==null){
          const previous=await db.from('gb_workout_sessions').select('entries,plank_seconds,situp_reps,updated_at').eq('owner_id',owner).eq('day',b.day).maybeSingle();
          if(previous.error)throw previous.error;
          if(!previous.data||previous.data.updated_at!==b.revision)return reply(409,{error:'This workout changed. Reload and try again.'});
          savedEntries=previous.data.entries;previousPlank=previous.data.plank_seconds??null;previousSitups=previous.data.situp_reps??null;
        }
        try{patch=normalizeWorkout(b.day,b.entries,b.notes,b.pushup_reps??null,b.pushup_variation??'',savedEntries,Object.hasOwn(b,'plank_seconds')?b.plank_seconds:previousPlank,Object.hasOwn(b,'situp_reps')?b.situp_reps:previousSitups);}catch(e){return reply(400,{error:e.message});}
        table='gb_workout_sessions';fields=workoutFields;
      }else if(b.action==='clearPlank'){
        // Update only the stored plank, never unsaved exercise or push-up fields.
        if(!b.revision)return reply(400,{error:'A saved workout is required.'});
        patch={plank_seconds:null};table='gb_workout_sessions';fields=workoutFields;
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

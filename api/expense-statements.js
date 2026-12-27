import {createClient} from '@supabase/supabase-js';
import {createHash} from 'node:crypto';
import {validateRows,MAX_BYTES} from '../lib/expense-statement.js';
const owner='b8edeee8-06f8-4a93-be63-03f4fb5a7f56';
const fields='id,file_name,issuer,statement_month,file_type,file_size,transaction_count,net_cents,unassigned_count,created_at';
const clean=(v,n)=>typeof v==='string'?v.replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,n):'';
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const stats=transactions=>({transactions,net_cents:transactions.reduce((s,t)=>s+t.amount,0),unassigned_count:transactions.filter(t=>!t.cardholder).length});
export default async function handler(req,res){
 res.setHeader('Cache-Control','private, no-store');res.setHeader('X-Content-Type-Options','nosniff');
 if(!['GET','POST'].includes(req.method))return res.status(405).json({error:'Method not allowed.'});
 try{
 const url=process.env.SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!url||!key)return res.status(503).json({error:'Expense service is not configured.'});
 const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
 const b=typeof req.body==='string'?JSON.parse(req.body):req.body||{};
 if(req.method==='POST'&&b.action==='login'){
 const {data,error}=await db.auth.signInWithPassword({email:clean(b.email,254),password:typeof b.password==='string'?b.password:''});
 if(error||data.user?.id!==owner)return res.status(401).json({error:'Invalid credentials.'});
 return res.status(200).json({token:data.session.access_token});
 }
 const token=String(req.headers.authorization||'').replace(/^Bearer /,'');
 if(!token)return res.status(401).json({error:'Sign in required.'});
 const {data,error}=await db.auth.getUser(token);
 if(error||data.user?.id!==owner)return res.status(401).json({error:'Sign in required.'});
 const table=()=>db.from('gb_expense_statements');
 if(req.method==='GET'){
 const q=await table().select(fields).eq('owner_id',owner).order('statement_month',{ascending:false}).order('created_at',{ascending:false}).limit(500);
 if(q.error)throw q.error;return res.status(200).json(q.data);
 }
 if(b.action==='upload'){
 const name=clean(b.file_name,220),issuer=clean(b.issuer,100),month=clean(b.statement_month,7),type=name.toLowerCase().endsWith('.pdf')?'pdf':name.toLowerCase().endsWith('.csv')?'csv':'';
 if(!name||!issuer||!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)||!type||typeof b.file_base64!=='string'||b.file_base64.length>Math.ceil(MAX_BYTES/3)*4||(b.file_base64.length%4!==0||!/^[A-Za-z0-9+/]*={0,2}$/.test(b.file_base64)))return res.status(400).json({error:'Choose a PDF or CSV under 2 MB and enter issuer and statement month.'});
 const bytes=Buffer.from(b.file_base64,'base64');if(!bytes.length||bytes.length>MAX_BYTES)return res.status(400).json({error:'Invalid file size.'});
 if(type==='pdf'&&bytes.subarray(0,5).toString()!=='%PDF-')return res.status(400).json({error:'Invalid PDF file.'});
 if(type==='csv'&&bytes.includes(0))return res.status(400).json({error:'Invalid CSV file.'});
 let tx;try{tx=validateRows(b.transactions)}catch(e){return res.status(400).json({error:e.message})}
 if(tx.length&&b.reviewed!==true)return res.status(400).json({error:'Review and confirm the transactions first.'});
 const q=await table().insert({owner_id:owner,file_name:name,issuer,statement_month:month+'-01',file_type:type,file_size:bytes.length,file_sha256:createHash('sha256').update(bytes).digest('hex'),file_base64:b.file_base64,...stats(tx)}).select(fields).single();
 if(q.error?.code==='23505')return res.status(409).json({error:'This exact statement has already been uploaded.'});if(q.error)throw q.error;
 return res.status(201).json(q.data);
 }
 if(!uuid(b.id))return res.status(400).json({error:'Invalid statement.'});
 if(b.action==='detail'){const q=await table().select(fields+',transactions').eq('owner_id',owner).eq('id',b.id).maybeSingle();if(q.error)throw q.error;if(!q.data)return res.status(404).json({error:'Statement not found.'});return res.status(200).json(q.data)}
 if(b.action==='download'){const q=await table().select('file_name,file_type,file_base64').eq('owner_id',owner).eq('id',b.id).maybeSingle();if(q.error)throw q.error;if(!q.data)return res.status(404).json({error:'Statement not found.'});return res.status(200).json(q.data)}
 if(b.action==='save_transactions'){let tx;try{tx=validateRows(b.transactions)}catch(e){return res.status(400).json({error:e.message})}const q=await table().update(stats(tx)).eq('owner_id',owner).eq('id',b.id).select(fields+',transactions').maybeSingle();if(q.error)throw q.error;if(!q.data)return res.status(404).json({error:'Statement not found.'});return res.status(200).json(q.data)}
 if(b.action==='delete'){const q=await table().delete().eq('owner_id',owner).eq('id',b.id).select('id').maybeSingle();if(q.error)throw q.error;if(!q.data)return res.status(404).json({error:'Statement not found.'});return res.status(200).json({deleted:true})}
 return res.status(400).json({error:'Unknown action.'});
 }catch{return res.status(500).json({error:'Expense statement operation failed.'})}
}

import {createClient} from 'npm:@supabase/supabase-js@2.119.2';
const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, apikey, content-type','Access-Control-Allow-Methods':'POST, OPTIONS'};
const respond=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,'Content-Type':'application/json'}});
Deno.serve(async(req:Request)=>{
  if(req.method==='OPTIONS')return new Response(null,{headers:cors});
  if(req.method!=='POST')return respond({error:'Method not allowed'},405);
  try{
    const url=Deno.env.get('SUPABASE_URL')!;
    const publishable=JSON.parse(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS')||'{}').default||Deno.env.get('SUPABASE_ANON_KEY');
    const secret=JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS')||'{}').default||Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if(!publishable||!secret)return respond({error:'Server configuration unavailable'},503);
    const token=req.headers.get('Authorization')?.replace(/^Bearer\s+/i,'');
    if(!token)return respond({error:'Sign in required'},401);
    const caller=createClient(url,publishable,{global:{headers:{Authorization:`Bearer ${token}`}},auth:{persistSession:false}});
    const {data:user,error:userError}=await caller.auth.getUser(token);
    if(userError||!user.user)return respond({error:'Sign in required'},401);
    const {data:access,error:accessError}=await caller.rpc('get_my_access');
    if(accessError||!access?.[0]?.is_super_admin)return respond({error:'Platform admin access required'},403);
    const body=await req.json();const email=String(body.email||'').trim().toLowerCase();const gymId=String(body.gymId||'');const password=String(body.password||'');const displayName=String(body.displayName||'').trim();
    if(!/^\S+@\S+\.\S+$/.test(email)||!/^[0-9a-f-]{36}$/i.test(gymId)||password.length<12||password.length>128||displayName.length<2||displayName.length>100)return respond({error:'Valid name, email, gym and 12-character password required'},400);
    const admin=createClient(url,secret,{auth:{persistSession:false}});
    const {data:gym,error:gymError}=await admin.from('gyms').select('id,name').eq('id',gymId).single();
    if(gymError||!gym)return respond({error:'Gym not found'},404);
    const {data:created,error:createError}=await admin.auth.admin.createUser({email,password,email_confirm:true,user_metadata:{display_name:displayName}});
    if(createError)return respond({error:createError.message},400);
    const ownerId=created.user?.id;
    if(!ownerId)return respond({error:'Account was not created'},500);
    const {error:membershipError}=await admin.from('gym_memberships').insert({gym_id:gymId,user_id:ownerId,role:'owner',status:'active'});
    if(membershipError){await admin.auth.admin.deleteUser(ownerId);return respond({error:'Owner account could not be assigned to the gym.'},500)}
    return respond({status:'created',gym:gym.name,email,user_id:ownerId});
  }catch{return respond({error:'Could not create owner account'},500)}
});

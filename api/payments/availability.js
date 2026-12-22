const {db,json}=require('./_shared');
module.exports=async(req,res)=>{
  if(req.method!=='GET')return json(res,405,{error:'Method not allowed'});
  const token=/^Bearer (.+)$/i.exec(req.headers.authorization||'')?.[1];
  if(!token)return json(res,401,{error:'Sign in first.'});
  try{
    const client=db();const {data:auth,error:authError}=await client.auth.getUser(token);
    if(authError||!auth.user)return json(res,401,{error:'Sign in again.'});
    const gymId=String(req.query?.gymId||'');
    if(!/^[0-9a-f-]{36}$/i.test(gymId))return json(res,400,{error:'Invalid gym.'});
    const {data:member}=await client.from('gym_memberships').select('id').eq('gym_id',gymId).eq('user_id',auth.user.id).eq('status','active').maybeSingle();
    if(!member)return json(res,403,{error:'Gym access required.'});
    const {data:route}=await client.from('gym_route_accounts').select('enabled').eq('gym_id',gymId).maybeSingle();
    return json(res,200,{ready:Boolean(route?.enabled&&process.env.RAZORPAY_KEY_ID&&process.env.RAZORPAY_KEY_SECRET&&process.env.RAZORPAY_WEBHOOK_SECRET)});
  }catch{return json(res,503,{error:'Payment status unavailable.'});}
};

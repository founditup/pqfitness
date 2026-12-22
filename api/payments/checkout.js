const {db,merchantRequest,razorpayRequest,verifiedPaidLink,required,serverKey,json,crypto}=require('./_shared');
const {referenceFor,routeReady}=require('./route-account')._internals;
module.exports=async(req,res)=>{
 if(req.method!=='POST')return json(res,405,{error:'Method not allowed'});
 try{
  required('RAZORPAY_KEY_ID');required('RAZORPAY_KEY_SECRET');required('RAZORPAY_WEBHOOK_SECRET');serverKey();
  const token=/^Bearer (.+)$/i.exec(req.headers.authorization||'')?.[1];if(!token)return json(res,401,{error:'Sign in to pay.'});
  const client=db();const {data:auth,error:authError}=await client.auth.getUser(token);if(authError||!auth.user)return json(res,401,{error:'Sign in again to pay.'});
  const {planVersionId}=req.body||{};if(!/^[0-9a-f-]{36}$/i.test(String(planVersionId||'')))return json(res,400,{error:'Choose a valid plan.'});
  const {data:version,error:ve}=await client.from('membership_plan_versions').select('id,gym_id,plan_id,price_minor,currency,sale_start,sale_end').eq('id',planVersionId).single();
  const amount=Number(version?.price_minor);const today=new Date().toISOString().slice(0,10);
  if(ve||!version||!Number.isSafeInteger(amount)||amount<100||version.currency!=='INR'||(version.sale_start&&today<version.sale_start)||(version.sale_end&&today>version.sale_end))return json(res,400,{error:'This plan cannot be paid online.'});
  const {data:plan}=await client.from('membership_plans').select('id,name,status,current_version_id').eq('id',version.plan_id).single();
  const {data:membership}=await client.from('gym_memberships').select('id').eq('gym_id',version.gym_id).eq('user_id',auth.user.id).eq('role','member').eq('status','active').maybeSingle();
  if(!plan||plan.status!=='published'||plan.current_version_id!==version.id||!membership)return json(res,403,{error:'This plan is not available to your gym membership.'});
  const {data:route,error:routeError}=await client.from('gym_route_accounts').select('linked_account_id,product_config_id,enabled,transfer_basis_points').eq('gym_id',version.gym_id).maybeSingle();
  if(routeError)throw routeError;
  if(!route?.enabled)return json(res,409,{error:'Your gym has not connected online payments yet. Please contact the gym desk.'});
  const linked=await razorpayRequest('v2',`/accounts/${encodeURIComponent(route.linked_account_id)}`);
  const product=route.product_config_id?await razorpayRequest('v2',`/accounts/${encodeURIComponent(route.linked_account_id)}/products/${encodeURIComponent(route.product_config_id)}`):null;
  if(linked.id!==route.linked_account_id||linked.reference_id!==referenceFor(version.gym_id)||!routeReady(linked,product)){
   await client.from('gym_route_accounts').update({enabled:false,last_verified_at:new Date().toISOString()}).eq('gym_id',version.gym_id);
   return json(res,409,{error:'This gym’s payment account needs Razorpay verification before checkout.'});
  }
  const transferAmount=Math.floor(amount*route.transfer_basis_points/10000);
  if(transferAmount<100)throw new Error('Invalid Route transfer amount');
  const {data:openIntent,error:openError}=await client.from('payment_checkout_intents').select('*').eq('gym_id',version.gym_id).eq('member_id',auth.user.id).eq('plan_version_id',version.id).in('status',['prepared','created']).maybeSingle();
  if(openError)throw openError;
  if(openIntent?.status==='prepared')return json(res,409,{error:'Checkout is being prepared. Please retry in a moment.'});
  if(openIntent?.status==='created'){
   const provider=await merchantRequest(`/payment_links/${encodeURIComponent(openIntent.provider_link_id)}`);
   if(provider.status==='paid'){
    if(!verifiedPaidLink(provider,openIntent))throw new Error('Payment did not match intent');
    const payment=provider.payments.find(item=>item.status==='captured'&&item.amount===Number(openIntent.amount_minor));
    if(!/^pay_[A-Za-z0-9]+$/.test(payment.payment_id||''))throw new Error('Missing payment ID');
    const {error:paymentIdError}=await client.from('payment_checkout_intents').update({provider_payment_id:payment.payment_id}).eq('id',openIntent.id);if(paymentIdError)throw paymentIdError;
    const {error:finalizeError}=await client.rpc('finalize_razorpay_membership',{p_link_id:openIntent.provider_link_id});if(finalizeError)throw finalizeError;
    return json(res,409,{error:'This plan was already paid. Refresh your membership.'});
   }
   if(provider.status==='created'&&openIntent.provider_checkout_url&&new Date(openIntent.expires_at)>new Date())return json(res,200,{checkoutUrl:openIntent.provider_checkout_url,reference:openIntent.reference_id,resumed:true});
   if(provider.status==='created')await merchantRequest(`/payment_links/${encodeURIComponent(openIntent.provider_link_id)}/cancel`,{method:'POST'});
   const {error:closeError}=await client.from('payment_checkout_intents').update({status:provider.status==='cancelled'?'cancelled':'expired'}).eq('id',openIntent.id).eq('status','created');if(closeError)throw closeError;
  }
  const reference=crypto.randomUUID();
  const {data:intent,error:prepareError}=await client.from('payment_checkout_intents').insert({reference_id:reference,gym_id:version.gym_id,member_id:auth.user.id,plan_version_id:version.id,amount_minor:amount,currency:'INR',route_account_id:route.linked_account_id,route_amount_minor:transferAmount,status:'prepared'}).select('id').single();
  if(prepareError?.code==='23505')return json(res,409,{error:'Checkout is already being prepared. Please retry in a moment.'});
  if(prepareError||!intent)throw new Error('Payment record could not be prepared');
  let link;
  try{
   const expiresAt=Math.floor(Date.now()/1000)+3600;
   link=await merchantRequest('/payment_links',{method:'POST',body:JSON.stringify({amount,currency:'INR',accept_partial:false,expire_by:expiresAt,description:`PQ FIT · ${plan.name}`.slice(0,255),reference_id:reference,notify:{sms:false,email:false},reminder_enable:false,notes:{gym_id:version.gym_id,member_id:auth.user.id,plan_version_id:version.id},options:{order:{transfers:[{account:route.linked_account_id,amount:transferAmount,currency:'INR',notes:{gym_id:version.gym_id}}]}}})});
   if(!link.id||!/^https:\/\//.test(link.short_url||''))throw new Error('Payment link was not returned');
   const {data:saved,error:saveError}=await client.from('payment_checkout_intents').update({provider_link_id:link.id,provider_checkout_url:link.short_url,expires_at:new Date(expiresAt*1000).toISOString(),status:'created'}).eq('id',intent.id).eq('status','prepared').select('id').single();
   if(saveError||!saved)throw new Error('Payment record could not be saved');
  }catch(error){
   if(link?.id)await merchantRequest(`/payment_links/${encodeURIComponent(link.id)}/cancel`,{method:'POST'}).catch(()=>{});
   await client.from('payment_checkout_intents').update({status:'failed'}).eq('id',intent.id).eq('status','prepared');
   throw error;
  }
  return json(res,200,{checkoutUrl:link.short_url,reference});
 }catch(error){return json(res,503,{error:'Online checkout is unavailable. Please try again later.'});}
};

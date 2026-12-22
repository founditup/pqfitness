const {db,merchantRequest,verifiedPaidLink,json,required}=require('./_shared');
module.exports=async(req,res)=>{
 if(req.method!=='GET')return json(res,405,{error:'Method not allowed'});
 try{
  required('RAZORPAY_KEY_ID');required('RAZORPAY_KEY_SECRET');
  const token=/^Bearer (.+)$/i.exec(req.headers.authorization||'')?.[1];if(!token)return json(res,401,{error:'Sign in first.'});
  const client=db();const {data:auth,error:authError}=await client.auth.getUser(token);if(authError||!auth.user)return json(res,401,{error:'Sign in again.'});
  const reference=String(req.query?.reference||'');if(!/^[0-9a-f-]{36}$/i.test(reference))return json(res,400,{error:'Invalid checkout reference.'});
  const {data:intent,error:lookupError}=await client.from('payment_checkout_intents').select('*').eq('reference_id',reference).eq('member_id',auth.user.id).maybeSingle();
  if(lookupError)throw lookupError;if(!intent)return json(res,404,{error:'Checkout not found.'});
  if(intent.status!=='created')return json(res,200,{status:intent.status});
  const provider=await merchantRequest(`/payment_links/${encodeURIComponent(intent.provider_link_id)}`);
  if(provider.status==='paid'){
   if(!verifiedPaidLink(provider,intent))throw new Error('Payment did not match intent');
   const payment=provider.payments.find(item=>item.status==='captured'&&item.amount===Number(intent.amount_minor));
   if(!/^pay_[A-Za-z0-9]+$/.test(payment.payment_id||''))throw new Error('Missing payment ID');
   const {error:paymentIdError}=await client.from('payment_checkout_intents').update({provider_payment_id:payment.payment_id}).eq('id',intent.id);if(paymentIdError)throw paymentIdError;
   const {error}=await client.rpc('finalize_razorpay_membership',{p_link_id:intent.provider_link_id});if(error)throw error;
   return json(res,200,{status:'paid'});
  }
  if(provider.status==='expired'||provider.status==='cancelled'){
   const {error}=await client.from('payment_checkout_intents').update({status:provider.status}).eq('id',intent.id).eq('status','created');if(error)throw error;
   return json(res,200,{status:provider.status});
  }
  return json(res,200,{status:'created'});
 }catch{return json(res,503,{error:'Payment status is temporarily unavailable.'});}
};

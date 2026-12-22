const {db,equal,merchantRequest,verifiedPaidLink,required,json,crypto}=require('./_shared');
const readRaw=async(req)=>{const chunks=[];let size=0;for await(const chunk of req){size+=chunk.length;if(size>1024*1024)throw new Error('Webhook too large');chunks.push(Buffer.from(chunk))}return Buffer.concat(chunks)};
const handler=async(req,res)=>{
 if(req.method!=='POST')return json(res,405,{error:'Method not allowed'});
 try{
  const secret=required('RAZORPAY_WEBHOOK_SECRET');const raw=await readRaw(req);
  const expected=crypto.createHmac('sha256',secret).update(raw).digest('hex');if(!equal(expected,req.headers['x-razorpay-signature']))return json(res,401,{error:'Invalid signature'});
  const event=JSON.parse(raw.toString('utf8'));const eventId=String(req.headers['x-razorpay-event-id']||'');if(!eventId)return json(res,400,{error:'Missing event ID'});
  const client=db();const {error:inboxError}=await client.from('payment_webhook_events').insert({event_id:eventId,event_type:event.event,received_at:new Date().toISOString()});
  if(inboxError){if(inboxError.code==='23505'){const prior=await client.from('payment_webhook_events').select('processed_at').eq('event_id',eventId).single();if(prior.data?.processed_at)return json(res,200,{ok:true,duplicate:true});}else throw inboxError;}
  if(event.event==='payment_link.paid'){
   const linkId=event.payload?.payment_link?.entity?.id;if(!linkId)throw new Error('Missing link');
   const {data:intent,error:lookupError}=await client.from('payment_checkout_intents').select('*').eq('provider_link_id',linkId).maybeSingle();if(lookupError)throw lookupError;
   if(intent){
    const provider=await merchantRequest(`/payment_links/${encodeURIComponent(linkId)}`);
    if(!verifiedPaidLink(provider,intent))throw new Error('Payment did not match intent');
    const payment=provider.payments.find(item=>item.status==='captured'&&item.amount===Number(intent.amount_minor));
    if(!/^pay_[A-Za-z0-9]+$/.test(payment.payment_id||''))throw new Error('Missing payment ID');
    const {error:paymentIdError}=await client.from('payment_checkout_intents').update({provider_payment_id:payment.payment_id}).eq('id',intent.id);if(paymentIdError)throw paymentIdError;
    const {error:finalizeError}=await client.rpc('finalize_razorpay_membership',{p_link_id:linkId});if(finalizeError)throw finalizeError;
   }
  }
  if(event.event==='refund.processed'){
   const refundId=event.payload?.refund?.entity?.id;
   if(!/^rfnd_[A-Za-z0-9]+$/.test(refundId||''))throw new Error('Missing refund ID');
   const refund=await merchantRequest(`/refunds/${encodeURIComponent(refundId)}`);
   if(refund.status!=='processed'||!/^pay_[A-Za-z0-9]+$/.test(refund.payment_id||''))throw new Error('Refund not processed');
   const {data:intent,error:lookupError}=await client.from('payment_checkout_intents').select('*').eq('provider_payment_id',refund.payment_id).maybeSingle();if(lookupError)throw lookupError;
   if(intent){
    const payment=await merchantRequest(`/payments/${encodeURIComponent(refund.payment_id)}`);
    const refunded=Number(payment.amount_refunded);
    if(payment.id!==refund.payment_id||payment.amount!==Number(intent.amount_minor)||payment.currency!==intent.currency||!Number.isSafeInteger(refunded)||refunded<refund.amount||refunded>Number(intent.amount_minor))throw new Error('Refund did not match payment');
    const {error:refundError}=await client.rpc('apply_razorpay_refund',{p_link_id:intent.provider_link_id,p_refunded_minor:refunded});if(refundError)throw refundError;
   }
  }
  await client.from('payment_webhook_events').update({processed_at:new Date().toISOString()}).eq('event_id',eventId);
  return json(res,200,{ok:true});
 }catch(error){return json(res,500,{error:'Webhook processing failed'});}
};
handler.config={api:{bodyParser:false}};
module.exports=handler;

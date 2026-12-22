const {db,razorpayRequest,required,json}=require('./_shared');

const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ACCOUNT=/^acc_[A-Za-z0-9]+$/;
const productId=/^acc_prd_[A-Za-z0-9]+$/;
const businessTypes=new Set(['individual','proprietorship','partnership','llp','private_limited','public_limited','trust','society','not_yet_registered']);
const clean=(value)=>typeof value==='string'?value.trim():'';
const referenceFor=(gymId)=>`pqfit_${gymId.replace(/-/g,'').slice(0,14)}`;
const summary=(row)=>({connected:!!row,accountId:row?.linked_account_id||null,providerStatus:row?.provider_status||null,activationStatus:row?.activation_status||null,ready:!!row?.enabled,lastVerifiedAt:row?.last_verified_at||null});
const activeSettlement=(product)=>{
 const accounts=product?.active_configuration?.settlement_accounts;
 return Array.isArray(accounts)&&accounts.some(item=>item.active===true&&item.verification_status==='verified');
};
const routeReady=(account,product)=>account?.type==='route'&&product?.product_name==='route'&&product?.activation_status==='activated'&&activeSettlement(product)&&Number.isFinite(Number(account.created_at))&&Date.now()-Number(account.created_at)*1000>=24*60*60*1000;

module.exports=async(req,res)=>{
 if(!['GET','POST'].includes(req.method))return json(res,405,{error:'Method not allowed'});
 try{
  const gymId=req.method==='GET'?req.query.gymId:req.body?.gymId;
  if(!UUID.test(String(gymId||'')))return json(res,400,{error:'Choose a valid gym.'});
  const token=/^Bearer (.+)$/i.exec(req.headers.authorization||'')?.[1];
  if(!token)return json(res,401,{error:'Sign in first.'});
  const client=db();const {data:auth,error:authError}=await client.auth.getUser(token);
  if(authError||!auth.user)return json(res,401,{error:'Sign in again.'});
  const {data:owner,error:ownerError}=await client.from('gym_memberships').select('id').eq('gym_id',gymId).eq('user_id',auth.user.id).eq('role','owner').eq('status','active').maybeSingle();
  if(ownerError)throw ownerError;
  if(!owner)return json(res,403,{error:'Only this gym’s owner can manage payments.'});
  const {data:existing,error:lookupError}=await client.from('gym_route_accounts').select('*').eq('gym_id',gymId).maybeSingle();
  if(lookupError)throw lookupError;
  const configured=!!(process.env.RAZORPAY_KEY_ID&&process.env.RAZORPAY_KEY_SECRET&&process.env.RAZORPAY_WEBHOOK_SECRET);
  if(req.method==='GET')return json(res,200,{...summary(existing),platformConfigured:configured});
  if(!configured)return json(res,503,{error:'PQ FIT payment setup is awaiting Razorpay live API access.'});
  const action=req.body?.action;
  if(action==='create'){
   if(existing)return json(res,409,{error:'This gym already has a Route account. Refresh its status instead.'});
   const body=req.body||{};
   const legalBusinessName=clean(body.legalBusinessName),contactName=clean(body.contactName),email=clean(body.email),phone=clean(body.phone),pan=clean(body.pan).toUpperCase(),beneficiaryName=clean(body.beneficiaryName),accountNumber=clean(body.accountNumber),ifsc=clean(body.ifsc).toUpperCase();
   if(body.tncAccepted!==true)return json(res,400,{error:'Review and accept the applicable Razorpay terms before continuing.'});
   if(legalBusinessName.length<4||legalBusinessName.length>200||contactName.length<2||contactName.length>100||!businessTypes.has(body.businessType)||email.length>254||!/^\S+@\S+\.\S+$/.test(email)||!/^\+?[0-9]{8,15}$/.test(phone)||!/^([A-Z]{5}[0-9]{4}[A-Z])$/.test(pan)||beneficiaryName.length<2||beneficiaryName.length>100||!/^\d{6,30}$/.test(accountNumber)||!/^([A-Z]{4}0[A-Z0-9]{6})$/.test(ifsc))return json(res,400,{error:'Check the business and settlement details.'});
   const reference=referenceFor(gymId);
   const provider=await razorpayRequest('v2','/accounts',{method:'POST',headers:{'Idempotency-Key':gymId},body:JSON.stringify({type:'route',tnc_accepted:true,reference_id:reference,legal_business_name:legalBusinessName,business_type:body.businessType,email,phone,contact_name:contactName,customer_facing_business_name:legalBusinessName,legal_info:{pan},settlement_accounts:[{method:'bank_account',bank_account:{account_number:accountNumber,beneficiary_name:beneficiaryName,code_type:'ifsc',code:ifsc,currency:'INR',is_default:true}}]})});
   if(!ACCOUNT.test(provider?.id||'')||provider.type!=='route'||provider.reference_id!==reference)throw new Error('Linked account response did not match this gym');
   const product=provider.product_config;
   const row={gym_id:gymId,linked_account_id:provider.id,product_config_id:productId.test(product?.id||'')?product.id:null,provider_status:provider.status||'created',activation_status:product?.activation_status||null,enabled:false,transfer_basis_points:10000,created_by:auth.user.id,last_verified_at:new Date().toISOString(),updated_at:new Date().toISOString()};
   const {error:saveError}=await client.from('gym_route_accounts').upsert(row,{onConflict:'gym_id',ignoreDuplicates:true});if(saveError)throw saveError;
   return json(res,201,{...summary(row),platformConfigured:true,message:'Linked account created. Razorpay verification is required before collections begin.'});
  }
  if(action==='refresh'){
   if(!existing)return json(res,404,{error:'Create a Route account first.'});
   const account=await razorpayRequest('v2',`/accounts/${encodeURIComponent(existing.linked_account_id)}`);
   if(account.id!==existing.linked_account_id||account.type!=='route'||account.reference_id!==referenceFor(gymId))throw new Error('Linked account did not match this gym');
   const id=existing.product_config_id||account.product_config?.id;
   const product=productId.test(id||'')?await razorpayRequest('v2',`/accounts/${encodeURIComponent(account.id)}/products/${encodeURIComponent(id)}`):account.product_config;
   const enabled=routeReady(account,product);
   const updates={product_config_id:productId.test(id||'')?id:null,provider_status:account.status||'created',activation_status:product?.activation_status||null,enabled,last_verified_at:new Date().toISOString(),updated_at:new Date().toISOString()};
   const {data:saved,error:saveError}=await client.from('gym_route_accounts').update(updates).eq('gym_id',gymId).select('*').single();if(saveError)throw saveError;
   return json(res,200,{...summary(saved),platformConfigured:true});
  }
  return json(res,400,{error:'Unknown action.'});
 }catch(error){return json(res,503,{error:'Route account setup is unavailable. Please try again later.'});}
};
module.exports._internals={referenceFor,routeReady,activeSettlement};

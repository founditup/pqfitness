const assert=require('node:assert/strict');
const test=require('node:test');
const {verifiedPaidLink,equal,crypto}=require('../api/payments/_shared');
const {routeReady}=require('../api/payments/route-account')._internals;

const intent={amount_minor:240000,currency:'INR',reference_id:'741a2e71-4381-4269-9346-f5172ed61f43'};
const link={status:'paid',amount_paid:240000,currency:'INR',reference_id:intent.reference_id,payments:[{status:'captured',amount:240000,payment_id:'pay_test'}]};

test('only a matching captured Razorpay link can grant membership',()=>{
 assert.equal(verifiedPaidLink(link,intent),true);
 for(const altered of [
  {...link,status:'created'},
  {...link,amount_paid:230000},
  {...link,currency:'USD'},
  {...link,reference_id:'another-reference'},
  {...link,payments:[{status:'failed',amount:240000}]},
  {...link,payments:[{status:'captured',amount:230000}]},
 ])assert.equal(verifiedPaidLink(altered,intent),false);
});

test('webhook signature comparison accepts only an exact HMAC',()=>{
 const raw=Buffer.from('{"event":"payment_link.paid"}');
 const digest=crypto.createHmac('sha256','test-only-secret').update(raw).digest('hex');
 assert.equal(equal(digest,digest),true);
 assert.equal(equal(digest,(digest[0]==='0'?'1':'0')+digest.slice(1)),false);
 assert.equal(equal(digest,''),false);
});

test('gym checkout waits for verified Route product and cooling period',()=>{
 const account={type:'route',created_at:Math.floor(Date.now()/1000)-90000};
 const product={product_name:'route',activation_status:'activated',active_configuration:{settlement_accounts:[{active:true,verification_status:'verified'}]}};
 assert.equal(routeReady(account,product),true);
 assert.equal(routeReady({...account,created_at:Math.floor(Date.now()/1000)-3600},product),false);
 assert.equal(routeReady(account,{...product,activation_status:'needs_clarification'}),false);
 assert.equal(routeReady(account,{...product,active_configuration:{settlement_accounts:[{active:true,verification_status:'pending'}]}}),false);
 assert.equal(routeReady({...account,type:'other'},product),false);
});

const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const source = fs.readFileSync(require.resolve('../src/data/authErrors.ts'), 'utf8');
const sandbox = {exports: {}};
vm.runInNewContext(ts.transpileModule(source, {compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText, sandbox);
const {getAuthErrorFeedback: error, authCooldownSeconds: remaining} = sandbox.exports;
for (const operation of ['signIn','signUp','resetPassword','updatePassword']) {
  const quota = error({code:'over_email_send_rate_limit',status:429,message:'email rate limit exceeded'},operation);
  assert.equal(quota.kind,'email_rate_limit');
  assert.equal(quota.cooldownSeconds,60);
  assert.match(quota.message,/may not resolve/);
  assert.doesNotMatch(quota.message,/account created|email sent|on its way/i);
}
assert.equal(error(new Error('email rate limit exceeded'),'signUp').kind,'email_rate_limit');
assert.equal(error({code:'over_request_rate_limit',status:429}).kind,'rate_limit');
assert.equal(error({status:429}).cooldownSeconds,60);
assert.equal(error({code:'invalid_credentials',message:'email rate limit exceeded'}).kind,'invalid_credentials','structured code must win over ambiguous text');
assert.equal(error({code:'email_not_confirmed'}).kind,'email_unconfirmed');
assert.doesNotMatch(error({code:'email_not_confirmed'}).message,/resend/i);
for (const code of ['user_already_exists','email_exists']) assert.equal(error({code}).kind,'account_exists');
assert.equal(error({code:'email_address_not_authorized'}).kind,'email_delivery');
assert.equal(error({code:'email_address_invalid'}).kind,'invalid_email');
assert.equal(error({code:'weak_password'}).kind,'weak_password');
assert.equal(error({code:'otp_expired'}).kind,'expired_link');
assert.equal(error({name:'AuthRetryableFetchError',message:'fetch failed'}).kind,'network');
assert.equal(error(new Error('Failed to fetch')).kind,'network');
for (const value of [undefined,null,42,{}, {message:'Internal database failure containing secret-token'}]) {
  const result=error(value,'signUp'); assert.equal(result.kind,'unknown');assert.doesNotMatch(result.message,/secret-token/);
}
assert.match(error({},'resetPassword').message,/password reset/);
assert.match(error({},'updatePassword').message,/update your password/);
assert.equal(remaining(60000,0),60);assert.equal(remaining(60000,59501),1);assert.equal(remaining(60000,60000),0);assert.equal(remaining(60000,90000),0);assert.equal(remaining(NaN,0),0);assert.equal(remaining(60000,NaN),0);
console.log('PASS: structured auth errors, quota truthfulness, no resend promise, safe fallbacks, and elapsed-time cooldown.');

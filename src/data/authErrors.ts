/** UI guidance only: these cooldowns never change Supabase quotas or verification. */
export type AuthOperation = 'signIn' | 'signUp' | 'resend' | 'resetPassword' | 'updatePassword';
export type AuthErrorKind = 'email_rate_limit' | 'rate_limit' | 'email_unconfirmed' | 'invalid_credentials' | 'account_exists' | 'email_delivery' | 'invalid_email' | 'weak_password' | 'expired_link' | 'network' | 'unknown';
export type AuthErrorFeedback = {message: string; cooldownSeconds: number; kind: AuthErrorKind};

export function getAuthErrorFeedback(error: unknown, operation: AuthOperation = 'signIn'): AuthErrorFeedback {
  const value = error && typeof error === 'object' ? error as Record<string, unknown> : {};
  const code = typeof value.code === 'string' ? value.code : '';
  const raw = typeof value.message === 'string' ? value.message : typeof error === 'string' ? error : '';
  const status = Number(value.status);
  const feedback = (kind: AuthErrorKind, message: string, cooldownSeconds = 0): AuthErrorFeedback => ({kind, message, cooldownSeconds});
  // Prefer machine-readable codes. Message matching is only for older SDK/server errors.
  const matches = (codes: string[], pattern?: RegExp) => codes.includes(code) || (!code && !!pattern?.test(raw));
  if (matches(['over_email_send_rate_limit'], /email rate limit exceeded/i)) {
    return feedback('email_rate_limit', 'PQFit’s email service has reached its sending limit. Please try later or contact your gym for help. If your account is already confirmed, you can still sign in. Waiting for the retry timer may not resolve the email limit.', 60);
  }
  if (matches(['over_request_rate_limit'], /too many requests|request rate limit/i) || status === 429) {
    return feedback('rate_limit', 'Too many attempts. Please wait before trying again.', 60);
  }
  if (matches(['email_not_confirmed'], /email not confirmed/i)) {
    return feedback('email_unconfirmed', 'Confirm your email using the original email from PQFit, then sign in. Check your spam folder. If you cannot find it, contact your gym for help.');
  }
  if (matches(['invalid_credentials'], /invalid login credentials/i)) {
    return feedback('invalid_credentials', 'Email or password is incorrect. Check your details or use Forgot password.');
  }
  if (matches(['user_already_exists', 'email_exists'], /user already registered|email.*already.*registered/i)) {
    return feedback('account_exists', 'An account already exists for this email. Sign in or use Forgot password.');
  }
  if (matches(['email_address_not_authorized', 'email_provider_disabled'], /email address.*not authorized/i)) {
    return feedback('email_delivery', 'PQFit cannot send account emails to this address right now. Contact your gym for help.');
  }
  if (matches(['email_address_invalid'], /invalid email|email address.*invalid/i)) {
    return feedback('invalid_email', 'Check your email address and try again.');
  }
  if (matches(['weak_password'], /password.*(weak|at least|characters)/i)) {
    return feedback('weak_password', 'Choose a stronger password with at least 8 characters. Avoid common or previously exposed passwords.');
  }
  if (matches(['same_password'], /new password.*different/i)) {
    return feedback('weak_password', 'Choose a new password that is different from your current password.');
  }
  if (matches(['otp_expired', 'flow_state_expired', 'flow_state_not_found'], /link.*expired|token.*expired/i)) {
    return feedback('expired_link', 'This link has expired or has already been used. Try signing in. For password recovery, request a new link with Forgot password.');
  }
  if (value.name === 'AuthRetryableFetchError' || /failed to fetch|network request failed|networkerror|network error|load failed/i.test(raw)) {
    return feedback('network', 'Connection failed. Check your internet and try again.');
  }
  // Do not print raw server messages, which can include database/provider internals.
  const action = operation === 'signUp' ? 'create your account' : operation === 'resetPassword' ? 'request a password reset' : operation === 'updatePassword' ? 'update your password' : operation === 'resend' ? 'request an email' : 'sign in';
  return feedback('unknown', `We couldn’t ${action}. Please try again. If this continues, contact your gym for help.`);
}

/** Use an absolute timestamp so backgrounding does not extend the UI retry guard. */
export function authCooldownSeconds(until: number, now = Date.now()): number {
  if (!Number.isFinite(until) || !Number.isFinite(now)) return 0;
  return Math.max(0, Math.ceil((until - now) / 1000));
}

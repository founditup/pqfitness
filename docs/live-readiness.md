# Live readiness review — 26 November 2026

Project: `wpewaoqysreitbwivgqz`. Review performed through the connected Supabase plugin, public Auth settings, and signed-in owner, trainer and member accounts. One isolated QA gym and three confirmed accounts now exist for live workflow testing; no payment records were inserted.

## Verified

- Project is `ACTIVE_HEALTHY`, Postgres 17.12.
- Supabase's security advisor reports no schema or RLS errors. It reports one Auth warning: leaked-password protection is disabled in the project settings.
- All application tables in `public` have RLS enabled and policies. Policies limit application records by signed-in identity, gym membership, trainer assignment or platform-admin role; role choice in the UI does not grant access.
- `member_progress_with_rank` has `security_invoker=true`.
- No application `SECURITY DEFINER` function is exposed in `public`; the platform `rls_auto_enable` function is not executable by `anon` or `authenticated`.
- Email signup is enabled. Email confirmation is required. Anonymous and social sign-ins are disabled.
- The dedicated `PQ FIT QA f7570666` gym has one owner, one trainer and one member. All three signed in through the app and completed the role workflow recorded in [the live QA report](live-qa-2026-11-26.md).
- Performance advisor reports unused indexes on this new schema and several multiple-permissive-policy warnings. No indexes were removed; evaluate them after representative traffic. [Advisor explanation](https://supabase.com/docs/guides/database/database-linter?lint=0005_unused_index).

## Real test-account provisioning

The installed Supabase plugin exposes database, project and Edge Function tools, but no direct Auth admin `createUser` or Auth configuration operation. Three confirmed QA accounts were created through a short-lived, token-gated server Edge Function using the Admin API. It was immediately redeployed as an inert HTTP 410 function with JWT verification enabled. No admin secret was placed in the Expo bundle or repository. The `.test` accounts cannot receive recovery mail and must be rotated or removed before release.

Supported options:

1. Sign up through the live app with a reachable email address and complete email confirmation. The owner can then create a gym and issue member/trainer invites.
2. A project administrator can add test users through Supabase Dashboard Authentication, or run `supabase.auth.admin.createUser` from a trusted server environment with an admin secret. This API supports `email_confirm: true` for controlled test accounts. Keep test users and their seed records within a dedicated test gym, preferably a separate non-production project.
3. Once users exist, create their gym/memberships through the existing verified onboarding and invitation workflows. Seed plans/slots through owner actions; keep any artificial payment/activity records out of production business reporting.

[Supabase createUser reference](https://supabase.com/docs/reference/javascript/auth-admin-createuser) requires server-only use. The QA accounts and activity records remain in the dedicated test gym for review.

## Release gates still open

- Verify the Auth Site URL and allowed redirects in Dashboard → Authentication → URL Configuration. The current plugin cannot read or modify these settings. Allow `https://pqfit-khaki.vercel.app/auth/callback` and `pqfit://auth/callback`; validate signup confirmation and recovery on both web and a native build. The production web route serves the app shell, but the Supabase allow-list remains unverified.
- Verify production email delivery/SMTP, provider limits and deliverability. Email confirmation was disabled with owner approval on 14 December 2026. New signup and immediate password login passed against live Auth; password-reset email delivery still needs production SMTP.
- Signed-in owner → trainer → member checks passed for gym onboarding, invites, assignment, workout prescription, booking, attendance, meal logging and PQ visibility. Further release tests should cover cross-gym denial, full-capacity booking races, invite expiry/revocation and native email flows.
- The owner summary now uses scoped server aggregates. Staff directories still cap memberships and bookings at 500 rows, notes and check-ins at 100, payments and upcoming slots at 50; add paging before larger gyms rely on these lists.
- Slot creation/display currently uses the device timezone in places. Verify gym-local scheduling across timezones before release.
- Revenue displays read `membership_payments`; no payment provider ingestion/verification workflow is configured in this app. Do not present a payment as processed by the application.
- Provision the first platform administrator using the documented trusted bootstrap after their email is confirmed. Never grant platform admin from user-editable profile metadata.

The local demo remains separate from Supabase. The connected live workflow has been exercised, but the release gates above require a project administrator and deployment-specific configuration before a public launch.

## Signup update — 14 December 2026

Removed the resend confirmation UI. Successful signup returns to Sign in, retains the email, clears the password, and signs out any automatically issued session. Added duplicate-submit guards and explicit error handling. Live signup → local sign-out → password sign-in passed with a dedicated QA account. Email addresses are now unverified at signup by the owner’s explicit choice; gym roles continue to require membership authorization. Existing APK files predate this UI update and require a new build.

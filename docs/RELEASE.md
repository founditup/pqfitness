# Release guidance

This file distinguishes checked source and live database behavior from checks requiring a native build, provider configuration or a physical device.

## Web and source checks

- Install from the lockfile in a clean checkout.
- Run TypeScript, demo regression and web export.
- Open the production web URL and verify sign-in, role routing and current bundle.
- Check the admin build independently when admin source changes.
- Inspect deployment environment variables without copying server secrets into public Expo variables.

## Database checks

- Apply migrations in order through the organization's approved Supabase connection.
- Verify row-level security for a member, trainer, owner and account without active membership.
- Check gym boundaries on plans, bookings, payments and attendance.
- Check shared community reading and author-scoped publishing and engagement.
- Verify score and rank changes from server records rather than editing client totals.
- Use isolated QA identities and roll back test transactions when possible.

## Native checks

- Build and install a fresh package after adding or changing a native dependency.
- On iOS, grant Motion & Fitness access and compare the day's steps with the displayed total and database record.
- On Android, grant Health Connect Steps access in a custom build and perform the same comparison. Expo Go cannot run this integration.
- Verify location permission, the gym's 50-meter check-in boundary and checkout behavior on a device.
- Capture a meal photo and community photo/video, upload them and open them from another authorized account.
- Check animation and startup playback on representative screen sizes.

## External prerequisites

- Confirm final approved Terms and Privacy Notice before enabling legal acceptance for real members.
- Confirm Auth redirect URLs and production email delivery or recovery configuration.
- Complete payment provider approval, account linking, test/live credential setup, webhook verification and settlement checks before accepting real payments or payouts.
- Grant the build account access to the EAS project before issuing a new Android package.

## Last recorded verification

The [16 December report](../reports/dec16-client-requests/index.html) documents signed-in browser captures, Supabase QA checks, TypeScript and Android JavaScript export. It also records the Android build access block and the physical-device checks still required. Read it as a dated record rather than as a substitute for a new release test.

# Nutrition, training, and gym operations release — 15 December 2026

## Deployed surfaces

- Member, trainer, and owner Expo web app: https://www.pqfit.club
- Separate platform/dietician admin: https://pqfit-admin.vercel.app/diet
- Supabase project: `wpewaoqysreitbwivgqz`

## Delivered workflow

1. Onboarding goal selects one of three source-based diet categories: muscle gain, weight loss, or weight management. Each has seven daily menus with eight vegetarian/non-vegetarian meal options. Members can change food preference and capture live meal evidence with the camera; a trainer reviews it before meal credit.
2. Onboarding weekdays, experience, equipment and body focus create a dated workout recommendation each selected training day. Member Today shows the plan immediately. The member can read the written technique guide for each exercise. An assigned trainer or owner reviews and approves the draft before it becomes an executable workout. Booked-today members appear in the trainer briefing.
3. Platform admins grant scoped diet editor access. Dieticians download, edit and upload a 56-row CSV for a Monday-start week. Each publish validates all seven days and eight meal slots. Unpublished baseline menus remain available to members.
4. Owners can attest cash membership renewals using a unique receipt number. The transaction writes a cash receipt, payment ledger row and dated entitlement atomically; request IDs make repeats idempotent.
5. Trainers can set recurring open-capacity sessions or fixed PT sessions for assigned members. The booking calendar is replenished daily to a 28-day horizon. PT slots are private to their assigned member.

## Verification performed

- Expo TypeScript, Next.js production build, demo regression script, and Android JS bundle export passed.
- Both Vercel production deployments returned ready; the public app and admin diet URL returned HTTP 200.
- The isolated QA member had four dated six-exercise workout recommendations and eight assigned meals for the day. Repeating workout generation created zero duplicates. A member could not approve their own workout or publish a diet week.
- The dedicated admin login passed Supabase sign-in, `get_my_access` platform-admin check, analytics load, gym listing and diet editor access. New operational tables have RLS enabled; anonymous cash RPC execution is denied.

## Open operational dependencies

- The exercise library has written technique guides but no approved video tutorial URLs or configured external workout API. Add vetted videos to `exercise_library.demo_url` for video playback.
- Live camera capture, upload and trainer meal review require testing on a physical device; the Android JavaScript bundle builds, but this is not a device acceptance test.
- The baseline menus contain BMI and calorie guidance from the supplied documents. A dietician must review individual suitability and publish weekly overrides. No weekly override is published yet.
- Razorpay Route live credentials and linked gym accounts remain unavailable pending Razorpay approval. Raw trainer/member bank details are not collected; payouts cannot be enabled until provider onboarding exists.
- The current gym slot uniqueness rule allows one trainer session per exact gym/start/end interval. Concurrent trainers at the same time require a separate slot model.

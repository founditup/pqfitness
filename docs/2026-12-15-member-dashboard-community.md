# PQ FIT member dashboard and community update — 15 December 2026

## Source and scope
Reviewed the supplied 139-second mobile screen recording (`WhatsApp Video 2026-12-14 at 8.15.31 PM (1).mp4`). Its first screen shows the member score orb and a persistent five-item bottom menu; tapping the character opens progression. This update removes duplicate progression actions and the member bottom menu, adds steps to Today, and introduces a gym community.

## Member workflow
On Today, tap the character/score orb for progression. The new Today steps card accepts today's self-reported count (0–100,000), shows progress toward 8,000, and writes to `member_step_counts`. The dashboard has direct interactive cards to training, booking, fuel, and community. A home action returns from subviews to Today. The redundant Explore character path and evolution buttons, duplicated training/booking cards, and member bottom tab strip were removed.

The Train screen reads assigned, published workout versions from Supabase. At audit time, the live project held two published workout plans but **zero active member workout assignments**. Thus the observed empty plan is a data state, not proof of an API failure. The screen tells the member that their trainer is preparing a plan; a trainer must assign one in Plans before it appears.

## PQ score
The live SQL view now totals workout 400 + attendance 300 + meals 200 + steps 100 = 1,000 possible points. Steps earn up to 100 at 8,000 steps. Hydration contributes zero PQ points; water tracking can remain as a nutrition feature. The score still applies to selected workout days under the existing scoring window. Character rank remains based on trainer-verified exercise totals, independent of PQ points.

## Community
The new gym-scoped feed lets members, trainers, and owners publish progress updates, tips, and milestones with text and optional photos or short video. Content uses `community_posts` and a private `pq-community` Storage bucket. RLS limits reading to active gym members and publishing to an authenticated active member under their own user ID; media uploads are scoped to gym/user paths. Authors can delete their own posts.

## Verification and limits
TypeScript and the existing app tests were run. The new scoring view and table were checked using the connected Supabase plugin. Step entry is self-reported; native step-sensor/Health Connect sync is not implemented. The community should receive end-to-end device tests for image/video selection and upload before claiming media is release certified. No meal plan document was supplied in this request, so no new meal template was uploaded.

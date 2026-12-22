# PQ FIT — Product Context

## What we are building

PQ FIT is a mobile-first gym and fitness product for members, trainers, and gym owners. It combines daily training, nutrition, attendance, coaching, and community activity into one understandable performance experience. The product's central idea is the **Peak Quotient (PQ)**: a score out of 1,000 that reflects consistency and progress and gives the member a clear next action.

The experience should feel like a premium consumer fitness app with the atmosphere of a serious training club. It uses a near-black gym setting, electric lime highlights, large confident typography, restrained glow, photographic equipment and food, and a small cast of recognizable characters. It should be motivating and polished without sacrificing legibility or task clarity.

The current project is an **interactive React Native / Expo UI prototype**. Its purpose is to demonstrate the visual system and complete interactions without connecting to a real gym platform. It has local sample data and no backend, database, authentication, or external API routes.

## Why the product exists

Gym members often have workouts, meal plans, attendance, progress, and messages scattered across separate tools. A member should be able to open PQ FIT and immediately understand: where they stand, what to do today, how that action changes their progress, and who can help. Trainers need a useful picture of their clients' adherence and needs. Owners need an operational view of attendance, member health, bookings, trainer capacity, and gym performance.

The product loop is: **show up → train and recover → log meaningful activity → see PQ change → evolve a character → return tomorrow**. The score and character system make progress visible, while the workout, nutrition, booking, and coaching flows give the member practical ways to act.

## People and workspaces

### Gym member

The member sees a personalized home with a PQ score, streak, current chess character, next workout, slot booking, diet plan, and community activity. The main navigation is Today, Progress, Workouts, Coach, and You. In the reference screens, sample members include Alex on the Buddy Today view and Ashok on the PQ FIT member home. These are demo identities; a production product should use one consistent identity per signed-in account.

### Personal trainer

The trainer is part of the intended three-role ecosystem. A future trainer workspace should show today's sessions, client roster, program adherence, check-ins, consent-aware client progress, and actionable follow-ups. The current neon prototype does **not** include a complete trainer workspace.

### Gym owner

The owner workspace starts with a dashboard for member totals, active members, attendance, revenue placeholders, payments, average PQ, churn alerts, low performance, and slot bookings. It includes Members, Trainers, and More views for directory search, team capacity, bookings, and operational settings. Current numbers are illustrative local demo data, not live business metrics.

## PQ score and character progression

The original audited concept defines a daily 1,000-point PQ model with four pillars: streak (100), workout accomplishment (350), meal accomplishment (350), and hydration (200). This is the **product concept**, not a finished calculation engine. Before production implementation, the team should decide the exact formula, reset cadence, partial credit, manual versus verified activity, corrections, and how to explain each score change.

The current interactive prototype uses a **simplified demo rule** so progression can be experienced immediately: the score starts at 768; finishing the sample workout adds 60 PQ and reaches 828; logging the sample dinner adds 35 PQ. The prototype's character thresholds are Pawn 0, Knight 500, Bishop 800, Rook 850, Minister 900, and King 950. These thresholds and point awards are demo mechanics and must not be mistaken for a finalized scoring policy.

The six chess characters represent an ascending progression path:

1. **Pawn** — consistency and growth.
2. **Knight** — agility and stamina.
3. **Bishop** — focus and mobility.
4. **Rook** — endurance and power.
5. **Minister** — strategy and balance.
6. **King** — leadership and discipline.

A member should always see the current rank, score, next rank, points remaining, and the action that can move them forward. When a threshold is crossed, the UI celebrates the unlock and updates all relevant views. The progression page also shows five stages within each character, from Rookie to Champion. Those stage names are currently visual storytelling; their production unlock rules are still to be defined.

## Buddy and motion

Buddy is the friendly green jelly-like companion on Today and Coach. Buddy should feel alive through subtle floating, pulsing, light, and reactions to member actions. The **Buddy Core** is the luminous green orb around the energy number. Its reference treatment has dense overlapping light threads, small particles, a dotted outer orbit, a dumbbell marker, and a floor reflection. The number and tap target remain live UI rather than baked into the orb art.

The chess mascots are recognizable black, white, and lime characters. The current prototype uses individual transparent character art with distinct idle movement and code-rendered stick figures whose limbs animate in the evolution path. A later motion phase could use properly rigged character parts or authored animation files for more expressive, consistent gestures. Motion should reinforce a state change or personality and should not block the user's task. Reduced-motion behavior is a production requirement.

## Member journey

1. **Open Today.** The member sees a greeting, Buddy Core, recommended Push Day workout, and Buddy's short guidance. On the PQ FIT home variant, the member sees the PQ score, current Knight character, streak, and four visual action cards.
2. **Book a slot.** The member chooses an available gym time, confirms it, and can change or cancel it. The local reservation appears in the member and owner demo views.
3. **Start a workout.** The member enters a session, sees the current exercise and form cue, completes three sets, can pause or resume, and finishes the sample session.
4. **See the result.** The demo adds 60 PQ. At the initial score, this unlocks Bishop. Progress updates the current character, score, next threshold, and evolution path.
5. **Review Workouts and Progress.** The member can see the week's training options, current rank, the chess squad, and what remains until the next evolution.
6. **Review nutrition.** The member sees a 2,200 kcal sample target and meal list and can log dinner once for a demo score increase.
7. **Visit Coach.** The member can tap Buddy, use suggested prompts, or type a question. Responses are local scripted demo replies based on the current score; this is not a connected AI coach.
8. **Join Community.** The member sees illustrative community activity and can join a sample movement challenge.
9. **Open You.** The member sees profile and privacy options and can reset local demo state.

The references and original audit also point toward richer future flows: hydration logging, structured workout plans, progress charts, leaderboard and forum, notifications, gym announcements, onboarding, invite codes, and account recovery. Those should be specified before they are described as implemented.

## Owner journey

The owner opens Dashboard to understand today's gym activity and spot issues. From alerts, the owner can inspect the member directory. Members supports search, status filtering, and local detail expansion. Trainers shows a roster and capacity. Slot Bookings shows the operational booking view. More contains gym context, notification preference, and demo reset. These interactions currently demonstrate navigation and local state only; live operational decisions will require real data, permissions, and reliable definitions for alerts.

## Visual and interaction direction

- Match the four client reference screens in composition and brand feeling: dark gym atmosphere, electric lime score treatments, large chess characters, bordered action cards with relevant imagery, and compact owner metrics.
- Adapt the same information to small phones. Do not make phone users horizontally scroll through a desktop board; progression becomes a vertical page with a character carousel and readable path.
- Keep one clear primary action on each screen, such as Start workout, Confirm reservation, or Log dinner.
- Use readable type and touch targets. Do not rely on color alone to explain locked, unlocked, warning, or completed states.
- Keep feedback immediate: a completed action should update the score, booking, rank, or visible status in the same session.
- Use realistic content and imagery, with concise language that explains what the member can do next.

## Current implementation boundary

The Expo prototype contains the four reference views—Buddy Today, Member Home, Owner Dashboard, and Character Progression—plus connected member and owner flows. A small **Live UI Demo** switcher exists so reviewers can jump between the reference views. The app runs on web and is structured as a React Native / Expo project for native preview. It uses local component state. A full reload resets the demo.

It does not yet provide production accounts, persistence, real slot inventory, payment data, device or health connections, push notifications, AI inference, trainer operations, or a validated PQ calculation. The owner revenue and membership figures and community totals are sample data. The reference images and generated art are visual assets, while cards, navigation, score text, and interactions are React Native UI.

## What the next production phase must define

1. A single product source of truth for the PQ formula, rank thresholds, stage progression, resets, and score history.
2. Role and gym membership rules, invite-code access, consent, privacy boundaries, and account recovery.
3. Real workout programs, exercise completion, booking inventory, meal and hydration logging, and conflict or undo behavior.
4. Trainer and owner permissions, metric definitions, alert evidence, and operational workflows.
5. Data models, persistence, offline behavior, sync, error states, notifications, and integrations.
6. An authored mascot animation system with repeatable idle, action, success, and reduced-motion states.
7. Accessibility review and testing on small phones, large phones, tablets, iOS, and Android.

## Current demo success criteria

A reviewer should be able to open the app, understand the score and next action, book a slot, finish the sample workout, watch the score and character change, inspect the progression path, talk to Buddy, view the owner workspace, and return to the start through Reset UI Demo. Each visible primary action should lead to a meaningful local state change or destination. The four reference views should remain visually recognizable at their intended sizes and usable on a phone.

## Source note

This context combines the user's four visual references and follow-up design direction with the earlier **PQ FIT — Live UI Audit and Expo UI Prompt Pack**. The audit describes a broader intended product; the current Expo repository documents what has actually been built. Where the two differ, this brief labels the product concept and the prototype mechanics separately.

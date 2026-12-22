# Role workflows

This guide describes the intended path through the current interfaces. It does not replace database policy documentation.

## Member

1. Sign up or sign in and join a gym through an owner-controlled membership flow.
2. Complete onboarding: goal, workout days, fitness level, body focus and relevant personal details.
3. Open Today to see the PQ score state, step card, next workout, reservation, meal plan and community.
4. Review the weekly workout preview. A trainer reviews the draft before it becomes an approved session.
5. Reserve a gym slot. The availability calculation considers capacity and trainer day status.
6. Check in at the gym, complete exercises and sets, and submit meal evidence.
7. See score components and the character path. PQ points and chess rank have different inputs: the score reflects eligible daily activities; rank is based on verified exercises.
8. Publish a progress update, tip or milestone to the community, react to posts and open public author profiles.

## Trainer

1. Join a gym as a verified trainer.
2. On first sign-in, add weekly coaching sessions with start/end times and a member capacity. Set whether the trainer is active today.
3. Open the trainer workspace to review assigned athletes and their plan and nutrition context.
4. Review or adjust workout plans and verify completed member work where permitted.
5. Maintain PT and open sessions in Slots. Turning today's status off blocks new bookings for that trainer's sessions without deleting the weekly template.
6. Participate in the shared community using the trainer's verified identity.

## Gym owner

1. Create or manage the gym and its membership roster.
2. Add trainers and members using the applicable access flow.
3. Publish gym capacity and sessions, review bookings and attendance, and resolve operational exceptions.
4. View member and trainer activity, membership coverage, cash renewal records and verified revenue summaries.
5. Review plans and gym-level coaching information according to owner permissions.

## Platform administrator

1. Sign in to the separate web console with a verified platform-admin account.
2. Review platform-level people and engagement views, subject to the console's policies.
3. Publish or manage weekly diet templates through the diet administration area.
4. Keep administrative access separate from normal gym roles.

## Demo and live data

The demo is for interface exploration. It uses local sample identities and records; it does not create a real gym, settle a payment or exercise live Supabase permissions. A live workflow requires a connected account with the appropriate membership and published gym data.

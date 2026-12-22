# PQFIT character motion — 13 December 2026

## Implemented
- Preserved the existing 420 SVG variants (10 personalities, 7 poses, 6 ranks).
- Added a shared Rive controller with `characterIndex`, `actionSerial`, and `reducedMotion` data bindings.
- Tap performs a bounded 2.4-second action, then resets each moving part. No whole-character translation or scale bouncing. Feet remain fixed.
- Wave raises an arm; curls rotate the arms with attached weights; head, cape and ponytail have restrained secondary motion.
- Added a character studio to Progress. All personalities, actions and selected rank are available there.
- Signed Rive runtime bundled at `assets/rive/pqfit-characters.riv`; web copy at `public/rive/pqfit-characters.riv`.
- Web uses the Rive canvas runtime. Native custom builds use the Nitro Rive runtime. Expo Go uses the same characters and motion contract through React Native SVG because Expo Go does not contain the Rive native module.
- Reduced-motion support, tap restart, Stop control, cancellation when changing character and backgrounding, and unmount cleanup.
- Existing character look choices remain. PQ Stickman now renders the original vector team; legacy raster looks no longer bounce as whole images.

## Verification
- TypeScript check passed.
- Expo web export passed.
- `node scripts/test-character-motion.cjs`: 420 selections, finite angles, fixed feet, motion and return-to-rest checks passed.
- Rive CLI verify and inspect: zero errors and no inspect problems before upload.
- Rive runtime rendered all 420 variants at rest and during a simulated tap: all 420 changed pose.
- Reduced-motion runtime screenshot matches rest. Separate wave capture confirmed unchanged foot pixels and exact return to rest.
- App browser check: signed Rive canvas rendered, personality/pose switching worked, tap/Stop controls worked, and layout inspected at 390 × 844.

## Links
- Rive editor: https://editor.rive.app/file/rive-interactive/2793933
- Figma Page 4: https://www.figma.com/design/2zbdaD1uRZLzRUpqcwRXC8/Real-Estate-CRM--Community-?node-id=2065-22404
- Local app: http://localhost:8082/ — Interactive demo → Enter demo → Explore character path.

## Release limitations
- The current free Rive workspace adds its own startup splash to signed exports. A qualifying paid Rive plan is needed to export without it; no purchase was made.
- Native iOS/Android device builds have not been run. They require a custom Expo development/production build, not Expo Go, to use Rive.
- Figma is view-only in the currently connected browser account. Updated grounded GIF previews are prepared in `outputs/pqfit-stickman-vectors/grounded-motion`; Page 4's previous preview has not been replaced in this session.
- Vercel CLI returned Not authorized. No new live deployment was made in this session.
- Character taps are cosmetic. They never grant PQ points, verify exercises, or unlock rank.

## Automatic motion fix — 13 December 2026

Characters now begin moving automatically and repeat a 2.4-second action with a 0.6-second resting interval. Tap restarts the action; Pause/Resume is available in the studio. App backgrounding and reduced-motion settings pause playback. Removed the ivory React Native wrapper and the Rive artboard fill, including the character embedded in the PQ score. Re-signed and bundled the transparent Rive asset. Verified automatic start/repeat and reduced-motion pause in the Rive runtime, then verified changing limb transforms without clicks inside the PQ score in the browser. The deployed Vercel app is still unchanged; this fix is in the local build.

## 13 December 2026 — automatic playback and progression taps

- All PQ Stickman rank-card previews animate regardless of selection/unlock status. Locked ranks remain locked; previews do not award progress.
- The shared 420-character SVG controller starts on mount, loops automatically, stops in background/reduced-motion mode, and resumes when active.
- Removed Pause/Resume and Play/Pause progression controls. Passive previews no longer contain nested replay buttons that consume rank/style selection taps.
- Studio character taps start the 185 → 520 → 880 performance preview, retaining personality and chess rank. Hero and rank taps start the same three-stage preview. Returning to live view preserves the stored PQ score and verified exercise count.
- Score-ring character tap navigates to Progress. Transparent SVG and Rive rendering is retained.
- Verified in the local web build: unlocked and locked previews change limb transforms without clicks; studio progresses from Foundation to Elite automatically; screenshot confirms transparent background. Typecheck and 420-selection motion contract tests pass. Native-device validation and a new Vercel deployment are not included in this verification.

## 13 December 2026 — sizing and score rewards

Studio art now uses a responsive 300px maximum (previously 260px); score-ring mascot is 124px (previously 102px). Hero and rank previews are moderately enlarged. Transparent backgrounds remain intact.

ScoreOrbit and progression previews share ScoreCelebration: a 1.8-second particle burst and +PQ badge only for positive score changes. Initial loads, identical refresh values, decreases, and pending scores do not celebrate. Reduced-motion users receive a static badge without particle movement. Demo score increase cycles 185/520/880 without database writes.

Verified desktop and 390px mobile layout, visible +335 PQ feedback for 185→520, TypeScript, and score-change regression checks alongside all 420 character selections. Local web export updated; this revision is not deployed to Vercel or device-tested.

## 13 December 2026 — permanent PQ Stickman

CharacterArtwork now renders only the animated PQ Stickman, including when existing accounts supply legacy Chess Evolution or Chess Gym preference values. Removed the style chooser from Progression. Demo defaults and loaded demo preferences normalize to PQ Stickman. Rank thresholds, live PQ scores, performance tier labels, automatic limb motion and score celebrations are unchanged. Old raster source assets remain on disk but are no longer imported by the character renderer.

## 13 December 2026 — two themes and data-driven progression

- Only Bio-Teal and Warm Ivory remain in the shared theme provider, sign-in, profile, and role workspaces. Unsupported stored themes normalize to Bio-Teal.
- Legacy raster assets moved outside the app into ../pqfit-retired-character-assets. CharacterStyle now permits only pq_stickman. Removed the character-style preference query and unused save handler from the live workspace.
- The existing gym-scoped member_character_progress and member_pq_summary reads remain authoritative. Foreground resume refreshes them in addition to the existing 45-second refresh and action callbacks.
- Regression coverage includes all six exercise-rank boundaries, PQ stage boundaries, old preference rendering, score increases, and both allowed themes.
- Supabase connector list_projects and execute_sql failed with Unknown tool. CLI authentication lists only a different project, not configured PQ FIT project wpewaoqysreitbwivgqz. Migration 20261213135628_permanent_pq_stickman.sql is PREPARED, NOT APPLIED. Live database/RLS/end-to-end production verification remains blocked by project access. No other project's database was modified.

## 13 December 2026 — SVG playback and orb design pack

The character studio now uses the same articulated SVG animation renderer as the rest of the app. It no longer imports or mounts the Rive runtime, so no Rive startup screen is loaded. Existing signed Rive source/assets are retained for future work; their watermark has not been modified. Automatic motion and tap-to-progression remain unchanged.

Five static editable orb concepts are supplied in ../pqfit-orb-designs with named filament, particle, orbit, score, satellite and ground-glow groups. Reference Emerald follows the supplied green reference; the other concepts use Bio-Teal and Warm Ivory. Orbs have not been substituted into the live score UI or animated in this phase.

Figma Page 6 (node 2079-576) was opened and checked twice; the browser account still shows Ask to edit. No upload or editing is claimed. SVG ZIP and preview board are ready for import when access is granted.

## 13 December 2026 — larger progression and connected roles

- Home mascot increased; progression hero now up to 350 px, rank cards 142–168 px. Added current rank, current PQ tier, locked/unlocked path, exact remaining exercise counts, and truthful zero-progress bars. Playground is opt-in rather than the first screen.
- Slot lookup includes in-progress slots until their end, retaining current reservation visibility. Missing availability disables reservation instead of assuming capacity.
- Added workout creation to the programming screen. Owners can program for all active gym members; only assigned trainers see verification/finalization actions. Member and trainer workout screens refresh every 15 seconds while active and upon foregrounding.
- Supabase plugin (no CLI) connected to wpewaoqysreitbwivgqz. `tests/sql/role-workflow.sql` ran successfully against the live database under authenticated owner, trainer, member, and outsider roles. Covered slot creation, trainer assignment, booking/cancellation/rebooking, workout publishing/assignment, member set entry, rejected self-verification, trainer verification, incremented character count, owner visibility and outsider isolation. All fixtures rolled back. No schema or production data changes were required.
- Existing column-level grants deliberately protect generated/audit fields; preserve them. Initial test fixture attempted to insert protected version identifiers; corrected the test to use the same server-generated fields as the application.
- Local demo tests, all 420 character motion tests, tier/threshold tests and TypeScript checks passed. Web export generated in dist-motion-check, served at http://localhost:8082. Not deployed in this turn.
- CORRECTION (14 December): legal_document_versions is empty, but legal acceptance currently sits in Profile and does not block onboarding. Approved Terms and Privacy Notice with effective date are still needed for launch readiness; no draft was published. Real email signup → confirmation → home has not been certified.
- Security advisor also flags disabled leaked-password protection, authenticated security-definer RPCs requiring review, and no policies on guardian_consents (currently denies client access). These are not resolved by this UI work. No blanket production-ready claim.

## 13 December 2026 — member game interactions

Four agents including the lead implemented shared press/entrance/tab motion, animated daily quests, character-level inspection, and activity feedback. Today links to Train/Book/Fuel/Progress quests. Progress retains the bottom navigation. Every rank and hero opens an animated large-character modal with real exercise count, lock state, next threshold, next mission and explicitly labelled 185/520/880 stage previews. Training uses verified exercise progress; Fuel uses accepted captures and logged hydration. The same current rank is passed to the activity mascots. No animation grants points or writes character unlocks.

Reduced motion and background/unmount cleanup are supported. Activity action controls reuse the shared animated Pressable to preserve native/web styling. Browser checks covered home-to-path, Pawn detail, Momentum preview, Train assigned plan and 2/3 verified progress, successful demo booking, Fuel meal/water meters and 390px layout. Unsupported demo training writes correctly show an error with no success effect. Live role database contract was tested in the prior turn; this turn adds no database/schema changes. Missing published legal documents remain a launch-readiness gap, not an onboarding gate (corrected 14 December). No deployment this turn.


## 14 December 2026 — larger Today character and authentication fixes

Today uses a character-first orb: the score is above the ring and the mascot occupies 92% of its diameter, approximately 289 px on a 390 px phone versus approximately 154 px previously. Shared stickmen retain their original geometry and articulated motion, with brighter dark-theme outlines/clothing and an illuminated platform.

Fixed confirmation-to-sign-in switching, removed the signup-only password minimum from sign-in, guarded duplicate submissions, and added email confirmation resend with a 60-second cooldown. The local preview server supports SPA callback routes.

Validation: TypeScript, web export, demo tests, and all 420 character motion checks passed. Supabase plugin role-workflow transaction passed again with fixtures rolled back. Mobile Today screenshot saved in reports/pq-big-today.png. No production deployment performed. Successful real email confirmation and complete onboarding remain unverified.


## 14 December 2026 — continuous motion and character collection

Replaced the ambient one-shot envelope and 600 ms rest interval with continuous pose-specific arm/head motion. All seven poses keep feet planted; reduced motion and background cleanup remain respected. Added a visible six-rank roster at the start of Progression and six selectable ranks inside level details. The dialog restores all ten PQ Stickman body personalities as clearly labelled local appearance previews, with larger hero, live score, actual rank and unlock requirements. Today score text now also opens Progression. Studio character uses the larger character-first orb layout.

Validation: TypeScript and Expo web export passed; character suite covers all 420 combinations and new ten-second continuous-motion checks. Demo suite passed. Browser observed Today automatic SVG joint changes before tap, all 13 progression characters moving without interaction, successful Pawn-to-Knight and Muscle Builder selection, unchanged real 768 PQ while previewing 520, and all characters pausing under reduced-motion. Mobile width/content both 390 px. Screenshots: reports/pq-game-roster-mobile.png and reports/pq-game-dialog-mobile.png.

Preview server corrected to serve an absolute directory without chdir, so a fresh Expo export no longer leaves it pointing at a deleted directory. Local preview is http://localhost:8082. No deployment, database change, or live-account certification is claimed in this animation update.

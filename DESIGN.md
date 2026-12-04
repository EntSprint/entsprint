# GradeUp interface and character direction

The question is the focal point. Characters acknowledge progress while the surrounding interface stays quiet.

## Product constraints

Operate mode: Russian speaking students preparing for the ENT on phones and desktops. Preserve all routes, IDs, Firebase integration, local storage keys, questions, prices, purchases and reaction names. No framework migration. New illustration resources supplement the existing asset paths, which remain available as fallback.

## Tokens

| Role | Value |
| --- | --- |
| Canvas | #0B0F19 |
| Navigation | #111827 |
| Surface | #151D2B |
| Boundary | #34425A |
| Primary action | #2563EB |
| Text / secondary text | #F8FAFC / #AAB8CD |
| Action text / focus | #93C5FD |

Inter throughout. Body 16px/1.5, compact supporting copy 13px/1.5, section title 24px/1.25, question 20px/1.5 desktop and 17px/1.5 phone. Spacing follows 4, 8, 12, 16, 24, 32px. Controls use 10px corners, panels 16px, indicators may be circular. One pixel boundaries establish depth. Reserve a shadow for dialogs.

## Composition and interaction

Desktop uses persistent left navigation, a flexible question area and a secondary progress column. At narrower desktop widths the navigation contracts before the question does. Mobile uses fixed bottom navigation with explicit safe area compensation. Controls have a 44px minimum target, visible keyboard focus and a distinct selected state. Forms retain visible labels. Destructive actions remain clearly labelled and confirmed.

The avatar editor uses an adjacent preview on larger screens and a compact preview above the shop on phones. Ownership, prices and saving remain separate from previewing an item. Reviews, progress and results share typography and surface roles. Do not turn each line of information into another card.

Reduced motion removes continuous breathing, blinking and spatial reaction animation. Semantic result text, selected answers and reaction labels remain visible. The normal motion mode retains every existing reaction and keyframe.

## Character movement

The focal moment is a character's own achievement gesture. Routine answer feedback takes 680-820ms and never blocks the next question. There is no whole-portrait bounce. Head, dressed arms and tail use cancellable Web Animations API tracks; headwear stays inside the head group and sleeves inside the arm groups. A new action cancels the previous joint tracks. Hidden pages and offscreen characters stop continuous motion. Reduced motion preserves the selected pose and result UI without joint movement.

Abu checks his surroundings, waves twice and flicks his tail. Nik keeps an asymmetric stance, acknowledges with one small gesture and sometimes winks. Akela bows once, holds his hand close and raises his head deliberately. Diego counters one arm with the other and ends on a firm forward gesture. Buklya turns her head before opening her feathered hands with staggered eyelids. Greetings, correct answers, encouragement, streaks, completion, rewards, electricity and super reactions have separate performances for each species. Feedback carries no speech bubbles. Two quiet feather or paw shapes may accompany species super reactions.

The jointed raster portraits remain for alternate wardrobes and four of the five characters. The default Abu outfit uses four separately drawn, aligned poses at 640 by 640 WebP. Idle leans into an asymmetric stance. The correct answer uses one lifted fist, an incorrect answer uses an open palm and tilted head, and completion uses raised arms. A missing frame falls back to the rig. Reduced motion displays the pose directly.

## Character art bible

All five characters use dark organic contours, clean alpha, restrained cel shading and coherent navy clothing. Preserve Abu's tan heart shaped face and curled tail, Nik's orange fur and pointed ears, Akela's grey forelock and blue eyes, Diego's pale rosettes and long spotted tail, and Buklya's golden eyes and cream facial disk.

The older 1254px masters include default clothing. Garments use species fitting coordinates, clipped shading, seams, ribbing and material highlights. The new Abu body study and four 1199 by 1312 masters are under `.private/abu-art` in this workspace. ImageGen was given the original GradeUp Abu as the identity and style reference, then asked to preserve the navy hoodie, jeans and shoes while drawing each expression and pose. These layers remain to be authored for alternate wardrobes.

On 2026-12-03 ImageGen produced a separate transparent fur body and white T-shirt from the original Abu reference. Both returned at 1254 by 1254, below the target master resolution. Local composition at 250% on navy and light backgrounds showed the old collar, gaps at the shoulders and a split through the bent arm. That integration was rejected and removed. The studies and rendered evidence stay in `.private/abu-layers-20261203`; they are not production assets. The subsequent full-outfit generation failed at the image service. No quality approval is implied for Abu's alternate wardrobe or for the other four characters.

For the next garment pass, register each pose on a square transparent canvas with a consistent floor line. Export tail, torso, head, each arm or wing, each leg, upper and lower garment, each shoe and each accessory as separate RGBA layers. Keep the hand or feather above the cuff, the shirt hem above the waistband, and the shoe covering the entire foot. Give each character its own shoulder, hip, ankle and head pivots. Check joins at 200% over navy and light backgrounds, especially cap and headphones against ears and wing cuffs against feathers.

Use 2048 by 2048 RGBA masters with the floor at y=1920 and a minimum 64 px safe margin for the tail, ears and raised arms. Keep all layers on matching bounds. Record each joint as `[x, y]` in master pixels and export in back-to-front order. The shoe and trouser layers should overlap at the cuff by at least 20 px. Extend anatomy under moving joins so a change of pose cannot uncover the base costume or a transparent gap. Export WebP at 640 and 960 px after approval.

| Character | Neutral silhouette | Correct / incorrect / completion |
| --- | --- | --- |
| Abu | Springy step, visible curled tail, open hand | Small fist pump / open palm and head tilt / both hands raised |
| Nik | Weight back, angular ears, tail to one side | Half-smile and wink / brow lift and tail tuck / confident hand sweep |
| Akela | Feet planted, broad shoulders, low tail | Deliberate nod / low open hand / chest lift and steady gaze |
| Diego | Offset feet, forward athletic lean, long tail | Short forward punch / shoulders ease back / balanced victory stance |
| Buklya | Wings relaxed, upright body, wide facial disk | Wing flick and bright eyes / tilted head and soft blink / both wings open |

## Verification

The local Newton presentation uses the existing navigation and controls with fictional profiles, synthetic exercises and geometric emblems. The emblems use the product palette and work with the existing avatar item IDs and GradeCoin prices. The presentation serves its own neutral visual assets and runs with sound off. The internal demo retains the project character artwork.

The neutral Abu study and fitted hoodie from 2026-12-04 are in `.private/abu-master-beta`. The navy and light comparison shows cleaner collar and cuff placement. Both files are complete 1254px sprites. The production wardrobe still needs independent registered anatomy and garment layers at the master resolution. See [avatar-layer-pipeline.md](docs/avatar-layer-pipeline.md).

The 2026-12-03 refinement aligns the four program titles on identical insets and equal row heights, gives the closed pilot one full-width login tab, preserves the selected leaderboard metric and retains keyboard focus without a pointer outline. Legal drafts reuse existing tokens. New Abu body/hoodie studies were rejected for visible fur/sleeve and collar joins. No artistic approval or replacement of the five characters is implied. The registered-layer gate and next authoring requirements are in `docs/avatar-layer-pipeline.md`.

Capture the current baseline at commit 25ba680, preserving the earlier mobile review. Use local Chrome, synthetic accounts and blocked external requests. Review 320, 360, 375, 390, 412, 430, 768, 1024, 1440 and 1920px. Review every character at 100%, 200%, 300%, light and navy backgrounds, all item families, every reaction and representative keyframes. Real iOS/Android, Safari and production authorization require separate checks.

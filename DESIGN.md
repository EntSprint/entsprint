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

These remain jointed raster portraits. Their underlying illustrations share a standing composition; this pass does not claim to have reconstructed hidden anatomy, new facial expressions or a fully independent character model. Filmstrips and animated WebP/GIF evidence live in docs/character-motion.

## Character art bible

All five characters use dark organic contours, clean alpha, restrained cel shading and coherent navy clothing. Preserve Abu's tan heart shaped face and curled tail, Nik's orange fur and pointed ears, Akela's grey forelock and blue eyes, Diego's pale rosettes and long spotted tail, and Buklya's golden eyes and cream facial disk.

New generated masters are 1254px square raster sources, not vector originals. Runtime derivatives use transparent WebP. The rig retains separate body, head, arm, eyelids, upper clothing, trousers, shoes and accessory groups. Garments use species fitting coordinates, clipped shading, seams, ribbing and material highlights. The source images include default clothing; this is a limitation for future poses and independently editable anatomy. Do not claim that clipping a raster has reconstructed hidden anatomy.

## Verification

Capture the current baseline at commit 25ba680, preserving the earlier mobile review. Use local Chrome, synthetic accounts and blocked external requests. Review 320, 360, 375, 390, 412, 430, 768, 1024, 1440 and 1920px. Review every character at 100%, 200%, 300%, light and navy backgrounds, all item families, every reaction and representative keyframes. Real iOS/Android, Safari and production authorization require separate checks.

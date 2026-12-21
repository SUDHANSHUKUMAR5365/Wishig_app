# Celebration cake and color verification

The creator can choose a palette, override individual colors, and preview the cake in **Create celebration → Colors**. Owners can reopen **Dashboard → Appearance**, edit a published celebration, and use the same QR link. Earlier downloaded copies retain the settings they contained when exported.

## Reproduced color defect

The original Diary fixture saved the Royal Gold preset. In the browser its cake screen computed a background of `rgb(214, 188, 195)`, Diary’s fixed material color. The picker had updated the intended preset, and the API retained it. In `CelebrationExperience.jsx`, the player subsequently spread the preset colors into a new object and replaced background, text and primary with three entries from the scrapbook material table. `albumVars` independently selected those fixed colors. The two entrance screens also supplied a literal gold accent, and protected entrance metadata omitted the saved palette.

The shared resolver now selects the experience’s recommended preset when the creator chooses automatic colors, applies a saved preset when present, then applies per-color overrides. Reset removes overrides and selects the current experience’s recommendation. Individual typography slot styles still take precedence for that slot when the creator explicitly selected a text color. Photographs and sticker image files keep their original pixels.

## Cake and assets

The original MIT-licensed model source produces a 40,900-byte gzip-compressed GLB. The body and serving wedge have separate sponge, filling, icing and cut surfaces. The renderer assembles piped rosettes, icing garlands, flowers, cherries, berries, chocolate pieces and other garnishes by design. Four designs use two tiers. The camera, candles, garnish entrance, knife and serving motion share the ceremony state. A local microphone analyser measures amplitude, and its tracks stop after the interaction. The cutting sound is synthesized locally. Background music uses the existing celebration soundtrack and its existing export permissions.

The online player loads the 3D renderer when the cake or its creator preview is opened. The offline player includes the compressed model and renderer in its self-contained script. Source geometry is shared across the nine designs. The lightweight illustrated ceremony handles unavailable WebGL, render failures and sustained very slow rendering. It also provides an immediate visual while the model loads.

## Rendered evidence

| Original mobile cake | New mobile cake | Served slice |
| --- | --- | --- |
| ![Original flat Diary cake](before.png) | ![Interactive Diary cake](actual-recipient-mobile.jpg) | ![Mobile serving composition](served-mobile.jpg) |

[All nine cake designs](nine-cakes.jpg) · [Desktop cake](actual-recipient-desktop.jpg) · [Desktop serving composition](served-desktop.jpg)

## Verification

| Exercise | Observed result |
| --- | --- |
| Creator and dashboard in Chrome | A real color input changed the live sample. The selection survived switching experience. Reset restored the theme recommendation. The 3D preview opened. An authenticated dashboard edit survived saving and reloading. |
| Resolver tests | 27 passed across all nine experiences, two named presets, individual color keys, switching, resetting, serialization and cake inheritance. |
| Local FastAPI and storage | Four existing backend tests passed. A disposable database fixture saved and reopened two custom palettes and defaults per theme, rejected invalid colors and candle counts, and enforced free and premium album limits. |
| Protected published QR destinations | All nine local published routes opened through their PIN entrance with the saved background. Disabling WebGL still allowed individual candle taps, cutting, and continuation. |
| Published 3D designs | All nine loaded WebGL with a mix of custom frosting and candle colors, multiple candle counts including 1 and 12, and both cutting speeds. A trusted touch on the actual 3D candle reached the ready-to-cut state. |
| Portable files | Each design was packaged with 4 and 25 photos. The disconnected Chrome matrix exercised all nine cakes, blowing out, swiping to cut, repeated taps, replay, skip and continuation. The recipient archive opened after deletion of its disposable source event and media. |
| Optional audio | An injected microphone denial left the tap controls available. A synthetic local audio stream triggered extinguishing and its track ended. |
| Builds | Optimized CI-mode frontend and portable-player builds passed. An authenticated browser regression uncovered shared webpack cache entries between the portable and web builds. After isolation the dashboard sent the correct credential and its save and reload requests succeeded. |

## Measurements and scope

Frame rates below are short samples of browser animation callbacks during the candle scene on the test workstation. Mobile samples use a 390-pixel browser viewport.

| Profile | Observed callbacks per second |
| --- | --- |
| Default GPU, desktop Diary | 60 |
| Default GPU, mobile viewport, nine designs | 60 for each |
| Four-core mobile profile with 4× CPU throttling, Diary | 56 |
| Forced software rendering | Initial stress runs measured 5–10 in 3D. After sustained low performance, automatic illustration mode completed the interaction at 57 in a repeat run. |

The main shared 3D dependency chunk is approximately 273 kB gzipped. The offline JavaScript player is approximately 1.98 MB before ZIP compression, including the celebration journey. The frame samples do not establish sustained GPU throughput, thermal behavior or battery use on a physical phone. Physical Android, iOS Safari, a real microphone in ambient noise, and live deployment remain unverified. The nine recipes share the same underlying cuttable sponge geometry and serving choreography.

## Changed files

| Area | Paths relative to the repository |
| --- | --- |
| Creation, editing and playback | `frontend/src/pages/CreateEvent.jsx`, `Dashboard.jsx`, `CelebrationExperience.jsx` in the same directory |
| Color resolution and tests | `frontend/src/lib/celebrationStyle.js`, `frontend/src/lib/celebrationStyle.test.js` |
| 3D ceremony and creator preview | `frontend/src/components/cake/CakeCeremony.jsx`, `CakeStage.jsx`, `CelebrationStudio.jsx`, `sculpture.js`, `cake.css`, `patisserie.glb.gz` in the same directory |
| Model generator | `frontend/scripts/author-cake.py` |
| Entrance, ending and scrapbook styles | `frontend/src/components/entrance/Entrance.jsx`, `frontend/src/components/entrance/entrance.css`, `frontend/src/components/scrapbook/materials.js`, `frontend/src/components/scrapbook/scrapbook.css` |
| Persistence and portable export | `backend/server.py`, `backend/celebration_export.py`, `frontend/scripts/build-offline.cjs`, `frontend/craco.config.js` |
| Dependencies | `frontend/package.json`, `frontend/package-lock.json`, `frontend/yarn.lock`. Added Three.js 0.180.0, React Three Fiber 9.3.0, Drei 10.7.6 and GSAP 3.13.0. |
| Evidence | This report and browser screenshots in `docs/reviews/cake-review/` |

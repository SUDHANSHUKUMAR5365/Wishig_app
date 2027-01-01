# Celebration QR · Local engineering review

The React 19 and CRACO application still uses FastAPI, MongoDB, JWT authentication, Cloudinary, Capacitor and the shared offline React journey. No production data, account, deployment or branch changed. This review covers local fixtures only.

## Findings and changes

- **Cake.** The studio's Suspense fallback rendered an illustrated cake. The recipient already had an empty Suspense fallback, but signalled readiness on mount, waited 2.1 seconds for controls and could replace functioning WebGL with SVG after a timeout or low frame rates. The baseline recipient run did not reproduce an SVG flash. Preloading now starts at the entrance. Fiber renders the model with its final camera before signalling readiness. The 420 ms reveal allows immediate interaction. Slower rendering reduces resolution. A failed model, unavailable WebGL or context loss retains the illustrated alternative and button controls. The review caught and corrected a disabled-WebGL hang and a 128 px shift in the initial layout.
- **Uploads.** The wizard already sent three originals concurrently to signed Cloudinary URLs. It obtained a fresh signature per file, sent each original again to FastAPI for a sticker, then appended results in completion order. New local previews reserve ordered positions. Three jobs share a short-lived signature for the same user and scope. Large JPEGs produce a smaller sticker input during the original transfer. Unsupported formats retain the original path. The selected file remains intact. Moving or deleting photos uses their individual identities. Failed originals can be retried, transient failures back off twice and removal cancels work. Pending files block publishing. Optional sticker failure keeps the original. Cloudinary thumbnails reduce small-preview downloads.
- **Interface and motion.** The first screen uses the real cake preview and one primary action. Route splitting defers editor, recipient and account code. Shared colours, focus, elevation and press states complement theme-specific styling. Dashboard management actions collapse under each event. The wizard shows progress, sticky mobile controls, a leave-page warning, voice recording with review and an audio file alternative. Voice playback no longer expires after 30 seconds. Game transitions, gift reveal and final download access have shorter waits. The letter appears immediately. The offline build uses the same reduced-motion preference.
- **Reliability and permissions.** Session refresh checks that the original token is still current. Authenticated and event API responses use no-store. Event edits now enforce video and game entitlements while preserving unchanged legacy content. The relay verifies photo, avatar and game image data and avoids logging raw upload exceptions. The Android manifest requests microphone access for Capacitor and makes microphone hardware optional. The browser policy allows local previews. Render headers limit microphone access to the app origin.

## Measurements

One local Chrome run per version using 390 × 844 CSS pixels, SwiftShader, the existing production build as baseline and the rebuilt application. Playwright fulfilled all requests locally. External fonts and third-party scripts were unavailable. Each photo was a synthetic 2560 × 1440 JPEG of 2,857,379 bytes. The mock added 90 ms for signatures, 140 ms for storage and 100 ms for sticker responses. The final harness also inspected sticker body sizes and awaited local decode. Timing includes browser automation overhead. These samples cannot establish production speed or isolate storage, backend, database and mobile network latency.

| Measurement | Before | After |
|---|---:|---:|
| Navigation start to load event | 465 ms | 221 ms |
| Observed landing LCP | 692 ms | 492 ms |
| Main JS file, uncompressed | 1,119,978 B | 633,475 B |
| Landing JS heap snapshot | 7,432,356 B | 5,493,680 B |
| First visible photo element, four selected | 844 ms | 46 ms |
| Four-photo first local decode confirmed | Unavailable | 136 ms |
| One photo complete | 849 ms | 501 ms |
| Four photos complete | 846 ms | 1,004 ms |
| Ten photos complete | 1,787 ms | 1,622 ms |
| Twenty-five photos complete | 3,836 ms | 3,280 ms |
| Signature requests for 25 photos | 25 | 1 |
| Cake step to first observed indexed WebGL draw | 733 ms | 767 ms |
| Animation frame rate on physical devices | Unmeasured | Unmeasured |
| Lighthouse, CLS and INP | Unmeasured | Unmeasured |

The four-file run and first indexed draw were slower. The earlier controls and local previews improve responsiveness independently of those timings. Local decode was confirmed by 141, 136, 216 and 218 ms for 1, 4, 10 and 25 photos respectively. The new sticker multipart body measured 1,089,106 bytes per file, versus the original 2,857,379-byte file sent to the sticker endpoint before multipart overhead. Browser heap excludes GPU and native allocations.

## Screens and frame evidence

| Screen | Before | After |
|---|---|---|
| Landing | [Before](before/landing.jpg) | [After](after/landing.jpg) |
| Photos | [Before](before/photos.jpg) | [After](after/photos.jpg) |
| Cake entry | [Before](before/loading.jpg) | [After](after/loading.jpg) |
| Cake ready | [Before](before/cake.jpg) | [After](after/cake.jpg) |

[Entrance](checks/cold-entrance.jpg) · [First capture](checks/cold-first.jpg) · [Ready](checks/cold-ready.jpg) · [Landscape](checks/landscape.jpg) · [Editor](checks/editor.jpg) · [Dashboard](checks/dashboard.jpg) · [QR](checks/qr.jpg) · [Offline](checks/offline.jpg) · [WebGL disabled](checks/fallback-ready.jpg)

At 320 × 620, the [cold](checks/cold.json), [repeat](checks/repeat.json) and [slower](checks/slow.json) traces sampled 69, 88 and 74 animation callbacks respectively. Zero of these 231 samples contained the illustrated fallback. The scene stayed 316 px tall in portrait before and after readiness. The repeat run also rotated to 844 × 390. The slow run used 3× CPU throttling and 250 ms extra delay on JS and model responses. Playwright routing disables the HTTP cache, so repeat navigation is not a true warm-cache test. Entries record timestamp, SVG presence, whether an indexed WebGL draw was observed and scene height. These are DOM and draw observations with milestone screenshots, not a video or a GPU frame-rate measurement. A [separate disabled-WebGL run](checks/fallback.json) confirmed the accessible fallback.

## Verification

- Clean isolated npm lockfile installation with legacy peer resolution and install scripts disabled. Production web and offline builds passed. ESLint using the bundled React Scripts config passed on changed application JS and JSX. No separate TypeScript check is configured. The build warns about outdated Browserslist data.
- Jest passed 280 tests across 8 suites. Python unittest discovery passed 30 tests including malformed uploads, album limits, premium edits, PIN and guest access, export and storage tests. The backend suite passed again with the six updated packages in an isolated folder. Local Python was 3.13.2. The deployment runtime is 3.11.
- Playwright exercised mocked registration and login, dashboard, QR display and PNG download, PIN entry, expiry, candle button, cutting, serving, balloon game, guest wish, Polaroid album, letter, upload interruptions, retry, removal, reorder, theme selection, editor preview, simulated microphone recording, voice attachment and publishing. No horizontal document overflow was detected on landing, dashboard or photo step at 320, 360, 375, 390, 412, 430, 768, 1024, 1440 and 1920 px. Local file playback reached the WebGL cake with the browser offline. axe-core reported zero WCAG A/AA violations on the landing and login fixtures. Android debug manifest processing passed offline with Gradle deprecation warnings.
- Run the browser fixtures from the repository root with Chrome installed and Playwright resolvable by Node. Use `node frontend/scripts/celebration-smoke.cjs output/smoke`, repeat with `--no-webgl`, and use `node frontend/scripts/celebration-benchmark.cjs output/bench path/to/synthetic.jpg`. The harness intercepts external traffic.

## Release risks and configuration

- npm audit with development dependencies omitted fell from 88 findings to 74, including 1 critical, 45 high, 18 moderate and 10 low. The critical websocket-driver dependency remains under faye-websocket and sockjs. Avoid forced React Scripts downgrades. The partial pip-audit check found 44 remaining advisories across Pillow 12.3.0 and python-jose 3.5.0 after compatible upgrades. It covered 17 available direct dependencies, excluding missing distributions and transitive packages. Pillow 13 falls outside the current supported range. These findings require further review before release.
- Retain the existing JWT_SECRET, Cloudinary credentials, MongoDB connection, allowed frontend origins, OAuth and offline asset origin. Apply the Render blueprint headers or equivalent static-host headers over HTTPS. Reinstall backend requirements and rebuild the frontend, offline player and Android package. No schema migration is required.
- Direct uploads still depend on Cloudinary account restrictions. Provider-level quotas, allowed resources, asset metadata and orphan cleanup were not verified against a live account. The server relay checks do not cover direct transfers. A lost response after a successful remote write can still leave an unreferenced asset. In-memory draft state survives wizard navigation but does not persist through a full reload.
- Additional work remains for live authentication and storage, physical Android and iOS, real microphone blowing, video and song transfer, a true warm-cache profile, full audits across all games, themes, editing and sharing paths, QR scanning, and an end-to-end production-like ZIP download. No production services were exercised.

## Files

Backend changes cover requirements.txt, server.py and test_upload_nonblocking.py. Deployment changes cover render.yaml, both frontend lockfiles, public/index.html and the Android manifest. Frontend changes cover App.js, index.css, lib/auth.js, lib/photoQueue.js and its tests, lib/useVoiceDraft.js, offline/player.jsx, AuthPage, LandingPage, Dashboard, CreateEvent, CelebrationExperience, CakeCeremony, CakeStage, sculpture.js, cake.css, Entrance, entrance.css and ui/dialog.jsx. Browser checks live in frontend/scripts/celebration-smoke.cjs and celebration-benchmark.cjs. Evidence is stored beside this report.

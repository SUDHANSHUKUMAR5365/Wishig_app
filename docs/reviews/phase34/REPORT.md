# Celebration QR · Phases 3 and 4

Local review on Windows, January 1, 2027. Starting revision `7365089`. No remote push, deployment or production database activity.

[Open the review gallery](../../../output/phase34/index.html) · [Tested ZIP](../../../output/phase34/Browser.zip) · [Extracted player](../../../output/phase34/extracted/verified/index.html) · [WHAT](../../../frontend/public/guides/what.mp4) · [HOW](../../../frontend/public/guides/how.mp4) · [Cake](../../../output/phase34/cake.mp4)

The gallery and captures are local build artifacts under `output/phase34`. The tutorial MP4s, JPEG posters, English VTT captions and scripts live in the source tree. The showcase doubles as the recipient journey recording.

## What broke

Nine basic test archives initially succeeded. Replacing the remote player response with an HTTP 200 app shell reproduced a broken copy. The old downloader accepted HTML as JavaScript and created a ZIP that passed CRC checks but could not run. This establishes one reproducible failure mode. The cause of any specific deployed failure remains unconfirmed.

The download endpoint checks the active event and owner or signed guest grant, builds the package in temporary storage, then rechecks access and event changes before sending it. The exporter rejects empty, truncated, HTML and mixed-release assets. Build v2 supplies SHA-256 checksums. Independent player and artwork requests use four workers and separate staging files. The archive writer checks CRCs and emits the player, fonts, artwork, local media, a content manifest and extraction instructions. The browser checks MIME, length, ZIP boundaries and, for copies up to 64 MiB when available, the response digest. It offers cancellation, retry and a second save. Larger files still require browser blob storage. A proxy timeout or exhausted disk can still prevent export.

Guest copies may contain that guest's own wish. Owner exports omit other people's wishes. Downloaded files are private but unencrypted. Anyone with the folder can open it after online expiry. Offline input stays in the replay and is never sent back.

## Verification matrix

“Web” means the production-style local bundle with intercepted data and uploads. The ASGI tests exercised the actual export endpoint with synthetic storage. Browser download tests served those ZIP bytes through an intercepted HTTP request. Offline tests opened extracted files directly with networking disabled in new Chrome contexts, without API stubs.

| Feature | Previous behaviour | New behaviour | Web verification | Offline verification | Status and limit |
|---|---|---|---|---|---|
| ZIP integrity | A successful HTML fallback could enter a ZIP | Release validation, archive checks, actionable errors and retry | Owner and recipient saves, 403, HTML, truncation, digest mismatch, cancel and retry | Browser ZIP extracted and replayed | Passed locally. Live origin and proxy unverified |
| Eligibility | PIN, grant, rights and expiry gates | Existing gates plus narrower wish inclusion | Invalid PIN and grant rejected, guest toggle denied, owner allowed, expired owner denied | No credentials needed or packed | Unencrypted, irreversible after sharing |
| Story | Closely spaced rewards and messages | Greeting, optional welcome and voice, cake, play, wish, album, timeline, video, letter, surprise, replay | Full Polaroid walkthrough | Nine walkthroughs including replay | Completed with synthetic content. Chapter order is fixed |
| Albums | Direct gallery entry | Nine personalised covers, existing themed galleries, optional slideshow, captions and pace | Creator preview and Polaroid journey | All nine, 0/1/3/4/25 photo cases, long Hindi and emoji names at 320px | Touch gestures and native fullscreen on phones unverified |
| Pacing | Limited time control | 4, 7 or 10 seconds per loaded slide. Reading is user-controlled | Selector exercised | Quick, cinematic and relaxed copies opened | Transition speed outside the slideshow is unchanged |
| Games | Existing six activities | Same game order, accessible gift and match controls, local-only answer messaging | Balloon and wish submission | Balloon Pop, Lucky Gift Box, Catch the Cake, Cake Decoration, Memory Match and Birthday Quiz in sequence | No live answer sync tested |
| Media | Shared renderer and packaged originals | Shared chapters, local derivatives, captions, font files and video soundtrack restoration | Voice capture, video playback, custom colours and font | Voice and video played, no external requests | Device codecs, real cloud uploads and simultaneous soundtrack playback unverified |
| Cake | 3D stage with illustrated fallback | Early model and capability check, adaptive resolution and shadow budget | Chrome SwiftShader and disabled WebGL smoke tests | GPU path via SwiftShader, blow, cut and serve | Physical GPU and real microphone blowing unverified |
| Creator | Existing wizard and upload queue | Welcome, history, captions, pace, bounded separate sticker work | Reorder, remove, interrupted upload, retry, recording and publish with fixtures | Saved values rendered | No live draft migration or cloud publish tested |
| Controls | Inconsistent sizing | Shared action geometry, larger hit areas and glass surfaces | Ten widths, dashboard, QR, landing, settings, creator and guides | Phone-sized captures | Partial. No exhaustive audit of every modal, admin screen or state |
| Tutorials | No dedicated guided player | Settings → How to Create, WHAT and HOW, chapter links and captions | Playback, seek and caption cues checked. No axe violations on either guide main region | Separate from the exported gift | QR shown then opened by local URL. No camera scan or real account sign-in |
| Performance | Prior single-run figures in the polish review | Smaller rendering budget and bounded queue overlap | See benchmark notes | Direct-file functional checks | Hardware and network performance unverified |

## Checks and measurements

- Production web and single-file player builds completed. Frontend Jest passed 281 tests in eight suites. Python unittest passed 32 tests, including new HTML fallback and checksum mismatch cases. Targeted React ESLint and git whitespace checks passed. Browserslist reported outdated data and Gradle reported deprecations.
- Android offline debug manifest processing passed. APK assembly, physical Android and iOS devices, Safari and Firefox remain unverified.
- The first browser pass reproduced an icon sizing rule that squeezed Previous and Next when an SVG was followed by plain text. The fix scopes icon sizing to the explicit icon variant. The repeat audit measured 460 centred flex controls across 50 page and width combinations, with no measured offsets over two CSS pixels or horizontal document overflow. Small input targets remain. Guide tabs measured 44px high with no horizontal offset and a 0.625px text baseline offset. The play control stayed within 0.01px of the player centre. The 22/16px tab pair uses 6px padding and the 28/20px player pair uses 8px padding.
- Checked widths in CSS pixels were 320, 360, 375, 390, 412, 430, 768, 1024, 1440 and 1920. Measured rectangles are in [controls.json](../../../output/phase34/controls.json) and [alignment.json](../../../output/phase34/alignment.json).
- WHAT runs 80 seconds with 11 cues. HOW runs 152 seconds with 24 cues. The guide route is lazy and playback uses preload none. The main JavaScript file measured 633,597 bytes versus 633,475 in the prior report.
- The [image comparison](../../../output/phase34/pixel-differences.json) measures mean absolute RGB difference on a 0–255 scale after JPEG capture, without masking. It is a diagnostic for visual review. The 25 slots in the game fixture reuse three original images. Upload benchmarks exercise separate file slots.
- Chrome reported no external HTTP requests during direct-file runs. Owner, guest and Polaroid download test files match because the browser transport fixtures serve the same synthetic response for both roles. Real backend owner and guest authorisation and wish inclusion were exercised separately.
- The final web and offline builds repeated the main journey, game fixture, tutorial, cancellation and layout checks. The nine-theme suite, legacy cases and recorder walkthrough span successive builds. No production content was used.

## Benchmark results

Three sequential runs on the final build with Chrome, SwiftShader and a 390 × 844 viewport. Uploads used synthetic 2560 × 1440 JPEGs, 90 ms simulated signature latency, 140 ms storage and 100 ms sticker response delay. A local Playwright route served all bytes. No run used production data. Values include automation, browser copying and scheduling overhead. Other workstation load was uncontrolled. The prior column is the single after sample in the [earlier report](../polish/REPORT.md), so differences cannot be attributed solely to these changes. The previous report also lists the original 846 ms upload and 733 ms WebGL targets.

| Milliseconds | Prior | Run 1 | Run 2 | Run 3 | Median |
|---|---:|---:|---:|---:|---:|
| Navigation to load | 221 | 267 | 310 | 275 | 275 |
| Landing LCP | 492 | 1000 | 984 | 1024 | 1000 |
| Cake to first indexed WebGL draw | 767 | 2267 | 2200 | 2183 | 2200 |
| Four-photo preview element | 46 | 109 | 112 | 107 | 109 |
| Four-photo local decode | 136 | 300 | 308 | 290 | 300 |
| One photo complete | 501 | 1117 | 676 | 572 | 676 |
| Four photos complete | 1004 | 1337 | 1471 | 1342 | 1342 |
| Ten photos complete | 1622 | 2690 | 2282 | 2244 | 2282 |
| 25 photos complete | 3280 | 4672 | 4805 | 4763 | 4763 |

**Performance remains partial.** The medians missed both original targets. The new work overlaps sticker preparation with uploads, allows a fourth simultaneous original on higher-memory devices and checks WebGL at preload. These runs do not demonstrate a speedup. All photo batches decoded local previews, used a single scoped signature each and retained their original uploads. The draw metric observes the first indexed WebGL call, not physical screen presentation. Hardware FPS, field LCP, server latency and large cloud media remain unmeasured.

## Reproduction

Use a local checkout with Chrome, Playwright resolvable by Node, FFmpeg on PATH or in FFMPEG, Python with the backend requirements, Pillow and httpx, and the frontend dependencies. Run from the repository root. Use isolated test credentials for backend unit tests. The demo script sets its own local environment and mocks database and cloud file retrieval.

1. Run `npm.cmd ci --legacy-peer-deps` and `npm.cmd run build` inside frontend. The latter builds both releases.
2. Run `node frontend/scripts/demo-media.cjs`, then `./frontend/scripts/demo-audio.ps1` in Windows PowerShell. The voice is synthetic. A test tone demonstrates file selection and is excluded from the videos.
3. Run `python backend/demo_keepsake.py`. It checks permissions and writes synthetic archives and clean extractions. Earlier extractions are kept separately.
4. Run `node frontend/scripts/record-journey.cjs --all`, then the same command with `games`, `--online` and `--record` individually. Run `node frontend/scripts/record-creator.cjs`. Capture uses Chrome screencast frames and a touch ring. Both MP4s are silent, chapter-timed at 30 fps and encoded at 720 × 1280. Chrome supplied 405 × 720 source frames. Some frames repeat and the videos are upscaled.
5. Run `python frontend/scripts/render-guides.py` and rebuild to include the guides. Run scripts `check-guides.cjs`, `check-layout.cjs`, `check-legacy.cjs` and `check-download.cjs` with Node under frontend/scripts. Verify and extract Browser.zip with Python zipfile into output/phase34/extracted/verified. Set EXTRACTED to verified for one default record-journey run, then unset it. Repeat the default journey with the games argument to check the 25-photo game fixture.
6. Run `node frontend/scripts/celebration-benchmark.cjs output/phase34/bench9 path-to-synthetic.jpg` with a 2560 × 1440 test JPEG and repeat in separately numbered folders. Run `python frontend/scripts/evidence.py` to verify the archives and rebuild the gallery. Gallery captions may require the app player due to local-file text track restrictions.

## Deployment and rollback

Build the frontend with the intended backend URL. Stage the complete build including offline, scrapbook, fonts and guides together. Configure OFFLINE_BUILD_DIR on a co-located backend or OFFLINE_ASSET_ORIGIN with the matching trusted HTTPS frontend origin. Serve actual files before the SPA fallback. Preserve byte ranges for MP4 and video/mp4 and text/vtt MIME types. Use Python 3.11 or newer for hashlib.file_digest. Retain existing database, cloud, signing and CORS settings. Check export disk space, proxy request timeouts, maximum response sizes and host memory with large synthetic files before rollout. Test a staging download, compare the digest and open the extraction disconnected. Confirm both tutorial chapters seek correctly.

To roll back, restore the paired backend and frontend artifacts and configuration from revision 7365089, including that release's matching player and manifest. Purge stale static caches together. No destructive database steps are needed. Older code may ignore new optional story fields. Retain all user data and previously downloaded copies.

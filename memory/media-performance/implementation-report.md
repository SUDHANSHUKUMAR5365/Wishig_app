# Media performance and loading experience

## Findings

The event creator already requested signed Cloudinary parameters and uploaded media directly from the browser. The main photo bottleneck was sequential work: each photo upload finished before the next began, then the original file was sent again to the sticker endpoint, and the editor waited for that processing before making the uploaded photo available. File selection therefore did not translate to an immediately usable editor. The legacy backend multipart upload also buffered the whole file and called Cloudinary synchronously from an async route, which could block the FastAPI event loop.

The repository and code paths were inspected. A production authenticated account and representative media set were not available, so no before/after network timings, Render cold-start timings, per-device screenshots, or upload screen recording are claimed. The queue now records signature request time, transfer time when the browser supplies a final progress event, and response/processing time separately. The backend logs Cloudinary resource verification duration. These values must be collected with real sessions to complete the requested performance matrix.

## Changes

- Kept the existing signed browser-to-Cloudinary path and added signed format restrictions. Video signatures require Premium (or administrator) access.
- Added a per-file queue for photos, video, songs, and voice recordings, with up to three concurrent transfers and lower concurrency for constrained connections/devices. It preserves selection order, previews local photos immediately, exposes aggregate and per-file byte progress, and supports retry, cancel, and remove.
- Video files larger than 20 MiB use sequential 20 MiB Cloudinary chunks with a unique upload ID and byte ranges. No client-side video transcoding was added.
- Sticker preparation is a separate two-worker queue. Only its duplicate request is downscaled/orientation-corrected to WebP where the browser supports it; the retained upload is not recompressed. The editor receives the original Cloudinary URL immediately and falls back to the existing framed-photo presentation if sticker processing fails.
- Added Cloudinary thumbnail derivatives for editor previews and retained the existing responsive album delivery derivatives.
- New media references must be managed Cloudinary assets. Before event create/update, the backend verifies each new asset's Cloudinary ID, resource type, format, and byte limit, with up to five concurrent provider lookups. The existing photo count checks and 30-day cleanup remain in place. The legacy backend upload call now runs in a worker thread.
- Added 20 original animated vector sticker assets (SVG), a theme-aware lazy registry, 90 separate English/Hindi/Hinglish messages, optional tap reactions, reduced-motion behavior, loading retry/cancel states, and an animated experience for the celebration opening and offline download.

## Sticker assets

Each is an original SVG with distinct vector artwork and CSS motion. Sizes are raw file bytes.

| Animal | Bytes | Celebration | Bytes | Magical | Bytes |
|---|---:|---|---:|---|---:|
| teddy-gift.svg | 4,139 | birthday-cake.svg | 3,753 | moon-stars.svg | 3,392 |
| bunny-cloud.svg | 3,768 | walking-gift.svg | 3,500 | cloud-heart-rain.svg | 3,369 |
| panda-wrap.svg | 4,085 | balloons.svg | 3,497 | astronaut-stars.svg | 3,826 |
| penguin-photos.svg | 3,989 | sealed-envelope.svg | 3,477 | blooming-flower.svg | 3,722 |
| cat-cake.svg | 3,916 | polaroid-camera.svg | 3,722 | butterfly-message.svg | 3,660 |
| puppy-flowers.svg | 4,182 | opening-diary.svg | 3,579 | magic-wand.svg | 3,604 |
| hamster-wheel.svg | 3,967 |  |  |  |  |
| elephant-bubbles.svg | 3,944 |  |  |  |  |

Total sticker payload is 75,091 bytes. One selected SVG is requested per loading experience; the other 19 are not preloaded.

## Verification

- Frontend Jest: 4 suites, 273 tests passed.
- Backend portable celebration and sticker-bound tests: 3 passed.
- Python compilation passed for `server.py`, `celebration_storage.py`, and `photo_stickers.py`.
- Production frontend build and offline-player generation passed. Existing warnings remain for stale Browserslist data and missing source maps in the installed Capacitor Google Auth package.
- `git diff --check` passed.
- SVG artwork parsed as XML during asset generation.

## Limitations to close with real browser sessions

- Collect before/after timings and transfer bytes for the requested single, 4, 10, and 25 photo sets; image orientations/large assets; video, song, voice, mixed media; throttled/offline/retry cases; cold and warm caches; and supported mobile/desktop browsers. The implementation has instrumentation, but this report contains no fabricated results.
- Browser duration validation and duration caps have not been added; current enforced media limits are byte size, format, photo count, and Premium video authorization.
- Browser-side optimization of the retained photo before upload was intentionally not applied because it would replace the preserved original. The sticker-only derivative is optimized; upload speed gains for photos come from concurrent upload and avoiding the second original-file transfer.
- Loading experiences are wired to celebration opening and offline export. Existing operation-specific authentication, payment, QR generation, and publishing feedback remains in place and should be checked with the full regression matrix.
- Real Android/iOS/Desktop screenshots and animation recordings still require a browser/device session and an authenticated creator/celebration account.

## Changed paths

- Backend: `backend/server.py`
- Frontend screens: `frontend/src/pages/CreateEvent.jsx`, `frontend/src/pages/CelebrationExperience.jsx`, `frontend/src/components/CelebrationDownload.jsx`, `frontend/src/pages/PremiumPage.jsx`, `frontend/src/pages/ProfilePage.jsx`
- Upload queue: `frontend/src/lib/uploadMedia.js`, `frontend/src/hooks/useMediaUploadQueue.js`, `frontend/src/components/UploadQueuePanel.jsx`, `frontend/src/components/upload-queue.css`
- Loading system: `frontend/src/components/LoadingExperience.jsx`, `frontend/src/components/loading-experience.css`, `frontend/src/lib/loadingMessages.js`, `frontend/src/lib/loadingStickerRegistry.js`
- Art and generator: `frontend/public/loading/stickers/*.svg`, `frontend/scripts/generate-loading-stickers.py`
- Tests: `frontend/src/lib/uploadMedia.test.js`

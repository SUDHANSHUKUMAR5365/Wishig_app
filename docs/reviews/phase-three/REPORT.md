# Phase 3 · The celebration

[Compare the eight moments at 390 and 1440 px](compare.html) · [Watch the silent 16-second highlight recording](celebration.mp4)

Each theme keeps its original opening object. The camera follows the tap through a turning leaf, stage light, projector beam, rising envelope insert, camera flash, ribbon lift, slate wipe, rotating star dial or opening gallery light. The candle room stays dim through the gold name reveal. The slideshow frames photographs at their original proportions and carries the caption with the print.

## Checks

- The production frontend and standalone offline player built successfully. All 283 frontend and 32 backend unit tests passed.
- Playwright used synthetic event data in Chrome at 390 × 844 and 1440 × 920. Both journeys reached replay through the 3D cake, wish, album, history, video, signed note, surprise, thank-you submission and download dialog. The thank-you request was intercepted locally.
- The nine entrance animations had distinct computed animation names. A local audio fixture verified the fade-in, candle volume reduction and swell. The replay check confirmed that reduced motion removes the sky effects.
- Fresh Gift, Universe and Polaroid exports ran through replay from local files with network access disabled. The wider owner and recipient download matrix is documented in [Phase 1](../phase-one/REPORT.md).
- The comparison viewer decoded 32 screenshots. The edited recording omits waiting and some intermediate controls. The tests used desktop Chrome with emulated viewport sizes. Physical phone performance and the deployed Render release were not checked in this phase.

## Reproduction

From the repository root with Chrome, Playwright and the backend dependencies installed, build the frontend, run `python backend/demo_keepsake.py` for local test fixtures, then run `node frontend/scripts/check-signatures.cjs` and `node frontend/scripts/phase-three.cjs after`. The latter updates the after screenshots. Keep the original baseline for comparison.

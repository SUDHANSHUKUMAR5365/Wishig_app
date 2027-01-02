# Celebration QR · Phase 1

[Control table](controls.md) · [13-second recording](walkthrough.mp4) · [Android ZIP replay](android-replay.jpg)

## What changed

| Button | Page | Result | Cause | Fix |
|---|---|---|---|---|
| Settings | Public, signed-in and recipient routes | Panel opened at 390 and 1440 px | Settings depended on a signed-in route | Shared launcher and guest-safe guide panel. Account controls require sign-in. |
| Settings back link | How to Create | Guest returned to Settings | Destination redirected to login | Public settings with separate account controls |
| Return home | Unmatched URL | Opened home | No matching route | Added a 404 page with navigation and Settings |
| Play WHAT / HOW | Recipient | Caption cues loaded and playback advanced. Background audio paused and resumed. | Guides previously required leaving the recipient view | Keep the journey mounted, pause playing media and resume on close |
| Retry | Invitation | Recovered after a simulated HTTP 503 and 32-second delay | Transient errors lost the invitation | Retry the same URL and allow 60 seconds for startup |
| Back | Premium and Support | Direct entry returned to Settings | No previous app history on direct visits | Use Settings as a fallback |
| Open saved ZIP | Android Chrome | Saved ZIP reached the message | [Chrome denied the extracted file URL](android-file-denied.png) | Read local manifest and media with the installed player code. Archive scripts are ignored. |
| Download ZIP | Owner QR dialog and recipient finale | 18 browser downloads matched the server archives | Needed evidence across both roles, permission states and large files | Added byte comparisons, retry checks and offline playback tests |

## Evidence

| Width | Original guest Settings | Updated Settings | Panel | 404 before / after | Invitation before / after |
|---|---|---|---|---|---|
| 390 | [Login](before-390-settings.jpg) | [Settings](after-390-settings.jpg) | [Guide](after-390-panel.jpg) | [Before](before-390-missing.jpg) / [After](after-390-missing.jpg) | [Before](before-390-invitation.jpg) / [After](after-390-invitation.jpg) |
| 1440 | [Login](before-1440-settings.jpg) | [Settings](after-1440-settings.jpg) | [Guide](after-1440-panel.jpg) | [Before](before-1440-missing.jpg) / [After](after-1440-missing.jpg) | [Before](before-1440-invitation.jpg) / [After](after-1440-invitation.jpg) |

The baseline includes the existing recipient draft. The recording is silent. Audio playback was checked through the media elements.

- Production web and offline player builds completed. The web build reported CSS ordering warnings involving story, scrapbook and gift styles. Browserslist data is outdated.
- 283 frontend tests and 32 backend tests passed. Playwright checked 52 route, session and width combinations for Settings, including redirects. The separate inventory logged 331 observations including repeats and two disabled Previous buttons on the first creator step.
- Both widths exercised creation, photo ordering, upload, voice recording, PIN, games, theme and cake controls, publishing, QR and ZIP download with local fixtures. Additional checks covered profile save, ticket submission and expansion, all three download permission switches and all 26 chapter buttons.
- FastAPI generated and extracted separate owner and recipient archives for cinematic, diary, film, gift, letters, movie, museum, polaroid and universe. All 18 ran from local index.html in network-disabled Chrome through the cake, wish, photos, video, finale and replay. Tests checked a decoded photo, voice playback, a loaded font and no external HTTP requests. A separate games archive and 0, 1 and 4 photo fixtures passed.
- The largest archive was about 85 MB. The browser test used a local HTTP stream for this file to avoid the browser automation transport limit. Additional cases covered denied access, HTML in place of ZIP, truncation, mismatched checksum, cancellation, retry, expired links and disabled recipient access. The client checks archive structure and checks SHA-256 when supplied for files up to 64 MiB.
- The deployed frontend returned a JSON release manifest, JavaScript and CSS at the offline paths. Both player files matched the manifest hashes. This does not establish the private backend environment value or test a new production export. The updated guides require the matching frontend and backend releases.
- Android 14 emulator running Chrome tested [guide playback](android-guide.jpg), [download](android-download.jpg), checksum, extraction and local ZIP import through the message. In a browser, load the web app first. The importer accepts up to 160 MiB. Desktop extraction remains available for larger files. No physical device or installed APK test was performed.
- The existing MIT-licensed fflate dependency is now declared directly for ZIP reading. It has no React peer dependency. No CSP changes were needed.

## Scope and reproduction

The inventory covers visible controls in the sampled page states. Conditional controls, real third-party authentication, external sharing, payments and irreversible account changes were not exhaustively verified. Synthetic sessions and intercepted requests kept real user data untouched. No deployment was performed.

From the repository root, build the frontend first. With backend dependencies, FFmpeg, Chrome and Playwright available, set CHECK_BOTH_ROLES=1 and run python backend/demo_keepsake.py. Run frontend/scripts/phase-one.cjs after, audit-controls.cjs, check-panels.cjs, check-phase-one.cjs, check-saved.cjs, check-download.cjs and check-legacy.cjs with Node. For the offline matrix run record-journey.cjs --all with MATRIX=1. Add DOWNLOADS=1 for browser download comparisons. The large download fixture needs localhost port 3456. Run record-creator.cjs with CHECK_CREATOR set to 390 and 1440 separately. Android checks require an isolated emulator with Chrome debugging forwarded to port 9323.

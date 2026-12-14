# PIN success black-screen investigation

## Findings from the current code

- The backend `POST /api/events/{id}/open` checks the PIN with constant-time comparison and returns `{event, grant}` only after success. The incorrect-PIN response remains HTTP 403. No authentication checks were weakened.
- The frontend's entrance submits to that endpoint, then runs its existing theme opening motion and calls `onEnter` after the motion. The previous caller destructured the response without validating it; an empty/mismatched response could send the parent into an invalid render state.
- After authorization, the page enters the cake scene. That scene already has a WebGL error boundary, a 10-second fallback, and an illustrated cake fallback. Those behaviors remain unchanged.
- The celebration route itself had no error boundary. Any render exception outside the cake's nested boundary could replace the page with an empty React root, consistent with a black-screen symptom. The actual production exception has not been captured, so this is a confirmed recovery gap, not a confirmed cause of the reported incident.
- Commit `710d6c6` changed the entrance resource loading screen and retry handling, but did not change the PIN endpoint or entrance-to-cake transition. Code history alone does not identify the production failure.

## Changes in this investigation

- Validate entrance metadata and the successful PIN payload against the requested event ID before the UI transitions away from the PIN form.
- Add a route-level React error boundary with a retry and home action. It logs the component stack and error type only; it does not log the event, PIN, guest grant, or media URLs.
- Add regression tests for malformed/mismatched metadata and PIN payloads, and for the error boundary recovery view.

## Verification and remaining evidence

- Frontend Jest: 6 suites, 287 tests passed.
- Backend portable celebration and sticker-bound tests: 3 passed; Python compilation passed.
- Frontend production build and offline-player generation passed; only the existing Browserslist and Capacitor Google Auth source-map warnings remain.
- The provided Render site and backend were unreachable from the execution environment, and no test celebration URL/PIN was supplied. Therefore the correct-PIN production flow, console/Network traces, all nine theme/device permutations, screenshots, and recording have not been verified. The issue must not be marked resolved until a real protected celebration is tested in a browser.

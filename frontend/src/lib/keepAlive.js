const BACKEND = process.env.REACT_APP_BACKEND_URL;
const PING_URL = `${BACKEND}/api/ping`;
const PING_INTERVAL_MS = 10 * 60 * 1000; // 10 minutes
const WAKE_TIMEOUT_MS = 30 * 1000;        // 30 s max for wake-up check

let _intervalId = null;
let _wakePromise = null;

/**
 * Ping the backend once. Returns true if reachable.
 */
async function ping() {
  try {
    const res = await fetch(PING_URL, { method: 'GET', cache: 'no-store' });
    return res.ok;
  } catch {
    return false;
  }
}

/**
 * Wait for the backend to wake up (cold start).
 * Polls every 3 s for up to WAKE_TIMEOUT_MS.
 * Returns true when reachable, false on timeout.
 */
export async function waitForBackend() {
  if (_wakePromise) return _wakePromise;

  _wakePromise = (async () => {
    const deadline = Date.now() + WAKE_TIMEOUT_MS;
    while (Date.now() < deadline) {
      if (await ping()) {
        _wakePromise = null;
        return true;
      }
      await new Promise(r => setTimeout(r, 3000));
    }
    _wakePromise = null;
    return false;
  })();

  return _wakePromise;
}

/**
 * Start the background keep-alive pinger.
 * Safe to call multiple times — only one interval runs.
 */
export function startKeepAlive() {
  if (_intervalId) return;
  // Ping immediately on start so we detect cold start early
  ping();
  _intervalId = setInterval(ping, PING_INTERVAL_MS);
}

/**
 * Stop the background pinger (e.g. on logout).
 */
export function stopKeepAlive() {
  if (_intervalId) {
    clearInterval(_intervalId);
    _intervalId = null;
  }
}

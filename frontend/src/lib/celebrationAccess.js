/** Validate the backend's successful PIN response before ending the entrance. */
export function readAuthorizedCelebration(payload, expectedEventId) {
  const event = payload?.event;
  if (!event || typeof event !== 'object' || Array.isArray(event) || event.id !== expectedEventId) {
    throw new Error('The celebration response was incomplete. Please try again.');
  }
  return {
    event,
    grant: typeof payload.grant === 'string' ? payload.grant : null,
  };
}

/** Reject empty or mismatched public metadata instead of rendering an empty route. */
export function readEntranceMetadata(payload, expectedEventId) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload) || payload.id !== expectedEventId) {
    throw new Error('Celebration details could not be loaded. Please try again.');
  }
  return payload;
}

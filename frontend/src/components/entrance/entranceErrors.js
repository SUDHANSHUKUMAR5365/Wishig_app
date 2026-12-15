export function classifyEntranceError(error) {
  const status = error?.response?.status;
  if (status === 410) return 'expired';
  if (status === 429) return 'rate-limited';
  if (status === 403) return 'incorrect-pin';
  return 'unavailable';
}

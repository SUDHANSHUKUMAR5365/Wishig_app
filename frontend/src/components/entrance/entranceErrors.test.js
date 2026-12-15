import { classifyEntranceError } from './entranceErrors';

describe('classifyEntranceError', () => {
  it('distinguishes authorization and rate-limit responses', () => {
    expect(classifyEntranceError({ response: { status: 403 } })).toBe('incorrect-pin');
    expect(classifyEntranceError({ response: { status: 429 } })).toBe('rate-limited');
  });

  it('distinguishes expired celebrations from temporary failures', () => {
    expect(classifyEntranceError({ response: { status: 410 } })).toBe('expired');
    expect(classifyEntranceError({ code: 'ECONNABORTED' })).toBe('unavailable');
    expect(classifyEntranceError(new Error('offline'))).toBe('unavailable');
  });
});

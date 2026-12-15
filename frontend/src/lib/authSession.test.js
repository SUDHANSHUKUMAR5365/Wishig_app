import { isCurrentSessionUnauthorized } from './authSession';

describe('isCurrentSessionUnauthorized', () => {
  it('only expires the session whose bearer token received a 401', () => {
    expect(isCurrentSessionUnauthorized({
      response: { status: 401 }, config: { headers: { Authorization: 'Bearer current-token' } },
    }, 'current-token')).toBe(true);
  });

  it('does not log out for other statuses, guest requests, or a replaced token', () => {
    expect(isCurrentSessionUnauthorized({ response: { status: 403 }, config: { headers: { Authorization: 'Bearer token' } } }, 'token')).toBe(false);
    expect(isCurrentSessionUnauthorized({ response: { status: 401 }, config: { headers: {} } }, 'token')).toBe(false);
    expect(isCurrentSessionUnauthorized({ response: { status: 401 }, config: { headers: { Authorization: 'Bearer old-token' } } }, 'new-token')).toBe(false);
  });

  it('supports AxiosHeaders', () => {
    const headers = { get: name => name.toLowerCase() === 'authorization' ? 'Bearer token' : undefined };
    expect(isCurrentSessionUnauthorized({ response: { status: 401 }, config: { headers } }, 'token')).toBe(true);
  });
});

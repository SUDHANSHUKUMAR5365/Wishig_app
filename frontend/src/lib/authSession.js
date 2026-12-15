function authorizationHeader(error) {
  const headers = error?.config?.headers;
  if (typeof headers?.get === 'function') return headers.get('Authorization') || headers.get('authorization');
  return headers?.Authorization || headers?.authorization;
}

export function isCurrentSessionUnauthorized(error, currentToken) {
  return error?.response?.status === 401
    && !!currentToken
    && authorizationHeader(error) === `Bearer ${currentToken}`;
}

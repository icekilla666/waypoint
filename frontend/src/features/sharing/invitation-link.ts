export function readInvitationToken(hash: string) {
  return /^#[A-Za-z0-9_-]{43}$/.test(hash) ? hash.slice(1) : null;
}

export function invitationAuthHref(path: '/login' | '/register', hash: string) {
  const token = readInvitationToken(hash);
  return token ? `${path}?next=invite#${token}` : path;
}

export function authReturnPath(search: string, hash: string) {
  const token = readInvitationToken(hash);
  return new URLSearchParams(search).get('next') === 'invite' && token
    ? `/invite#${token}`
    : '/trips';
}

export function authSwitchHref(
  path: '/login' | '/register',
  search: string,
  hash: string,
) {
  return authReturnPath(search, hash) === '/trips'
    ? path
    : invitationAuthHref(path, hash);
}

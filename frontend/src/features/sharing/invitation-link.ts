export function readInvitationToken(hash: string) {
  return /^#[A-Za-z0-9_-]{43}$/.test(hash) ? hash.slice(1) : null;
}

export function invitationAuthHref(path: '/login' | '/register', hash: string) {
  const token = readInvitationToken(hash);
  return token ? `${path}?next=invite#${token}` : path;
}

export function authReturnPath(search: string, hash: string) {
  const next = new URLSearchParams(search).get('next');
  if (next === 'invite' && readInvitationToken(hash)) return '/invite' + hash;
  if (
    next === 'cities' ||
    next === 'trips' ||
    next === 'trips/new' ||
    next === 'favorites'
  )
    return '/' + next;
  if (
    next &&
    /^places\/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      next,
    )
  )
    return '/' + next;
  return '/';
}

export function authSwitchHref(
  path: '/login' | '/register',
  search: string,
  hash: string,
) {
  const destination = authReturnPath(search, hash);
  if (destination === '/') return path;
  if (destination.startsWith('/invite#')) return invitationAuthHref(path, hash);
  return path + '?next=' + destination.slice(1);
}

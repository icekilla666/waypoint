import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  authReturnPath,
  authSwitchHref,
  invitationAuthHref,
  readInvitationToken,
} from '../src/features/sharing/invitation-link.ts';

const token = 'a'.repeat(43);
const hash = `#${token}`;

test('токен приглашения остаётся во фрагменте и не попадает в параметры запроса', () => {
  const href = invitationAuthHref('/login', hash);
  const url = new URL(href, 'https://waypoint.example');
  assert.equal(url.pathname, '/login');
  assert.equal(url.search, '?next=invite');
  assert.equal(url.hash, hash);
  assert.ok(!url.search.includes(token));
  assert.equal(readInvitationToken(hash), token);
});

test('после входа и переключения форм сохраняется только допустимое приглашение', () => {
  assert.equal(authReturnPath('?next=invite', hash), `/invite${hash}`);
  assert.equal(
    authSwitchHref('/register', '?next=invite', hash),
    `/register?next=invite${hash}`,
  );
  assert.equal(
    authSwitchHref('/login', '?next=invite', hash),
    `/login?next=invite${hash}`,
  );
});

test('параметр возврата не допускает внешние адреса и произвольные пути', () => {
  for (const search of [
    '?next=https://other.example',
    '?next=//other.example',
    '?next=/invite',
    '?next=/profile',
    '',
  ]) {
    assert.equal(authReturnPath(search, hash), '/trips');
    assert.equal(authSwitchHref('/register', search, hash), '/register');
  }
});

test('повреждённые ссылки не переносятся между страницами входа', () => {
  for (const invalid of [
    '',
    '#short',
    `#${token}/other`,
    `#${token}?email=private`,
    '#<script>',
  ]) {
    assert.equal(readInvitationToken(invalid), null);
    assert.equal(authReturnPath('?next=invite', invalid), '/trips');
    assert.equal(invitationAuthHref('/login', invalid), '/login');
  }
});

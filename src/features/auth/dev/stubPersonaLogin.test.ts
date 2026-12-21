import assert from 'node:assert/strict';
import test from 'node:test';
import { personaKeyFromHostname, resolveStubEntraUrl, sortPersonas, type StubPersona } from './stubPersonaLogin.ts';

test('resolveStubEntraUrl is off outside the dev server and for non-loopback hosts', () => {
  assert.equal(resolveStubEntraUrl({ VITE_STUB_ENTRA_URL: 'http://127.0.0.1:8765' }), null);
  assert.equal(resolveStubEntraUrl({ DEV: false, VITE_STUB_ENTRA_URL: 'http://127.0.0.1:8765' }), null);
  assert.equal(resolveStubEntraUrl({ DEV: true }), null);
  assert.equal(resolveStubEntraUrl({ DEV: true, VITE_STUB_ENTRA_URL: 'https://login.example.com' }), null);
  assert.equal(resolveStubEntraUrl({ DEV: true, VITE_STUB_ENTRA_URL: 'not a url' }), null);
  assert.equal(resolveStubEntraUrl({ DEV: true, VITE_STUB_ENTRA_URL: 'http://127.0.0.1:8765/' }), 'http://127.0.0.1:8765');
  assert.equal(resolveStubEntraUrl({ DEV: true, VITE_STUB_ENTRA_URL: 'http://localhost:8765' }), 'http://localhost:8765');
});

test('personaKeyFromHostname reads <persona>.localhost only', () => {
  assert.equal(personaKeyFromHostname('olivia.localhost'), 'olivia');
  assert.equal(personaKeyFromHostname('Paul.localhost'), 'paul');
  assert.equal(personaKeyFromHostname('localhost'), null);
  assert.equal(personaKeyFromHostname('olivia.example.com'), null);
});

test('sortPersonas puts usable personas first, then by role', () => {
  const p = (key: string, labs_role: string, active = true): StubPersona => ({
    key, name: key, username: `stub.${key}`, labs_role, backend: 'workspace_a', bound: true, active,
  });
  const sorted = sortPersonas([p('alice', 'member'), p('ivy', 'member', false), p('paul', 'admin'), p('olivia', 'coord')]);
  assert.deepEqual(sorted.map((x) => x.key), ['paul', 'olivia', 'alice', 'ivy']);
});

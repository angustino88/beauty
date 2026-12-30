import assert from 'node:assert/strict';
import test from 'node:test';
import {
  readMsalEnv,
  resolveChatbotHttpUrl,
  resolveChatbotWsUrl,
  resolveHelpUrl,
  resolveTelemetryEndpoint,
} from './env.ts';

test('readMsalEnv reports missing keys and never produces an /undefined authority', () => {
  const missing = readMsalEnv({});
  assert.equal(missing.isConfigured, false);
  assert.deepEqual(missing.missingKeys, ['VITE_CLIENT_ID', 'VITE_TENANT_ID', 'VITE_REDIRECT_URI']);
  assert.equal(missing.authority, 'https://login.microsoftonline.com/common');

  const valid = readMsalEnv({
    VITE_CLIENT_ID: 'client-123',
    VITE_TENANT_ID: 'tenant-456',
    VITE_REDIRECT_URI: 'https://labmango.example/about',
  });
  assert.equal(valid.isConfigured, true);
  assert.deepEqual(valid.missingKeys, []);
  assert.equal(valid.authority, 'https://login.microsoftonline.com/tenant-456');
  assert.equal(valid.redirectUri, 'https://labmango.example/about');
});

test('resolveChatbotHttpUrl is the address next to the WebSocket one', () => {
  assert.equal(resolveChatbotHttpUrl({}), null);
  assert.equal(resolveChatbotHttpUrl({ VITE_WS_URL_CHATBOT: 'wss://chat.example.com/ws/' }), 'https://chat.example.com');
  assert.equal(resolveChatbotHttpUrl({ VITE_WS_URL_CHATBOT: 'ws://localhost:1305/ws' }), 'http://localhost:1305');
  assert.equal(resolveChatbotHttpUrl({ VITE_WS_URL_CHATBOT: 'wss://example.com/chat/ws' }), 'https://example.com/chat');
});

test('resolveChatbotWsUrl returns null when unset or invalid and trims trailing slash', () => {
  assert.equal(resolveChatbotWsUrl({}), null);
  assert.equal(resolveChatbotWsUrl({ VITE_WS_URL_CHATBOT: '' }), null);
  assert.equal(resolveChatbotWsUrl({ VITE_WS_URL_CHATBOT: 'https://not-ws.example' }), null);
  assert.equal(
    resolveChatbotWsUrl({ VITE_WS_URL_CHATBOT: 'wss://chat.labmango.internal/' }),
    'wss://chat.labmango.internal/booking',
  );
  assert.equal(
    resolveChatbotWsUrl({ VITE_WS_URL_CHATBOT: 'ws://localhost:8001' }),
    'ws://localhost:8001/booking',
  );
});

test('resolveHelpUrl accepts only http(s) URLs and returns null otherwise', () => {
  assert.equal(resolveHelpUrl({}), null);
  assert.equal(resolveHelpUrl({ VITE_HELP_URL: 'javascript:alert(1)' }), null);
  assert.equal(
    resolveHelpUrl({ VITE_HELP_URL: 'https://docs.labmango.internal/access' }),
    'https://docs.labmango.internal/access',
  );
});

test('resolveTelemetryEndpoint accepts relative paths or http(s) URLs, rejecting protocol-relative URLs', () => {
  assert.equal(resolveTelemetryEndpoint({}), null);
  assert.equal(resolveTelemetryEndpoint({ VITE_TELEMETRY_ENDPOINT: '//evil.example/log' }), null);
  assert.equal(resolveTelemetryEndpoint({ VITE_TELEMETRY_ENDPOINT: '/api/telemetry/client' }), '/api/telemetry/client');
  assert.equal(
    resolveTelemetryEndpoint({ VITE_TELEMETRY_ENDPOINT: 'https://telemetry.labmango.internal/ingest' }),
    'https://telemetry.labmango.internal/ingest',
  );
});

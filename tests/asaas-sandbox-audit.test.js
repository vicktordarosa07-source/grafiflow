import test from 'node:test';
import assert from 'node:assert/strict';
import { GET as auditGet, POST as auditPost } from '../api/asaas/sandbox-audit.js';

const envValues = {
  GRAFIFLOW_BILLING_ENABLED: 'true',
  GRAFIFLOW_SUPABASE_URL: 'https://project-test.supabase.co',
  GRAFIFLOW_SUPABASE_ANON_KEY: 'public-test-key',
  GRAFIFLOW_SUPABASE_SECRET_KEY: 'server-only-test-key',
  ASAAS_API_KEY: 'asaas-test-api-key',
  ASAAS_WEBHOOK_AUTH_TOKEN: 'webhook-token-that-is-longer-than-32-characters',
  ASAAS_ENVIRONMENT: 'sandbox',
  GRAFIFLOW_APP_URL: 'https://metriflux.com.br',
  VERCEL_AUTOMATION_BYPASS_SECRET: 'audit-bypass-secret-that-is-long-enough',
  VERCEL_ENV: 'preview',
  VERCEL_GIT_COMMIT_REF: 'asaas-sandbox',
};
const envKeys = Object.keys(envValues);

async function withAuditEnvironment(fetcher, callback, overrides = {}) {
  const previous = new Map(envKeys.map((key) => [key, process.env[key]]));
  const savedFetch = globalThis.fetch;
  for (const key of envKeys) process.env[key] = overrides[key] ?? envValues[key];
  globalThis.fetch = fetcher;
  try {
    return await callback();
  } finally {
    globalThis.fetch = savedFetch;
    for (const key of envKeys) {
      if (previous.get(key) === undefined) delete process.env[key];
      else process.env[key] = previous.get(key);
    }
  }
}

function sandboxWebhook(overrides = {}) {
  return {
    id: 'wh_sandbox_123',
    name: 'grafiflow',
    url: 'https://grafiflow-git-asaas-sandbox-vicktordarosa07-9684s-projects.vercel.app/api/asaas/webhook?x-vercel-protection-bypass=do-not-return-this',
    enabled: true,
    interrupted: true,
    authToken: envValues.ASAAS_WEBHOOK_AUTH_TOKEN,
    events: ['PAYMENT_CONFIRMED', 'SUBSCRIPTION_CREATED'],
    ...overrides,
  };
}

function apiResponse(data) {
  return new Response(JSON.stringify(data), { status: 200, headers: { 'content-type': 'application/json' } });
}

function auditRequest(method = 'GET', body) {
  return new Request('https://preview.test/api/asaas/sandbox-audit', {
    method,
    headers: {
      'content-type': 'application/json',
      'x-metriflux-audit-token': envValues.VERCEL_AUTOMATION_BYPASS_SECRET,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
}

test('sandbox audit is unavailable outside the Preview branch', async () => {
  let fetchCount = 0;
  await withAuditEnvironment(async () => {
    fetchCount += 1;
    return apiResponse({ data: [] });
  }, async () => {
    process.env.VERCEL_ENV = 'production';
    const response = await auditGet(auditRequest());
    assert.equal(response.status, 404);
    assert.equal(fetchCount, 0);
  });
});

test('sandbox audit actions reject requests without the automation token', async () => {
  let fetchCount = 0;
  await withAuditEnvironment(async () => {
    fetchCount += 1;
    return apiResponse({ data: [] });
  }, async () => {
    const response = await auditPost(new Request('https://preview.test/api/asaas/sandbox-audit', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'reactivate' }),
    }));
    assert.equal(response.status, 401);
    assert.equal(fetchCount, 0);
  });
});

test('sandbox audit returns webhook status without the bypass or auth token', async () => {
  await withAuditEnvironment(async (url, options = {}) => {
    if (String(url).includes('/webhooks?limit=100')) return apiResponse({ data: [sandboxWebhook()] });
    if (options.method === 'GET') return new Response('', { status: 405 });
    throw new Error(`Unexpected request: ${String(url)}`);
  }, async () => {
    const response = await auditGet(auditRequest());
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.equal(body.webhook.interrupted, true);
    assert.equal(body.webhook.hasProtectionBypass, true);
    assert.equal(body.webhook.authTokenMatchesPreview, true);
    assert.equal(body.webhook.host, 'grafiflow-git-asaas-sandbox-vicktordarosa07-9684s-projects.vercel.app');
    assert.equal(body.webhook.path, '/api/asaas/webhook');
    assert.equal(body.webhook.callback.reachable, true);
    assert.equal(body.webhook.callback.httpStatus, 405);
    assert.equal(body.expectedCallback.reachable, true);
    assert.equal(body.automationBypassAvailable, true);
    assert.doesNotMatch(JSON.stringify(body), /do-not-return-this|webhook-token-that-is-longer/);
  });
});

test('reactivation changes only the matching grafiflow Sandbox webhook and rechecks state', async () => {
  const calls = [];
  let current = sandboxWebhook();
  await withAuditEnvironment(async (url, options = {}) => {
    const address = String(url);
    const path = new URL(address).pathname;
    calls.push({ url: address, method: options.method || 'GET', body: options.body ? JSON.parse(options.body) : null });
    if (address.includes('/webhooks?limit=100')) return apiResponse({ data: [current, sandboxWebhook({ id: 'wh_other', name: 'other', interrupted: false })] });
    if (path === '/api/asaas/webhook' && (options.method || 'GET') === 'GET') return new Response('', { status: 405 });
    if (path.endsWith('/webhooks/wh_sandbox_123')) {
      current = { ...current, ...JSON.parse(options.body) };
      return apiResponse(current);
    }
    throw new Error(`Unexpected request: ${String(url)}`);
  }, async () => {
    const request = auditRequest('POST', { action: 'reactivate' });
    const response = await auditPost(request);
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.equal(body.reactivated, true);
    assert.equal(body.verified, true);
    assert.equal(calls.length, 5);
    assert.equal(calls[2].method, 'PUT');
    assert.deepEqual(calls[2].body, {
      url: 'https://grafiflow-git-asaas-sandbox-vicktordarosa07-9684s-projects.vercel.app/api/asaas/webhook?x-vercel-protection-bypass=audit-bypass-secret-that-is-long-enough',
      authToken: envValues.ASAAS_WEBHOOK_AUTH_TOKEN,
      enabled: true,
      interrupted: false,
    });
    assert.equal(current.name, 'grafiflow');
    assert.equal(current.interrupted, false);
  });
});

test('reactivation synchronizes the webhook token with Preview before resuming the queue', async () => {
  let updateCount = 0;
  let current = sandboxWebhook({ authToken: 'different-token' });
  await withAuditEnvironment(async (url, options = {}) => {
    const address = String(url);
    const path = new URL(address).pathname;
    if (address.includes('/webhooks?limit=100')) return apiResponse({ data: [current] });
    if (path === '/api/asaas/webhook' && (options.method || 'GET') === 'GET') return new Response('', { status: 405 });
    if (path.endsWith('/webhooks/wh_sandbox_123') && options.method === 'PUT') {
      updateCount += 1;
      current = { ...current, ...JSON.parse(options.body) };
      return apiResponse(current);
    }
    throw new Error(`Unexpected request: ${String(url)}`);
  }, async () => {
    const request = auditRequest('POST', { action: 'reactivate' });
    const response = await auditPost(request);
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.equal(body.verified, true);
    assert.equal(updateCount, 1);
    assert.equal(current.authToken, envValues.ASAAS_WEBHOOK_AUTH_TOKEN);
    assert.equal(current.interrupted, false);
  });
});

test('synthetic Sandbox delivery authenticates, reaches the callback, and persists without creating a checkout', async () => {
  const calls = [];
  let generatedEvent;
  const current = sandboxWebhook({
    interrupted: false,
    url: 'https://grafiflow-git-asaas-sandbox-vicktordarosa07-9684s-projects.vercel.app/api/asaas/webhook?x-vercel-protection-bypass=audit-bypass-secret-that-is-long-enough',
  });
  await withAuditEnvironment(async (url, options = {}) => {
    const address = String(url);
    const path = new URL(address).pathname;
    calls.push({ address, method: options.method || 'GET' });
    if (address.includes('/webhooks?limit=100')) return apiResponse({ data: [current] });
    if (path === '/api/asaas/webhook' && (options.method || 'GET') === 'GET') return new Response('', { status: 405 });
    if (path === '/api/asaas/webhook' && options.method === 'POST') {
      generatedEvent = JSON.parse(options.body);
      assert.equal(options.headers['asaas-access-token'], envValues.ASAAS_WEBHOOK_AUTH_TOKEN);
      return new Response(JSON.stringify({ received: true }), { status: 200 });
    }
    if (address.includes('/rest/v1/asaas_webhook_events?')) {
      return apiResponse([{ processed_at: '2026-11-29T12:00:00Z', event_type: generatedEvent.event }]);
    }
    throw new Error(`Unexpected request: ${address}`);
  }, async () => {
    const request = auditRequest('POST', { action: 'test_delivery' });
    const response = await auditPost(request);
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.equal(body.testEventSent, true);
    assert.equal(body.noCheckoutCreated, true);
    assert.equal(body.endpointHttpStatus, 200);
    assert.equal(body.eventPersisted, true);
    assert.equal(body.eventProcessed, true);
    assert.equal(generatedEvent.event, 'CHECKOUT_CREATED');
    assert.match(generatedEvent.externalReference, /^audit-/);
    assert.equal(calls.length, 4);
  });
});

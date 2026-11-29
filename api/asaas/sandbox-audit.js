import { randomUUID, timingSafeEqual } from 'node:crypto';
import {
  billingConfig,
  callAsaas,
  errorResponse,
  HttpError,
  jsonResponse,
  setRequestDeadline,
  supabaseRequest,
} from '../../server/asaas-billing.js';

const SANDBOX_WEBHOOK_HOST = 'grafiflow-git-asaas-sandbox-vicktordarosa07-9684s-projects.vercel.app';

function isSandboxPreview() {
  return String(process.env.VERCEL_ENV || '').toLowerCase() === 'preview'
    && String(process.env.VERCEL_GIT_COMMIT_REF || '').toLowerCase() === 'asaas-sandbox'
    && String(process.env.ASAAS_ENVIRONMENT || '').toLowerCase() === 'sandbox';
}

function tokenMatches(received, expected) {
  const receivedBuffer = Buffer.from(String(received || ''), 'utf8');
  const expectedBuffer = Buffer.from(String(expected || ''), 'utf8');
  return receivedBuffer.length === expectedBuffer.length && timingSafeEqual(receivedBuffer, expectedBuffer);
}

function sanitizedWebhook(webhook, config) {
  let url = null;
  let query = null;
  try {
    url = new URL(webhook?.url || '');
    query = new URLSearchParams(url.search);
  } catch { /* URL validation is reported as false below. */ }

  const host = url?.hostname || null;
  const path = url?.pathname || null;
  const hasProtectionBypass = Boolean(query?.get('x-vercel-protection-bypass'));
  const authTokenMatchesPreview = typeof webhook?.authToken === 'string' && webhook.authToken.length > 0
    ? tokenMatches(webhook.authToken, config.asaasWebhookToken)
    : null;
  const isExpectedPreviewEndpoint = Boolean(
    url?.protocol === 'https:'
    && host?.endsWith('.vercel.app')
    && host.toLowerCase().includes('asaas-sandbox')
    && path === '/api/asaas/webhook',
  );

  return {
    name: String(webhook?.name || ''),
    enabled: webhook?.enabled === true,
    interrupted: webhook?.interrupted === true,
    host,
    path,
    hasProtectionBypass,
    isExpectedPreviewEndpoint,
    authTokenMatchesPreview,
    eventCount: Array.isArray(webhook?.events) ? webhook.events.length : 0,
    events: Array.isArray(webhook?.events) ? webhook.events.map((event) => String(event)) : [],
  };
}

async function findGrafiflowWebhook(config) {
  const response = await callAsaas('/webhooks?limit=100', { config });
  const webhooks = Array.isArray(response?.data) ? response.data : [];
  return webhooks.find((webhook) => String(webhook?.name || '').toLowerCase() === 'grafiflow') || null;
}

async function checkCallback(webhook, status) {
  if (!status.isExpectedPreviewEndpoint || !status.hasProtectionBypass) {
    return { reachable: false, httpStatus: null, expectedMethodResponse: false };
  }
  return checkCallbackUrl(webhook.url);
}

async function checkCallbackUrl(url) {
  try {
    const response = await fetch(url, {
      method: 'GET',
      redirect: 'manual',
      signal: AbortSignal.timeout(8000),
    });
    return {
      reachable: response.status === 405,
      httpStatus: response.status,
      expectedMethodResponse: response.status === 405,
    };
  } catch {
    return { reachable: false, httpStatus: null, expectedMethodResponse: false };
  }
}

function expectedSandboxWebhookUrl(webhook, config) {
  let existingUrl;
  let appUrl;
  try { existingUrl = new URL(webhook?.url || ''); } catch { existingUrl = null; }
  try { appUrl = new URL(config.appUrl); } catch { appUrl = null; }
  const bypassSecret = String(
    process.env.VERCEL_AUTOMATION_BYPASS_SECRET
      || existingUrl?.searchParams.get('x-vercel-protection-bypass')
      || appUrl?.searchParams.get('x-vercel-protection-bypass')
      || '',
  );
  if (!bypassSecret) return null;
  const url = new URL(`https://${SANDBOX_WEBHOOK_HOST}/api/asaas/webhook`);
  url.searchParams.set('x-vercel-protection-bypass', bypassSecret);
  return url.toString();
}

function requireSandboxPreview() {
  if (!isSandboxPreview()) throw new HttpError(404, 'Não encontrado.');
}

function requireAuditAuthorization(request) {
  const expected = process.env.VERCEL_AUTOMATION_BYPASS_SECRET;
  const received = request?.headers?.get('x-metriflux-audit-token');
  if (!expected || !tokenMatches(received, expected)) throw new HttpError(401, 'Não autorizado.');
}

export async function GET(request) {
  try {
    requireSandboxPreview();
    requireAuditAuthorization(request);
    const config = billingConfig();
    setRequestDeadline(config);
    const webhook = await findGrafiflowWebhook(config);
    const status = webhook ? sanitizedWebhook(webhook, config) : null;
    const expectedUrl = webhook ? expectedSandboxWebhookUrl(webhook, config) : null;
    const expectedUrlCheck = expectedUrl ? await checkCallbackUrl(expectedUrl) : null;
    return jsonResponse({
      environment: 'sandbox',
      webhookFound: Boolean(webhook),
      automationBypassAvailable: Boolean(process.env.VERCEL_AUTOMATION_BYPASS_SECRET),
      expectedCallback: expectedUrlCheck ? {
        host: SANDBOX_WEBHOOK_HOST,
        path: '/api/asaas/webhook',
        ...expectedUrlCheck,
      } : null,
      webhook: status ? { ...status, callback: await checkCallback(webhook, status) } : null,
    });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request) {
  try {
    requireSandboxPreview();
    requireAuditAuthorization(request);
    const config = billingConfig();
    setRequestDeadline(config);
    let body;
    try { body = await request.json(); } catch { throw new HttpError(400, 'Solicitação inválida.'); }
    if (!['reactivate', 'test_delivery'].includes(body?.action)) throw new HttpError(400, 'Ação inválida.');

    const webhook = await findGrafiflowWebhook(config);
    if (!webhook?.id) throw new HttpError(404, 'Webhook grafiflow não encontrado no Sandbox.');
    const status = sanitizedWebhook(webhook, config);
    const desiredUrl = expectedSandboxWebhookUrl(webhook, config);
    if (!desiredUrl) {
      throw new HttpError(409, 'Não há segredo de bypass disponível para acessar o Preview Sandbox. Nenhuma alteração foi feita.');
    }
    const desiredCallback = await checkCallbackUrl(desiredUrl);
    if (!desiredCallback.reachable) {
      throw new HttpError(409, 'O bypass não abriu o endpoint do Preview Sandbox. A fila não foi alterada.');
    }
    if (body.action === 'reactivate') {
      if (status.enabled && !status.interrupted && status.authTokenMatchesPreview === true && webhook.url === desiredUrl) {
        return jsonResponse({ reactivated: false, webhook: { ...status, callback: desiredCallback } });
      }

      await callAsaas(`/webhooks/${encodeURIComponent(webhook.id)}`, {
        config,
        method: 'PUT',
        body: {
          url: desiredUrl,
          authToken: config.asaasWebhookToken,
          enabled: true,
          interrupted: false,
        },
      });

      const updated = await findGrafiflowWebhook(config);
      const updatedStatus = updated ? sanitizedWebhook(updated, config) : null;
      const updatedCallback = updated ? await checkCallback(updated, updatedStatus) : null;
      return jsonResponse({
        reactivated: true,
        webhook: updatedStatus ? { ...updatedStatus, callback: updatedCallback } : null,
        bypassUrlUpdated: true,
        authTokenConfigured: true,
        verified: Boolean(updatedStatus?.enabled && !updatedStatus.interrupted && updatedStatus.isExpectedPreviewEndpoint && updatedCallback?.reachable),
      });
    }

    if (!status.enabled || status.interrupted || webhook.url !== desiredUrl) {
      throw new HttpError(409, 'Ative a fila antes do teste. Nenhuma cobrança ou checkout foi criado.');
    }
    const eventId = `metriflux-sandbox-audit-${randomUUID()}`;
    const payload = {
      id: eventId,
      event: 'CHECKOUT_CREATED',
      dateCreated: new Date().toISOString(),
      externalReference: `audit-${randomUUID()}`,
    };
    const delivery = await fetch(webhook.url, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'asaas-access-token': config.asaasWebhookToken,
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(15000),
    });
    if (delivery.status !== 200) throw new HttpError(502, 'O endpoint do webhook não aceitou o evento sintético de Sandbox.');
    const query = new URLSearchParams({
      select: 'processed_at,event_type',
      provider_event_id: `eq.${eventId}`,
      limit: '1',
    });
    const rows = await supabaseRequest(`/rest/v1/asaas_webhook_events?${query}`, { config });
    const savedEvent = Array.isArray(rows) ? rows[0] : null;
    return jsonResponse({
      testEventSent: true,
      noCheckoutCreated: true,
      endpointHttpStatus: delivery.status,
      eventPersisted: Boolean(savedEvent),
      eventProcessed: Boolean(savedEvent?.processed_at),
      eventType: savedEvent?.event_type || null,
      eventId,
    });
  } catch (error) {
    return errorResponse(error);
  }
}

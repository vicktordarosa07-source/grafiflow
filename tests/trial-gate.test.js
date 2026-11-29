import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const app = await readFile(new URL('../dist/app.js', import.meta.url), 'utf8');
const html = await readFile(new URL('../dist/index.html', import.meta.url), 'utf8');

test('first access presents an explicit start-trial action and explains when the 15 days begin', () => {
  assert.match(html, /id="billing-start-trial-button"[^>]*>Começar teste grátis<\/button>/);
  assert.match(html, /O teste começa quando você clicar/);
  assert.match(html, /Não há cobrança durante o teste/);
});

test('trial activation is requested only from the explicit button action and is persisted by the RPC', () => {
  assert.ok(app.includes("if (id === 'billing-start-trial-button') void startGrafiflowTrial()"));
  assert.ok(app.includes("'/rest/v1/rpc/start_grafiflow_plan_trial'"));
  assert.ok(app.includes('body: { p_workspace_id: cloudWorkspaceId, p_plan_code: planCode }'));
  assert.ok(app.includes('applyBillingEntitlement(entitlement, billingHistory)'));
});

test('trial-gate keeps the calculator inert until the server says access is allowed', () => {
  assert.ok(app.includes('appShell.inert = isBillingEnabled() && !accessAllowed'));
  assert.ok(app.includes('gate.hidden = !isBillingEnabled() || accessAllowed'));
  assert.ok(app.includes("state: 'trial_expired', access_allowed: false"));
});

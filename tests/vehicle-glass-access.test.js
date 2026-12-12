import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const app = await readFile(new URL('../dist/app.js', import.meta.url), 'utf8');
const css = await readFile(new URL('../dist/styles.css', import.meta.url), 'utf8');
const html = await readFile(new URL('../dist/index.html', import.meta.url), 'utf8');
const migration = await readFile(new URL('../supabase/migrations/20261211000000_vehicle_glass_hprvisual_only.sql', import.meta.url), 'utf8');

test('menu e recursos DEV de vidros usam somente o e-mail DEV confirmado', () => {
  assert.match(app, /String\(cloudSession\?\.user\?\.email \|\| ''\)\.trim\(\)\.toLocaleLowerCase\('en-US'\) === 'hprvisual@gmail\.com'/);
  assert.match(app, /function hasVehicleGlassDevAccess\(\)\s*\{\s*return hasMetrifluxDevAccess\(\);\s*\}/);
  assert.match(app, /function canCurateVehicleGlass\(\)\s*\{\s*return hasVehicleGlassDevAccess\(\) && vehicleGlassCuratorAccess;\s*\}/);
  assert.match(app, /if \(viewId === 'vehicle-glass-view' && !hasVehicleGlassDevAccess\(\)\)/);
});

test('menu de vidros escondido respeita hidden apesar do display flex de nav-item', () => {
  assert.match(html, /data-view="vehicle-glass-view"[^>]*hidden/);
  assert.match(css, /\.nav-item\[hidden\]\s*\{\s*display:\s*none\s*!important;\s*\}/);
});

test('endpoints de consulta, escrita, exclusão e revisão rejeitam qualquer outra conta', () => {
  assert.match(migration, /lower\(u\.email\) = 'hprvisual@gmail\.com'[\s\S]*u\.email_confirmed_at is not null/);
  for (const endpoint of [
    'public.can_curate_vehicle_glass',
    'public.list_vehicle_glass_records',
    'public.save_vehicle_glass_contribution',
    'public.delete_vehicle_glass_contribution',
    'public.review_vehicle_glass_contribution',
  ]) {
    const start = migration.indexOf(`function ${endpoint}(`);
    assert.notEqual(start, -1, `${endpoint} deve ser definido na migration`);
    const functionBody = migration.slice(start, migration.indexOf('$$;', start) + 3);
    assert.ok(functionBody.includes('private.metriflux_vehicle_glass_dev_access()'), `${endpoint} deve exigir o helper DEV`);
  }
});

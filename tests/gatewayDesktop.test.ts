import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildDesktopMissionPayload,
  createDesktopGatewayClient,
  DesktopEventOutbox,
  MemoryOutboxStorage,
} from '../packages/core/src/index.ts';

test('PR-4 Desktop Gateway client: sourceApp desktop, Idempotency-Key y sin campos de confianza del cliente', async () => {
  const payload = buildDesktopMissionPayload({
    prompt: '  Analiza mis clips de VALORANT  ',
    game: 'valorant',
    targetAgent: 'creator',
  });
  assert.equal(payload.sourceApp, 'desktop');
  assert.equal(payload.prompt, 'Analiza mis clips de VALORANT');
  assert.equal('userRole' in payload, false);
  assert.equal('tenantId' in payload, false);

  const calls: Array<{ url: string; auth: string | null; idem: string | null }> = [];
  const client = createDesktopGatewayClient({
    baseUrl: 'https://preview.vants.local/gateway',
    getToken: () => 'preview-pc-token',
    fetchImpl: (async (url: string, init?: RequestInit) => {
      const h = new Headers(init?.headers);
      calls.push({ url: String(url), auth: h.get('authorization'), idem: h.get('idempotency-key') });
      return new Response(JSON.stringify({ missionId: 'msn_pc_1', status: 'queued', traceId: 'tr_pc_1' }), {
        status: 202,
      });
    }) as typeof fetch,
  });

  const res = await client.createMission({ prompt: 'Prepara montaje 9:16', game: 'cs2' });
  assert.equal(res.missionId, 'msn_pc_1');
  assert.equal(calls[0].url, 'https://preview.vants.local/gateway/api/v1/missions');
  assert.equal(calls[0].auth, 'Bearer preview-pc-token');
  assert.ok(calls[0].idem && calls[0].idem.startsWith('pc_'));
});

test('PR-4 DesktopEventOutbox: envelope gateway-event-v1, deduplicación y reintento ante fallo', async () => {
  const outbox = new DesktopEventOutbox(new MemoryOutboxStorage(), 50);

  const e1 = outbox.enqueue({
    eventName: 'anticheat.passed',
    tenantId: 'tenant_preview_alpha',
    entityType: 'shield',
    entityId: 'VANTS-SHIELD-ABC123',
    payload: { vanguard_on: true, faceit_ac_on: true },
    eventId: 'evt_pc_shield_0001',
  });
  // Duplicado no se añade dos veces
  outbox.enqueue({
    eventName: 'anticheat.passed',
    tenantId: 'tenant_preview_alpha',
    entityType: 'shield',
    entityId: 'VANTS-SHIELD-ABC123',
    payload: { vanguard_on: true },
    eventId: 'evt_pc_shield_0001',
  });
  outbox.enqueue({
    eventName: 'clip.highlights_ready',
    tenantId: 'tenant_preview_alpha',
    entityType: 'clip',
    entityId: 'clip_001',
    payload: { game: 'valorant', durationSec: 28 },
    eventId: 'evt_pc_clip_0002',
  });

  assert.equal(e1.producer, 'vants-desktop');
  assert.equal(e1.schema_version, 1);
  assert.equal(outbox.pending().length, 2);

  // Primer flush: entrega el primero y falla el segundo -> queda 1 pendiente
  const r1 = await outbox.flush(async (ev) => ev.event_id === 'evt_pc_shield_0001');
  assert.deepEqual(r1, { delivered: 1, remaining: 1 });
  assert.equal(outbox.pending()[0].event_id, 'evt_pc_clip_0002');

  // Segundo flush: entrega el restante
  const r2 = await outbox.flush(async () => true);
  assert.deepEqual(r2, { delivered: 1, remaining: 0 });
});

test('PR-4 Microsoft Store MSIX config usa el Windows Publisher ID oficial de Partner Center', () => {
  const pkg = JSON.parse(
    fs.readFileSync(path.resolve(import.meta.dirname, '../apps/desktop/package.json'), 'utf8'),
  ) as { build?: { appx?: { publisher?: string; publisherDisplayName?: string; displayName?: string } }; scripts?: Record<string, string> };

  assert.equal(pkg.scripts?.['dist:msix'], 'node build-win.cjs --msix');
  assert.equal(pkg.build?.appx?.publisher, 'CN=BACD9915-1134-468C-9829-00EFF89DF3B0');
  assert.equal(pkg.build?.appx?.publisherDisplayName, 'vantsgg');
  assert.equal(pkg.build?.appx?.displayName, 'VANTS');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const core = require('../apps/desktop/launcherCore.js');

test('parseDeepLink: pestañas, juegos, directos y clipper válidos', () => {
  assert.deepEqual(core.parseDeepLink('vants://shield'), { kind: 'tab', tab: 'shield' });
  assert.deepEqual(core.parseDeepLink('VANTS://CLIPS/'), { kind: 'tab', tab: 'clips' });
  assert.deepEqual(core.parseDeepLink('vants://jugar/cs2'), { kind: 'game', gameId: 'cs2' });
  assert.deepEqual(core.parseDeepLink('vants://play/valorant'), { kind: 'game', gameId: 'valorant' });
  assert.deepEqual(core.parseDeepLink('vants://directo/twitch/vantsgg'), {
    kind: 'directo',
    plataforma: 'twitch',
    canal: 'vantsgg',
  });
  assert.deepEqual(core.parseDeepLink('vants://directo/kick/Feispla'), {
    kind: 'directo',
    plataforma: 'kick',
    canal: 'Feispla',
  });
  assert.deepEqual(core.parseDeepLink('vants://clipper/replay'), {
    kind: 'clipper',
    orden: 'guardar_replay',
  });
  assert.deepEqual(core.parseDeepLink('vants://clipper'), { kind: 'tab', tab: 'clips' });
});

test('parseDeepLink: rechaza protocolos ajenos, juegos desconocidos o inyecciones', () => {
  assert.equal(core.parseDeepLink('https://vants.cc'), null);
  assert.equal(core.parseDeepLink('javascript:alert(1)'), null);
  assert.equal(core.parseDeepLink('vants://jugar/cmd.exe'), null);
  assert.equal(core.parseDeepLink('vants://directo/youtube/test'), null);
  assert.equal(core.parseDeepLink('vants://directo/twitch/bad$char'), null);
  assert.equal(core.parseDeepLink('vants://desconocido'), null);
});

test('extractDeepLinkFromArgv: localiza el primer vants:// válido', () => {
  const res = core.extractDeepLinkFromArgv([
    'C:\\Users\\feisp\\AppData\\Local\\Programs\\vants\\VANTS.exe',
    '--allow-file-access',
    'vants://shield',
  ]);
  assert.deepEqual(res, { raw: 'vants://shield', action: { kind: 'tab', tab: 'shield' } });
  assert.equal(core.extractDeepLinkFromArgv(['VANTS.exe', '--hidden']), null);
});

test('estado del launcher: persiste última versión buena y preferencias de bandeja', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vants-launcher-state-'));
  const file = path.join(dir, 'launcher-state.json');
  try {
    const def = core.leerEstadoLauncher(file);
    assert.equal(def.minimizeToTray, true);
    assert.equal(def.startWithWindows, false);
    assert.equal(def.launches, 0);

    const launched = core.registrarArranqueExitoso(file, '1.4.0', 1796715000000);
    assert.equal(launched.currentVersion, '1.4.0');
    assert.equal(launched.lastKnownGoodVersion, '1.4.0');
    assert.equal(launched.lastSuccessfulLaunchAt, 1796715000);
    assert.equal(launched.launches, 1);

    const updated = core.guardarEstadoLauncher(file, { minimizeToTray: false, startWithWindows: true });
    assert.equal(updated.minimizeToTray, false);
    assert.equal(updated.startWithWindows, true);
    assert.equal(updated.lastKnownGoodVersion, '1.4.0');
    assert.equal(updated.launches, 1);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

/**
 * VANTS PC — Script de empaquetado Windows (NSIS + Azure Artifact Signing opcional)
 * ---------------------------------------------------------------------------------
 * Ejecuta electron-builder para Windows x64 y activa automáticamente Azure Artifact
 * Signing (Trusted Signing) cuando las variables de entorno AZURE_* están cargadas.
 */

const { spawnSync } = require('node:child_process');
const path = require('node:path');

const isMsix = process.argv.includes('--msix') || process.argv.includes('--appx');
const target = isMsix ? 'appx' : 'nsis';
const args = ['electron-builder', '--win', target, '--x64', '--publish', 'never'];

const tenantId = (process.env.AZURE_TENANT_ID || '').trim();
const clientId = (process.env.AZURE_CLIENT_ID || '').trim();
const clientSecret = (process.env.AZURE_CLIENT_SECRET || '').trim();
const endpoint = (process.env.AZURE_SIGNING_ENDPOINT || '').trim();
const account = (process.env.AZURE_SIGNING_ACCOUNT || '').trim();
const profile = (process.env.AZURE_SIGNING_CERT_PROFILE || '').trim();
const publisher = (process.env.AZURE_PUBLISHER_NAME || '').trim();

const azureReady = Boolean(tenantId && clientId && clientSecret && endpoint && account && profile);

if (azureReady) {
  console.log('[VANTS build] Azure Artifact Signing detectado: firmando binarios Windows.');
  args.push(
    `-c.win.azureSignOptions.endpoint=${endpoint}`,
    `-c.win.azureSignOptions.codeSigningAccountName=${account}`,
    `-c.win.azureSignOptions.certificateProfileName=${profile}`,
  );
  if (publisher) {
    args.push(`-c.win.publisherName=${publisher}`);
  }
} else {
  console.log('[VANTS build] Azure Artifact Signing no configurado aún: generando instalador NSIS estándar.');
}

const isWin = process.platform === 'win32';
const cmd = isWin ? 'npx.cmd' : 'npx';
const res = spawnSync(cmd, args, {
  cwd: path.resolve(__dirname),
  stdio: 'inherit',
  shell: isWin,
  env: process.env,
});

process.exit(typeof res.status === 'number' ? res.status : 1);

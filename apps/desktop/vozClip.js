// apps/desktop/vozClip.js
// Comando de voz «saca clip» para VANTS PC.
//
// Reconocimiento LOCAL con el motor de voz de Windows (System.Speech, sin red y sin enviar audio):
// un proceso de PowerShell escucha solo unas pocas frases (gramática cerrada, poca CPU) y escribe
// "CLIP <frase> <confianza>" por stdout. VANTS PC lo convierte en la orden guardar_replay del
// Clipper (puente de archivos, sondeo de 100 ms), así el clip se guarda en menos de un segundo.
'use strict';

const FRASES = {
  es: ['saca clip', 'saca un clip', 'guarda clip', 'guarda el clip', 'clip vants', 'vants clip'],
  en: ['clip that', 'save clip', 'vants clip', 'saca clip'],
};
const CONFIANZA_MIN = { es: 0.55, otro: 0.45 };
const ANTIRREBOTE_MS = 2500;
const REINTENTOS_MAX = 3;

/** Script de PowerShell del reconocedor (se pasa con -EncodedCommand, sin archivos temporales). */
function scriptReconocedor() {
  const lista = (arr) => arr.map((f) => `'${f.replace(/'/g, "''")}'`).join(',');
  return [
    "$ErrorActionPreference = 'Stop'",
    '[Console]::OutputEncoding = [System.Text.Encoding]::UTF8',
    'try { Add-Type -AssemblyName System.Speech } catch { [Console]::Out.WriteLine("ERROR sin_motor_voz"); exit 2 }',
    '$todos = [System.Speech.Recognition.SpeechRecognitionEngine]::InstalledRecognizers()',
    "$r = $todos | Where-Object { $_.Culture.TwoLetterISOLanguageName -eq 'es' } | Select-Object -First 1",
    'if (-not $r) { $r = $todos | Select-Object -First 1 }',
    'if (-not $r) { [Console]::Out.WriteLine("ERROR sin_reconocedor"); exit 2 }',
    "$es = $r.Culture.TwoLetterISOLanguageName -eq 'es'",
    `$frases = if ($es) { @(${lista(FRASES.es)}) } else { @(${lista(FRASES.en)}) }`,
    `$min = if ($es) { ${CONFIANZA_MIN.es} } else { ${CONFIANZA_MIN.otro} }`,
    '$e = New-Object System.Speech.Recognition.SpeechRecognitionEngine($r)',
    '$c = New-Object System.Speech.Recognition.Choices',
    'foreach ($f in $frases) { [void]$c.Add($f) }',
    '$gb = New-Object System.Speech.Recognition.GrammarBuilder',
    '$gb.Culture = $r.Culture',
    '$gb.Append($c)',
    '$e.LoadGrammar((New-Object System.Speech.Recognition.Grammar($gb)))',
    'try { $e.SetInputToDefaultAudioDevice() } catch { [Console]::Out.WriteLine("ERROR sin_microfono"); exit 3 }',
    // Silencio final corto: la frase se reconoce nada más terminar de decirla.
    '$e.EndSilenceTimeout = [TimeSpan]::FromMilliseconds(150)',
    '$e.EndSilenceTimeoutAmbiguous = [TimeSpan]::FromMilliseconds(300)',
    '[Console]::Out.WriteLine("LISTO " + $r.Culture.Name)',
    'while ($true) {',
    '  $res = $e.Recognize([TimeSpan]::FromSeconds(20))',
    '  if ($res -and $res.Confidence -ge $min) {',
    '    [Console]::Out.WriteLine("CLIP " + [math]::Round($res.Confidence, 2) + " " + $res.Text)',
    '  }',
    '}',
  ].join('\n');
}

/** PowerShell -EncodedCommand espera UTF-16LE en base64. */
function comandoCodificado(script = scriptReconocedor()) {
  return Buffer.from(script, 'utf16le').toString('base64');
}

/** Interpreta una línea del reconocedor. */
function parsearLinea(linea) {
  const l = String(linea || '').trim();
  let m = l.match(/^LISTO\s+([A-Za-z-]{2,10})$/);
  if (m) return { tipo: 'listo', cultura: m[1] };
  m = l.match(/^CLIP\s+([0-9]+(?:[.,][0-9]+)?)\s+(.{1,60})$/);
  if (m) return { tipo: 'clip', confianza: Number(m[1].replace(',', '.')), texto: m[2].trim() };
  m = l.match(/^ERROR\s+([a-z_]{3,40})$/);
  if (m) return { tipo: 'error', codigo: m[1] };
  return null;
}

/**
 * Controlador del reconocedor.
 * @param {{ spawn: Function, plataforma?: string, alClip: (d: {texto: string, confianza: number}) => void, alEstado?: (e: object) => void, ahora?: () => number }} o
 */
function crearVoz(o) {
  const ahora = o.ahora || Date.now;
  const plataforma = o.plataforma || process.platform;
  let hijo = null;
  let activo = false;
  let reintentos = 0;
  let ultimoClip = 0;
  let estado = { activo: false, escuchando: false, cultura: null, error: null };
  const avisar = (cambios) => {
    estado = { ...estado, ...cambios };
    try { o.alEstado && o.alEstado(estado); } catch { /* la UI no debe romper la voz */ }
  };

  const lanzar = () => {
    let resto = '';
    hijo = o.spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-EncodedCommand', comandoCodificado()], { windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] });
    hijo.stdout.setEncoding('utf8');
    hijo.stdout.on('data', (trozo) => {
      resto += trozo;
      const lineas = resto.split(/\r?\n/);
      resto = lineas.pop() || '';
      for (const linea of lineas) {
        const ev = parsearLinea(linea);
        if (!ev) continue;
        if (ev.tipo === 'listo') { reintentos = 0; avisar({ escuchando: true, cultura: ev.cultura, error: null }); }
        else if (ev.tipo === 'error') avisar({ escuchando: false, error: ev.codigo });
        else if (ev.tipo === 'clip') {
          const t = ahora();
          if (t - ultimoClip < ANTIRREBOTE_MS) continue;
          ultimoClip = t;
          try { o.alClip({ texto: ev.texto, confianza: ev.confianza }); } catch { /* ignorar */ }
        }
      }
    });
    hijo.on('error', () => avisar({ escuchando: false, error: 'sin_powershell' }));
    hijo.on('exit', () => {
      hijo = null;
      avisar({ escuchando: false });
      // Se reinicia solo si el usuario no lo apagó y no es un error permanente (sin micro/reconocedor).
      if (activo && !['sin_reconocedor', 'sin_motor_voz', 'sin_microfono', 'sin_powershell'].includes(estado.error) && reintentos < REINTENTOS_MAX) {
        reintentos += 1;
        const t = setTimeout(() => { if (activo && !hijo) lanzar(); }, 1500 * reintentos);
        if (t.unref) t.unref();
      }
    });
  };

  return {
    iniciar() {
      if (plataforma !== 'win32') { avisar({ activo: false, error: 'solo_windows' }); return estado; }
      activo = true;
      reintentos = 0;
      avisar({ activo: true, error: null });
      if (!hijo) lanzar();
      return estado;
    },
    detener() {
      activo = false;
      if (hijo) { try { hijo.kill(); } catch { /* ya cerrado */ } hijo = null; }
      avisar({ activo: false, escuchando: false });
      return estado;
    },
    estado: () => estado,
  };
}

module.exports = { FRASES, CONFIANZA_MIN, ANTIRREBOTE_MS, scriptReconocedor, comandoCodificado, parsearLinea, crearVoz };

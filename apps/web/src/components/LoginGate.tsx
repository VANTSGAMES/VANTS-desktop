import { useEffect, useState } from "react";
import {
  activarWindowsHello,
  entrarConProveedor,
  entrarConWindowsHello,
  estadoWindowsHello,
  openInApp,
  startEmailOtp,
  verifyEmailOtp,
  type AuthSession,
} from "../lib/vantsApi";

const ERRORES_ACCESO: Record<string, string> = {
  cancelado: "Has cerrado la ventana antes de terminar.",
  access_denied: "Has cancelado el permiso.",
  discord_no_configurado: "Discord no está disponible ahora mismo.",
  vants_auth_no_configurado: "El acceso no está disponible ahora mismo.",
  red_no_disponible: "Sin conexión. Revisa tu internet.",
  hello_no_activado: "Activa Windows Hello después de entrar con tu cuenta.",
  sin_sesion: "Tu sesión guardada caducó. Entra de nuevo y vuelve a activar Windows Hello.",
  solo_launcher: "Esta opción solo funciona en VANTS PC.",
};
const textoError = (e?: string) => ERRORES_ACCESO[e || ""] || "No se pudo iniciar sesión (" + (e || "error") + ").";

interface LoginGateProps {
  onSuccess: (session: AuthSession) => void;
  onContinueGuest: () => void;
  onCloseWindow?: () => void;
}

/**
 * Pantalla de acceso igual que la de vants.cc: tarjeta con la mascota (águila), «Inicia sesión para entrar a VANTS»
 * y botón principal carmesí.
 * - Flujo de acceso por código Email OTP dentro de la app + transición animada de logo.
 * - Acceso «Explorar sin cuenta» siempre visible (cumple política Microsoft Store sin login obligatorio).
 */
export function LoginGate({ onSuccess, onContinueGuest, onCloseWindow }: LoginGateProps) {
  const [step, setStep] = useState<"welcome" | "email" | "code" | "hello" | "done">("welcome");
  const [hello, setHello] = useState<{ disponible: boolean; activo: boolean }>({ disponible: false, activo: false });
  const [pendiente, setPendiente] = useState<AuthSession | null>(null);
  const [ocupado, setOcupado] = useState<"" | "google" | "discord" | "hello">("");

  useEffect(() => {
    void estadoWindowsHello().then(setHello);
  }, []);

  /** Tras entrar: si el PC tiene Windows Hello y no está activado, se ofrece; si no, se termina. */
  const terminar = (sess: AuthSession) => {
    if (hello.disponible && !hello.activo) {
      setPendiente(sess);
      setStep("hello");
      return;
    }
    setStep("done");
    window.setTimeout(() => onSuccess(sess), 950);
  };

  const conProveedor = async (p: "google" | "discord") => {
    setErr(null);
    setOcupado(p);
    const r = await entrarConProveedor(p);
    setOcupado("");
    if (r.ok && r.session) terminar(r.session);
    else if (r.error !== "cancelado") setErr(textoError(r.error));
  };

  const conHello = async () => {
    setErr(null);
    if (!hello.activo) {
      setErr(textoError("hello_no_activado"));
      return;
    }
    setOcupado("hello");
    const r = await entrarConWindowsHello();
    setOcupado("");
    if (r.ok && r.session) {
      setStep("done");
      window.setTimeout(() => onSuccess(r.session!), 950);
    } else if (r.error !== "cancelado") {
      setErr(textoError(r.error));
      void estadoWindowsHello().then(setHello);
    }
  };

  const activarHello = async () => {
    setErr(null);
    setBusy(true);
    const r = await activarWindowsHello();
    setBusy(false);
    if (!r.ok && r.error !== "cancelado") {
      setErr("No se pudo activar Windows Hello (" + (r.error || "error") + ").");
      return;
    }
    if (!r.ok) return;
    setStep("done");
    window.setTimeout(() => pendiente && onSuccess(pendiente), 950);
  };
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const sendOtp = async () => {
    const clean = email.trim().toLowerCase();
    if (!clean.includes("@")) {
      setErr("Introduce un correo electrónico válido.");
      return;
    }
    setBusy(true);
    setErr(null);
    const r = await startEmailOtp(clean);
    setBusy(false);
    if (r.ok) {
      setStep("code");
    } else {
      setErr("No se pudo enviar el código (" + (r.error || "intenta de nuevo") + ").");
    }
  };

  const confirmOtp = async () => {
    const cleanCode = code.trim();
    if (cleanCode.length < 4) {
      setErr("Introduce el código recibido en tu correo.");
      return;
    }
    setBusy(true);
    setErr(null);
    const r = await verifyEmailOtp(email, cleanCode);
    setBusy(false);
    if (r.ok && r.session) {
      terminar(r.session);
    } else {
      setErr("Código incorrecto o expirado.");
    }
  };

  return (
    <div className="fc-login-backdrop" data-testid="vants-login-gate">
      {onCloseWindow && (
        <button
          type="button"
          className="fc-login-close"
          onClick={onCloseWindow}
          aria-label="Cerrar VANTS"
        >
          ×
        </button>
      )}

      {step === "welcome" && (
        <div className="ea-card" role="dialog" aria-modal="true" aria-labelledby="ea-titulo" data-testid="entrar-a-vants">
          <img src="./brand/vants-mark.png" alt="" className="ea-logo" />
          <h2 id="ea-titulo">Entra a VANTS</h2>
          <p className="ea-sub">Tu cuenta de esports en Venezuela</p>

          <button type="button" className="ea-btn ea-discord" disabled={!!ocupado} onClick={() => void conProveedor("discord")} data-testid="entrar-discord">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M20.3 4.4A19.8 19.8 0 0 0 15.4 3l-.6 1.3a18.3 18.3 0 0 0-5.6 0L8.6 3a19.7 19.7 0 0 0-4.9 1.4C.6 9 0 13.5.3 18a19.9 19.9 0 0 0 6 3l1.3-2a12.9 12.9 0 0 1-2-1l.5-.4a14.2 14.2 0 0 0 12 0l.5.4c-.6.4-1.3.7-2 1l1.3 2a19.8 19.8 0 0 0 6-3c.5-5.2-.8-9.7-3.6-13.6ZM8.5 15.3c-1.2 0-2.1-1.1-2.1-2.4s.9-2.4 2.1-2.4 2.2 1.1 2.1 2.4c0 1.3-.9 2.4-2.1 2.4Zm7 0c-1.2 0-2.1-1.1-2.1-2.4s.9-2.4 2.1-2.4 2.2 1.1 2.1 2.4c0 1.3-.9 2.4-2.1 2.4Z" />
            </svg>
            <span>{ocupado === "discord" ? "Esperando a Discord…" : "Continuar con Discord"}</span>
          </button>

          <button type="button" className="ea-btn ea-google" disabled={!!ocupado} onClick={() => void conProveedor("google")} data-testid="entrar-google">
            <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
              <path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.6-.4-3.9z" />
              <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
              <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2A11.9 11.9 0 0 1 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
              <path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3a12 12 0 0 1-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z" />
            </svg>
            <span>{ocupado === "google" ? "Esperando a Google…" : "Continuar con Google"}</span>
          </button>

          <button
            type="button"
            className={"ea-btn ea-hello" + (hello.activo ? " activo" : "")}
            disabled={!!ocupado || !hello.disponible}
            onClick={() => void conHello()}
            data-testid="entrar-hello"
            title={!hello.disponible ? "Este PC no tiene Windows Hello configurado" : hello.activo ? "Entrar con tu cara, huella o PIN" : "Entra una vez con tu cuenta y actívalo"}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M3 5.5 10.4 4.5v7H3zM11.4 4.4 21 3v8.5h-9.6zM3 12.5h7.4v7L3 18.5zM11.4 12.5H21V21l-9.6-1.4z" />
            </svg>
            <span>{ocupado === "hello" ? "Verificando…" : "Entrar con Windows Hello"}</span>
            {!hello.activo && <em className="ea-chip">{hello.disponible ? "Actívalo" : "No disponible"}</em>}
          </button>

          <div className="ea-sep"><span>O con código a tu correo</span></div>

          <input
            type="email"
            className="ea-input"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="tu@correo.com"
            onKeyDown={(e) => e.key === "Enter" && void sendOtp()}
            aria-label="Correo electrónico"
            data-testid="entrar-correo"
          />
          <button type="button" className="ea-btn ea-codigo" disabled={busy || !!ocupado} onClick={() => void sendOtp()}>
            <span>{busy ? "Enviando código…" : "Enviar código de acceso"}</span>
          </button>

          {err && <div className="ea-err" role="alert">{err}</div>}

          <p className="ea-legal">
            Al continuar aceptas los <button type="button" onClick={() => openInApp("https://vants.cc/terminos")}>Términos</button> y la{" "}
            <button type="button" onClick={() => openInApp("https://vants.cc/privacidad")}>Privacidad</button>.
          </p>
          <button type="button" className="ea-invitado" onClick={onContinueGuest} data-testid="login-gate-guest">
            Explorar sin cuenta
          </button>
        </div>
      )}

      {step === "hello" && (
        <div className="ea-card" role="dialog" aria-modal="true" aria-labelledby="ea-hello-titulo">
          <img src="./brand/vants-mark.png" alt="" className="ea-logo" />
          <h2 id="ea-hello-titulo">Entra más rápido</h2>
          <p className="ea-sub">La próxima vez entra a VANTS con tu cara, tu huella o el PIN de Windows. Tu sesión se guarda cifrada en este PC.</p>
          <button type="button" className="ea-btn ea-codigo" disabled={busy} onClick={() => void activarHello()} data-testid="activar-hello">
            <span>{busy ? "Esperando a Windows Hello…" : "Activar Windows Hello"}</span>
          </button>
          {err && <div className="ea-err" role="alert">{err}</div>}
          <button type="button" className="ea-invitado" onClick={() => { setStep("done"); window.setTimeout(() => pendiente && onSuccess(pendiente), 950); }}>
            Ahora no
          </button>
        </div>
      )}

      {step === "email" && (
        <div className="fc-login-card">
          <div className="fc-login-card-head">
            <img src="./brand/vants-mark.png" alt="" className="fc-login-logo-sm" />
            <h2>Iniciar sesión</h2>
            <p>Te enviaremos un código de acceso único a tu correo de VANTS.</p>
          </div>

          <label className="fc-login-field">
            <span>Dirección de correo electrónico</span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="tu@correo.com"
              onKeyDown={(e) => e.key === "Enter" && void sendOtp()}
              autoFocus
            />
          </label>

          {err && <div className="fc-login-err">{err}</div>}

          <button
            type="button"
            className="fc-login-primary-btn full"
            disabled={busy}
            onClick={() => void sendOtp()}
          >
            {busy ? "Enviando código…" : "CONTINUAR"}
          </button>

          <div className="fc-login-footer-links">
            <button type="button" onClick={() => openInApp("https://vants.cc/registro")}>
              Crear cuenta
            </button>
            <span>·</span>
            <button type="button" onClick={onContinueGuest}>
              Entrar sin cuenta
            </button>
          </div>
        </div>
      )}

      {step === "code" && (
        <div className="fc-login-card">
          <div className="fc-login-card-head">
            <img src="./brand/vants-mark.png" alt="" className="fc-login-logo-sm" />
            <h2>Autenticación</h2>
            <p>Introduce el código de un solo uso enviado a <strong>{email}</strong>.</p>
          </div>

          <label className="fc-login-field">
            <span>Código de verificación</span>
            <input
              type="text"
              inputMode="numeric"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="1 2 3 4 5 6"
              className="fc-login-code-input"
              onKeyDown={(e) => e.key === "Enter" && void confirmOtp()}
              autoFocus
            />
          </label>

          {err && <div className="fc-login-err">{err}</div>}

          <button
            type="button"
            className="fc-login-primary-btn full"
            disabled={busy}
            onClick={() => void confirmOtp()}
          >
            {busy ? "Verificando…" : "INICIAR SESIÓN"}
          </button>

          <div className="fc-login-footer-links">
            <button type="button" onClick={() => setStep("email")}>
              ← Cambiar correo
            </button>
            <span>·</span>
            <button type="button" onClick={onContinueGuest}>
              Entrar sin cuenta
            </button>
          </div>
        </div>
      )}

      {step === "done" && (
        <div className="fc-login-done">
          <div className="fc-login-spin-wrap">
            <img src="./brand/vants-mark.png" alt="VANTS" className="fc-login-spin-logo" />
          </div>
          <h3>Todo listo</h3>
          <p>Sesión iniciada correctamente en tu cuenta de VANTS.</p>
        </div>
      )}
    </div>
  );
}

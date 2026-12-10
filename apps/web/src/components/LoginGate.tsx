import { useState } from "react";
import { openInApp, startEmailOtp, verifyEmailOtp, type AuthSession } from "../lib/vantsApi";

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
  const [step, setStep] = useState<"welcome" | "email" | "code" | "done">("welcome");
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
      setStep("done");
      window.setTimeout(() => onSuccess(r.session!), 950);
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
        <div className="lg-card" role="dialog" aria-modal="true" aria-labelledby="lg-titulo">
          <div className="lg-mascota" aria-hidden="true">
            <img src="./img/mascota.webp" alt="" />
          </div>
          <div className="lg-cuerpo">
            <div className="lg-cab">
              <span className="lg-marca">
                <img src="./brand/vants-mark.png" alt="" />
                <span>VANTS<em> GAMES</em></span>
              </span>
              <span className="lg-eyebrow">Acceso</span>
            </div>

            <div className="lg-textos">
              <h2 id="lg-titulo">
                Inicia sesión para entrar a <span>VANTS</span>
              </h2>
              <p>
                Conecta tu cuenta para acceder a tu perfil de jugador, clips privados, torneos, planes, tienda y estadísticas del circuito.
              </p>
            </div>

            <div className="lg-botones">
              <button
                type="button"
                className="lg-btn lg-btn-rojo"
                onClick={() => setStep("email")}
                data-testid="login-gate-start"
              >
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                  <path d="M4 6h16v12H4z M4 7l8 6 8-6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                <span>Continuar con tu correo</span>
              </button>
              <button
                type="button"
                className="lg-btn lg-btn-sec"
                onClick={() => openInApp("https://vants.cc/registro")}
              >
                <span>Crear cuenta en vants.cc</span>
              </button>
            </div>

            <div className="lg-pie">
              <button type="button" className="lg-invitado" onClick={onContinueGuest} data-testid="login-gate-guest">
                Explorar sin cuenta
              </button>
              <span className="lg-legal">
                <button type="button" onClick={() => openInApp("https://vants.cc/privacidad")}>Privacidad</button>
                <button type="button" onClick={() => openInApp("https://vants.cc/terminos")}>Términos</button>
              </span>
            </div>
          </div>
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

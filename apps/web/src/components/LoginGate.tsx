import { useState } from "react";
import { openInApp, startEmailOtp, verifyEmailOtp, type AuthSession } from "../lib/vantsApi";

interface LoginGateProps {
  onSuccess: (session: AuthSession) => void;
  onContinueGuest: () => void;
  onCloseWindow?: () => void;
}

/**
 * Pantalla de acceso minimalista estilo cliente competitivo PC (FACEIT Desktop → VANTS):
 * - Fondo obsidiana puro con logo VANTS PNG y botón principal carmesí.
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
        <div className="fc-login-center">
          <div className="fc-login-brand">
            <img src="./brand/vants-mark.png" alt="VANTS" className="fc-login-logo" />
            <div className="fc-login-wordmark">
              VANT<span>S</span>
            </div>
          </div>

          <button
            type="button"
            className="fc-login-primary-btn"
            onClick={() => setStep("email")}
            data-testid="login-gate-start"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
              <path d="M15 3h4a2 2 0 012 2v14a2 2 0 01-2 2h-4M10 17l5-5-5-5M15 12H3" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span>Iniciar sesión con VANTS</span>
          </button>

          <button
            type="button"
            className="fc-login-guest-link"
            onClick={onContinueGuest}
            data-testid="login-gate-guest"
          >
            Explorar como invitado →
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

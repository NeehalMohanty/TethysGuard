import { useState, type FormEvent } from "react";
import { ArrowRight, Eye, EyeOff, LockKeyhole, ShieldCheck } from "lucide-react";
import { useAuth } from "../auth/AuthContext";
import { Brand } from "../ui/Brand";
import "./Accounts.css";

export function LoginPage() {
  const { login } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError("");
    try { await login(username, password); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Unable to sign in"); setPassword(""); }
    finally { setBusy(false); }
  }
  return <main className="login-page">
    <section className="login-world" aria-label="About TethysGuard">
      <Brand />
      <div className="login-message"><p className="eyebrow">SECURITY OPERATIONS</p><h2>Tethys<span>Guard</span></h2>
        <p>Alert triage, event analysis and investigation history.</p></div>
      <div className="ocean-visual" aria-hidden="true">
        <svg viewBox="0 0 500 420" fill="none"><g className="orbit-grid" stroke="currentColor"><ellipse cx="250" cy="235" rx="220" ry="105" /><ellipse cx="250" cy="235" rx="170" ry="81" /><ellipse cx="250" cy="235" rx="115" ry="55" /><path d="M30 235h440M250 130v210M95 160l310 150M95 310l310-150" /></g>
          <path className="shield-halo" d="m250 65 78 31v82c0 60-42 96-78 118-36-22-78-58-78-118V96l78-31Z" />
          <path className="shield-core" d="m250 90 57 23v65c0 41-27 72-57 93-30-21-57-52-57-93v-65l57-23Z" />
          <path className="shield-insignia" d="M206 148Q228 128 250 148T294 148M206 175Q228 155 250 175T294 175M250 148V240" />
          <g className="orbit-nodes"><circle cx="83" cy="169" r="4"/><circle cx="421" cy="300" r="4"/><circle cx="250" cy="340" r="4"/><circle cx="363" cy="174" r="3"/></g>
        </svg><span className="visual-coordinate coordinate-a">VISIBILITY / CONTEXT</span><span className="visual-coordinate coordinate-b">TETHYS SECURITY SYSTEMS</span>
      </div>
      <div className="login-capabilities"><span>01 / MONITOR</span><span>02 / INVESTIGATE</span><span>03 / UNDERSTAND</span></div>
    </section>
    <section className="login-access">
      <div className="login-mobile-brand"><Brand /></div>
      <div className="account-panel login-form-panel">
        <div className="access-emblem"><LockKeyhole size={22} aria-hidden="true" /></div>
        <p className="eyebrow">AUTHORIZED WORKSPACE ACCESS</p><h1>Sign in</h1>{document.documentElement.dataset.demo && <p>Synthetic demo workspace</p>}<p>Use your workspace credentials.</p>
        <form onSubmit={event => void submit(event)} aria-busy={busy}>
          <label>Username<input autoComplete="username" required maxLength={50} placeholder="Enter your username" value={username} disabled={busy} onChange={e => setUsername(e.target.value)} /></label>
          <label>Password<span className="password-field"><input type={visible ? "text" : "password"} autoComplete="current-password" required maxLength={128} placeholder="Enter your password" value={password} disabled={busy} onChange={e => setPassword(e.target.value)} />
            <button type="button" className="password-toggle" aria-label={visible ? "Hide password" : "Show password"} disabled={busy} onClick={() => setVisible(value => !value)}>{visible ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}</button></span></label>
          {error && <p className="inline-error" role="alert">{error}</p>}
          <button className="primary-button login-submit" disabled={busy}>{busy ? "Signing in…" : "Sign in"}<ArrowRight size={17} aria-hidden="true" /></button>
        </form>
        <p className="access-note"><ShieldCheck size={15} aria-hidden="true" />Access and investigation actions follow your account role.</p>
        <details className="bootstrap-help"><summary>Setting up your first workspace?</summary><p>Create the first admin locally with <code>python -m Backend.manage_users bootstrap --username admin</code>.</p><p>There is no public signup or default password.</p></details>
      </div>
      <footer className="login-footer"><span>TETHYSGUARD</span><span>Authorized access only</span></footer>
    </section>
  </main>;
}

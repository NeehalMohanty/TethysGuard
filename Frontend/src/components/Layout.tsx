import { Activity, BellRing, Gauge, FlaskConical, Settings2, Users, LogOut, ChevronRight } from "lucide-react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { useEffect, useState } from "react";
import { useAuth } from "../auth/AuthContext";
import { useLive } from "../live/LiveContext";
import { Brand } from "../ui/Brand";

const navigation = [
  { to: "/", label: "Overview", icon: Gauge, end: true },
  { to: "/alerts", label: "Alerts", icon: BellRing },
  { to: "/events", label: "Events", icon: Activity },
  { to: "/anomaly", label: "Anomaly lab", icon: FlaskConical },
];
function Clock() {
  const [now, setNow] = useState(new Date());
  useEffect(() => { const timer = setInterval(() => setNow(new Date()), 60_000); return () => clearInterval(timer); }, []);
  return <time className="workspace-clock" dateTime={now.toISOString()}>{now.toLocaleTimeString("en-GB", {hour:"2-digit", minute:"2-digit", timeZone:"UTC"})} <span>UTC</span></time>;
}
export function Layout() {
  const live = useLive();
  const { user, logout } = useAuth();
  const { pathname } = useLocation();
  const [logoutError, setLogoutError] = useState("");
  const [busy, setBusy] = useState(false);
  const current = pathname.startsWith("/alerts/") ? "Investigation" : navigation.find(item => item.to === pathname)?.label ?? (pathname === "/users" ? "User management" : "Account settings");
  async function signOut() {
    setBusy(true); setLogoutError("");
    try { await logout(); }
    catch { setLogoutError("Sign out failed. Check the connection and try again."); }
    finally { setBusy(false); }
  }
  return <div className="app-shell">
    <a className="skip-link" href="#workspace">Skip to workspace</a>
    <aside className="sidebar">
      <NavLink to="/" className="brand-link" aria-label="TethysGuard home"><Brand /></NavLink>
      <div className="navigation-group"><p className="nav-section">OPERATIONS</p>
        <nav aria-label="Primary navigation">{navigation.map(({to,label,icon:Icon,end}) =>
          <NavLink key={to} to={to} end={end} className={({isActive}) => isActive || (to === "/alerts" && pathname.startsWith("/alerts/")) ? "nav-link active" : "nav-link"}>
            <Icon size={18} aria-hidden="true" /><span>{label}</span>
          </NavLink>)}
        </nav>
      </div>
      <div className="navigation-group"><p className="nav-section">ACCOUNT</p><nav aria-label="Account navigation">
        <NavLink to="/account" className={({isActive}) => isActive ? "nav-link active" : "nav-link"}><Settings2 size={18} aria-hidden="true" /><span>Account settings</span></NavLink>
        {user?.role === "admin" && <NavLink to="/users" className={({isActive}) => isActive ? "nav-link active" : "nav-link"}><Users size={18} aria-hidden="true" /><span>Manage users</span></NavLink>}
      </nav></div>
      <div className="sidebar-bottom">
        <div className={`system-status ${live.status === "Live" ? "is-live" : "is-offline"}`}>
          <span className="status-dot" aria-hidden="true" /><div><strong>Notification stream</strong><small role="status">Live updates: {live.status}</small>
          {live.status !== "Live" && <button className="text-button" onClick={live.reconnect}>Reconnect live updates</button>}</div>
        </div>
        <div className="profile-row"><NavLink to="/account" className="profile-link"><span className="avatar">{user?.username.slice(0,2).toUpperCase()}</span>
          <span><strong>{user?.username}</strong><small>{user?.role} access</small></span></NavLink>
          <button className="icon-button" aria-label="Sign out" title="Sign out" disabled={busy} onClick={() => void signOut()}><LogOut size={17} aria-hidden="true" /></button>
        </div>
        {logoutError && <p role="alert">{logoutError}</p>}
      </div>
    </aside>
    <div className="workspace-shell">
      <header className="workspace-bar"><div className="breadcrumbs"><span>Operations</span><ChevronRight size={13} aria-hidden="true" /><strong>{current}</strong></div>
        <div className="workspace-tools"><span className="environment-tag">{document.documentElement.dataset.demo ? "SYNTHETIC DEMO" : ["localhost","127.0.0.1"].includes(window.location.hostname) ? "LOCAL" : "CONNECTED WORKSPACE"}</span><Clock /></div>
      </header>
      <main className="main-content" id="workspace" tabIndex={-1}><Outlet /></main>
    </div>
  </div>;
}

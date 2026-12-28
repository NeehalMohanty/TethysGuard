"""Loopback desktop host. Start from TethysGuard.cmd."""
import argparse
import hashlib
import logging
import os
from pathlib import Path
import secrets
import socket
import subprocess
import sys
import threading
import time
import webbrowser
import re

ROOT = Path(__file__).resolve().parent
UI = ROOT / "Frontend"
DIST = UI / "dist"
STATE = Path(os.environ.get("LOCALAPPDATA", Path.home())) / "TethysGuard"
DEMO = STATE / "synthetic.db"
URL = "http://127.0.0.1:5173"


def progress(message):
    print(message, flush=True)
    logging.info(message)


def build():
    index = DIST / "index.html"
    sources = [UI / name for name in ("package.json", "package-lock.json", "index.html", "vite.config.ts")]
    sources.extend((UI / "src").rglob("*"))
    if not index.exists() or any(p.stat().st_mtime > index.stat().st_mtime for p in sources):
        progress("Building UI. If dependencies are missing run npm --prefix Frontend ci.")
        subprocess.run(["npm.cmd", "run", "build"], cwd=UI, check=True,
                       env={**os.environ, "VITE_API_BASE_URL": ""})
    html = index.read_text(encoding="utf8")
    assets = re.findall(r'(?:src|href)="(/assets/[^"]+)"', html)
    if not assets or any(not (DIST / asset[1:]).is_file() for asset in assets):
        raise RuntimeError("Incomplete frontend. Run npm --prefix Frontend run build.")
    return next(asset for asset in assets if asset.endswith(".js"))


def serve(sock, demo, browser):
    from Backend.config import settings
    from Backend.database import initialize_database, database_connection
    from Backend.main import create_app
    from fastapi.responses import HTMLResponse
    from fastapi.staticfiles import StaticFiles
    from starlette.middleware.trustedhost import TrustedHostMiddleware
    import uvicorn

    if URL not in settings.cors_origins or settings.session_cookie_secure:
        raise RuntimeError("Check allowed origins and local HTTP cookie configuration. See docs/OCEAN.md.")
    workspace = settings.database_path.resolve()
    if workspace == DEMO.resolve() or (workspace.exists() and DEMO.exists() and workspace.samefile(DEMO)):
        raise RuntimeError("Demo and ordinary database paths overlap.")
    db = DEMO.resolve() if demo else workspace

    asset = build()
    progress("Checking SQLite and account setup...")
    initialize_database(db)
    with database_connection(db) as connection:
        first = not connection.execute("SELECT 1 FROM users LIMIT 1").fetchone()
    if first:
        progress("Create your first local administrator.")
        subprocess.run([sys.executable, "-m", "Backend.manage_users", "bootstrap", "--username", "admin"], check=True, env={**os.environ, "TETHYSGUARD_DATABASE_PATH": str(db)})

    app = create_app(db)
    app.add_middleware(TrustedHostMiddleware, allowed_hosts=["127.0.0.1"])
    app.mount("/assets", StaticFiles(directory=DIST / "assets"))

    @app.get("/app/{route:path}", include_in_schema=False)
    def frontend(route: str):
        html = (DIST / "index.html").read_text(encoding="utf8")
        if demo:
            html = html.replace("<html ", '<html data-demo="true" ')
        return HTMLResponse(html, headers={"Cache-Control": "no-store"})

    @app.get("/local-mode", include_in_schema=False)
    def local_mode():
        return {"mode": "demo" if demo else "workspace", "instance": instance}
    server = uvicorn.Server(uvicorn.Config(app, access_log=False, timeout_graceful_shutdown=6,
                                           proxy_headers=False, log_level="warning"))
    stop = STATE / ("stop-" + secrets.token_hex(16))
    instance = hashlib.sha256(stop.name.encode()).hexdigest()
    marker = STATE / "active"
    done = threading.Event()

    def monitor():
        try:
            for _ in range(120):
                if done.wait(.25):
                    return
                if server.started:
                    verify(asset)
                    break
            else:
                raise TimeoutError()
            marker.write_text(stop.name)
            progress("Ready " + URL + "/app/   Use Stop.cmd or Ctrl+C to close.")
            if browser:
                try:
                    opened = webbrowser.open(URL + "/app/")
                except OSError:
                    opened = False
                if not opened:
                    progress("Open the printed URL manually.")
            while not done.wait(.3):
                if stop.exists():
                    progress("Stopping local server...")
                    server.should_exit = True
                    return
        except Exception as error:
            progress("Readiness failed. Check /health and the UI build. " + type(error).__name__)
            server.should_exit = True

    worker = threading.Thread(target=monitor, daemon=True)
    worker.start()
    try:
        server.run(sockets=[sock])
        if not marker.exists() or marker.read_text() != stop.name:
            raise RuntimeError("Startup failed before readiness.")
    finally:
        done.set()
        worker.join(3)
        if marker.exists() and marker.read_text() == stop.name:
            marker.unlink()
        stop.unlink(missing_ok=True)
    progress("Server stopped.")


def main():
    os.chdir(ROOT)
    STATE.mkdir(parents=True, exist_ok=True)
    logging.basicConfig(filename=STATE / "startup.log", format="%(asctime)s %(message)s", level=logging.INFO)
    args = argparse.ArgumentParser()
    args.add_argument("mode", nargs="?", default="start", choices=["start", "stop", "demo", "submit"])
    args.add_argument("--no-browser", action="store_true")
    options = args.parse_args()
    if options.mode == "stop":
        marker = STATE / "active"
        name = marker.read_text() if marker.exists() else ""
        if not re.fullmatch("stop-[a-f0-9]{32}", name):
            progress("No active launcher.")
            return
        (STATE / name).touch()
        for _ in range(80):
            if not marker.exists() or marker.read_text() != name:
                progress("Shutdown complete.")
                return
            time.sleep(.2)
        raise RuntimeError("No shutdown confirmation. Check the launcher window for a stale session.")
    if options.mode == "submit":
        submit()
        return
    with socket.socket() as sock:
        if hasattr(socket, "SO_EXCLUSIVEADDRUSE"):
            sock.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
        try:
            sock.bind(("127.0.0.1", 5173))
        except OSError:
            raise RuntimeError("Port 5173 is occupied. Check for an existing launcher or Vite session.")
        progress("Starting " + ("SYNTHETIC DEMO" if options.mode == "demo" else "local workspace"))
        serve(sock, options.mode == "demo", not options.no_browser)

def client():
    from http.cookiejar import CookieJar
    from urllib.request import build_opener, HTTPCookieProcessor, ProxyHandler, HTTPRedirectHandler

    class LocalOnly(HTTPRedirectHandler):
        def redirect_request(self, *args):
            return None

    return build_opener(ProxyHandler({}), HTTPCookieProcessor(CookieJar()), LocalOnly())


def verify(asset):
    import json
    http = client()
    with http.open(URL + "/health", timeout=3) as reply:
        if json.load(reply) != {"status": "healthy", "database": "connected"}:
            raise RuntimeError("Database unavailable")
    with http.open(URL + "/app/", timeout=3) as reply:
        if asset.encode() not in reply.read():
            raise RuntimeError("Missing UI entry")
    with http.open(URL + asset, timeout=3) as reply:
        if not reply.read(1):
            raise RuntimeError("Empty UI bundle")


def submit():
    """Import only into a verified demo session, using the existing API."""
    import json
    from getpass import getpass
    from urllib.request import Request
    from urllib.error import HTTPError
    marker = STATE / "active"
    token = marker.read_text() if marker.exists() else ""
    if not re.fullmatch("stop-[a-f0-9]{32}", token):
        raise RuntimeError("Start Demo.cmd first.")
    http = client()
    with http.open(URL + "/local-mode", timeout=3) as reply:
        if json.load(reply) != {"mode": "demo", "instance": hashlib.sha256(token.encode()).hexdigest()}:
            raise RuntimeError("Start Demo.cmd first. Ordinary workspace refused.")
    headers = {"Origin": URL, "X-TethysGuard-Request": "1", "Content-Type": "application/json"}

    def post(path, body):
        if not marker.exists() or marker.read_text() != token:
            raise RuntimeError("Session changed. Restart the demo import.")
        request = Request(URL + path, data=json.dumps(body).encode(), headers=headers)
        with http.open(request, timeout=15) as reply:
            return json.load(reply)

    progress("Synthetic demo only. Sign in with the demo administrator account.")
    try:
        session = post("/api/auth/login", {"username": input("Username: "), "password": getpass()})
        headers["X-CSRF-Token"] = session["csrf_token"]
        try:
            if session["user"]["role"] != "admin":
                raise RuntimeError("Import requires an admin.")
            records = [
                dict(source_ip="192.0.2.1", event_type="successful_login", username=f"user-{i % 4}",
                     host=f"lab-{i % 2}", message=f"Synthetic baseline observation {i}")
                for i in range(80)
            ]
            records.extend(dict(source_ip="198.51.100.20", event_type="failed_login",
                                host="demo-server", username="lab-admin", message="Synthetic login failure")
                           for _ in range(5))
            records.extend(dict(source_ip="203.0.113.10", event_type=kind, host="demo-server",
                                message="Synthetic lab observation") for kind in ("port_scan", "malware_detected"))
            result = post("/api/ingest/batch", {"source": "security_event", "records": records})
            rows = [entry["result"] for entry in result["results"]]
            print("Accepted", result["accepted"], "Rejected", result["rejected"])
            print("Created alert IDs", [a for row in rows for a in row["alert_ids"]])
            print("Grouped alert IDs", [a for row in rows for a in row["grouped_alert_ids"]])
            if result["rejected"]:
                raise RuntimeError("Partial import. Review Events before retrying.")
        finally:
            with http.open(Request(URL + "/api/auth/logout", data=b"{}", headers=headers), timeout=5):
                pass
    except HTTPError as error:
        raise RuntimeError(f"HTTP {error.code}. Check demo login, role and session.") from None


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        print("Interrupted.")
    except Exception as failure:
        progress("Operation failed: " + type(failure).__name__)
        print(str(failure) if isinstance(failure, RuntimeError) else
              "Check dependencies, local permissions and server availability. See docs/OCEAN.md.")
        sys.exit(1)

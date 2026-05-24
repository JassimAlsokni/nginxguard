# NginxGuard — Nginx Security Lab

**A Docker-based, interactive security lab for teaching, demonstrating, and proving hardened Nginx reverse proxy configuration.**

Fire real attack probes against a deliberately vulnerable Nginx instance and a hardened one — side by side — and watch exactly how proper configuration blocks each threat.

---

## What This Is

NginxGuard runs two local websites intentionally. They are not redundant — they are a before/after comparison.

| Target | Port | Purpose |
|--------|------|---------|
| Vulnerable baseline | `:8082` | Default-style Nginx with missing controls |
| Hardened reverse proxy | `:8443` (HTTPS) | Same site after security hardening |
| HTTP → HTTPS redirect | `:8080` | Enforced upgrade to secure target |

The React frontend lets you fire attack simulations, inspect live logs, diff HTTP response headers, and edit the Nginx config live — all in one place.

---

## Attack Coverage

| Attack | Vulnerable | Hardened | Key Fix |
|--------|-----------|----------|---------|
| SQL Injection | ✗ Passes through | ✓ Blocked (HTTP 400) | Query string filtering, `server_tokens off` |
| Command Injection | ✗ Executes on server | ✓ Blocked (HTTP 403) | Shell metacharacter rejection |
| Cross-Site Scripting | ✗ Script reflected | ✓ CSP blocks execution | `Content-Security-Policy` header |
| Path Traversal / LFI | ✗ `../../etc/passwd` accessible | ✓ Normalised and rejected | `merge_slashes`, location restriction |
| Hidden File Exposure | ✗ `.env`, `.git/config` served | ✓ 403 on all dotfiles | `location ~ /\. { deny all; }` |
| Missing Security Headers | ✗ 6 headers absent | ✓ All OWASP headers present | Full header block |
| Clickjacking | ✗ Site embeds in iframe | ✓ Frame-ancestors: none | `X-Frame-Options` + CSP |
| Rate Limiting / DDoS | ✗ All requests served | ✓ 429 after burst threshold | `limit_req_zone`, `limit_conn` |
| Server Banner Leak | ✗ Version fingerprinted | ✓ Banner suppressed | `server_tokens off` |
| TLS Configuration | Legacy protocols accepted | ✓ TLS 1.2/1.3 only | `ssl_protocols TLSv1.2 TLSv1.3` |
| HTTP Method Abuse | ✗ TRACE, DELETE allowed | ✓ `limit_except GET POST HEAD` | Method allowlist |

---

## Quick Start

```bash
npm install
npm run lab          # Start Docker containers (runs in background)
npm run scanner-api  # Start local scanner API (keep window open)
npm run dev:local    # Start React dev server (keep window open)
```

Open: http://127.0.0.1:5173

> Keep `scanner-api` running in one terminal and `dev:local` in another. The Docker lab runs in the background.

---

## Architecture

```
                    ┌─────────────────────────────────────────┐
                    │           Docker Lab                     │
                    │                                          │
  :8082  ───────────►  vulnerable   (bare Nginx, no hardening) │
                    │                                          │
  :8080  ───────────►  nginx proxy  ──► app backend            │
  :8443  ───────────►  (hardened)       (simple Node server)   │
                    │                                          │
                    │  certgen  (self-signed TLS cert on init) │
                    └─────────────────────────────────────────┘

  React frontend  ──►  scanner-api (Node)  ──►  Docker targets
  :5173               :8787                    :8082 / :8443
```

**Docker services:**

| Service | Role |
|---------|------|
| `vulnerable` | Bare Nginx static site, port 8082 |
| `nginx` | Hardened reverse proxy, ports 8080/8443 |
| `app` | Simple backend behind the hardened proxy |
| `certgen` | Generates a self-signed TLS certificate on first run |

---

## Environment Setup

Copy `.env.example` to `.env.local`:

```
VITE_APP_NAME=NginxGuard Open Source
VITE_LOCAL_ANALYSIS_MODE=deterministic
VITE_SCANNER_API_URL=http://127.0.0.1:8787
```

If the scanner API is not running, the frontend falls back to deterministic local profiles and shows that in the result notes.

---

## Lab Commands

```bash
npm run lab              # Start all Docker containers
npm run lab:stop         # Stop all containers
npm run lab:status       # Check container status
npm run lab:reload       # Reload Nginx config without restart

npm run lab:logs         # All container logs
npm run lab:logs:secure      # Hardened target logs only
npm run lab:logs:vulnerable  # Vulnerable target logs only

npm run lab:test:secure      # curl test against hardened target
npm run lab:test:vulnerable  # curl test against vulnerable target
```

Verify hardened headers directly:

```bash
curl -k -I https://localhost:8443
```

---

## UI Pages

| Page | URL | Purpose |
|------|-----|---------|
| Attack Simulator | `/` | Fire probes, view terminal output, diff headers |
| Validation Probes | `/validation-probes` | Automated checks against both targets |
| Live Lab Logs | `/live-lab-logs` | Real-time Docker/Nginx log stream |
| Lab Config Editor | `/lab-config-editor` | Edit Nginx config in the browser, apply, reload |
| Command Tests | `/command-tests` | Validated curl commands with expected outputs |

---

## Recommended Classroom Flow

```
1.  Open the Attack Simulator and explain vulnerable vs hardened.
2.  Fire attacks one by one — show the terminal output and header diff.
3.  Open Live Lab Logs with "Requests only" mode — walk through the request timeline.
4.  Open Lab Config Editor.
5.  Toggle a header off in the form builder, apply, reload Nginx.
6.  Re-run the relevant attack to show the header is now missing.
7.  Toggle it back, reload, re-run to prove the fix.
```

---

## 8-Minute Demo (Windows PowerShell)

Run the full proof script — shows before/after headers, TLS proof, active config, and Docker logs:

```powershell
powershell -ExecutionPolicy Bypass -File .\demo.ps1 all
```

Run individual sections:

```powershell
.\demo.ps1 before   # Vulnerable headers
.\demo.ps1 after    # Hardened headers
.\demo.ps1 tls      # TLS protocol check
.\demo.ps1 config   # Active Nginx config
.\demo.ps1 logs     # Recent access logs
```

---

## Key Files

```
nginx-lab/nginx/conf.d/default.conf       Hardened reverse proxy config
nginx-lab/vulnerable/conf.d/default.conf  Vulnerable baseline config
nginx-lab/docker-compose.yml              Docker lab definition
server/scanner-server.mjs                 Local scanner and lab API
src/                                      React frontend
demo.ps1                                  Windows PowerShell demo script
```

---

## Production Readiness Notes

This lab uses a self-signed certificate for repeatable local testing. Before deploying to production:

- Replace the self-signed certificate with one from Let's Encrypt or a trusted CA.
- Mount production certificates into the container — do not commit them to Git.
- Keep `ssl_protocols TLSv1.3;` unless you need TLS 1.2 for legacy client support.
- Review the CSP policy for your actual frontend and backend domains before going live.
- Run `npm run check` (lint + typecheck + build) before every push.
- Keep `logs/`, `.env.local`, `dist/`, `node_modules/`, and generated certificates out of Git.

---

## Build and Quality Checks

```bash
npm run check    # lint + typecheck + production build
npm run build    # production build only
npm run preview  # serve the production build locally
```

---

## License

Open source. See LICENSE for details.

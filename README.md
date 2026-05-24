# NginxGuard Open Source

Docker-based Vite/React security lab for teaching, presenting, and documenting secure Nginx reverse proxy implementation patterns.

This repository is safe to publish to GitHub. Generated certificates, logs, build output, local environment files, and dependencies are ignored.

## Quick Start

Run this from the project root:

```bash
npm install
npm run lab
npm run scanner-api
npm run dev:local
```

Open http://127.0.0.1:5173

Keep `npm run scanner-api` running in one PowerShell window and `npm run dev:local` running in another. The Docker lab keeps running in the background after `npm run lab`.

## Docker Lab Architecture

NginxGuard intentionally runs two local websites. They are not redundant; they are a before/after comparison.

```text
http://localhost:8082      weak baseline target
https://localhost:8443     hardened secure target
http://localhost:8080      HTTP endpoint that redirects to HTTPS secure target
```

Why two websites:

- The weak baseline target shows a default-style Nginx deployment with missing controls.
- The hardened target shows the same lesson after Nginx reverse proxy hardening is applied.
- The tester, validation probes, and logs compare both sides so students can prove the fix, not just read theory.

Docker services:

```text
vulnerable   weak baseline Nginx static site on port 8082
nginx        hardened Nginx reverse proxy on ports 8080/8443
app          simple backend app behind the hardened proxy
certgen      creates a local self-signed certificate
```

## Environment

Copy `.env.example` to `.env.local` for local development:

```env
VITE_APP_NAME=NginxGuard Open Source
VITE_LOCAL_ANALYSIS_MODE=deterministic
VITE_SCANNER_API_URL=http://127.0.0.1:8787
```

Website Tester uses the local Node scanner API at `VITE_SCANNER_API_URL`. If the API is not running, it falls back to deterministic local profiles and shows that in the result notes. The old `/scanner` URL redirects to `/real-test` so there is only one scanner workflow in the UI.

## Checks

```bash
npm run check
```

This runs lint, typecheck, and production build.

## Production Build

```bash
npm run build
npm run preview
```

## Production Readiness Notes

The Docker lab uses a local self-signed certificate for repeatable classroom testing. For a real production deployment:

- Replace the self-signed certificate with a certificate from Let's Encrypt or another trusted CA.
- Mount production certificates into the Nginx container instead of committing them.
- Keep `ssl_protocols TLSv1.3;` unless your deployment requires legacy client support.
- Review CSP for the real frontend/backend domains before going live.
- Keep logs, `.env.local`, generated certificates, `node_modules`, and `dist` out of Git.
- Run `npm run check` before pushing.

Important files:

```text
nginx-lab/nginx/conf.d/default.conf       hardened reverse proxy config
nginx-lab/vulnerable/conf.d/default.conf  weak baseline comparison target
nginx-lab/docker-compose.yml              local Docker lab
server/scanner-server.mjs                 local scanner and lab API
src/                                      React frontend
demo.ps1                                  Windows presentation proof script
```

## One-Click Header Proof

Start the local Nginx lab:

```bash
npm run lab
```

Then open the app and go to:

```text
http://127.0.0.1:5173/one-click-vuln-runner
```

Click **Run All Checks**.

Lab targets:

- Weak baseline HTTP target: http://localhost:8082
- Hardened HTTPS target: https://localhost:8443
- Secure HTTP redirect: http://localhost:8080

Stop the lab:

```bash
npm run lab:stop
```

Verify hardened headers directly:

```bash
curl -k -I https://localhost:8443
```

## Presentation Pages

- Validation probes: http://127.0.0.1:5173/validation-probes
- Live Docker/Nginx logs: http://127.0.0.1:5173/live-lab-logs
- Lab config editor: http://127.0.0.1:5173/lab-config-editor
- Validated test commands: http://127.0.0.1:5173/command-tests

Recommended classroom flow:

```text
1. Open Vuln Lab and explain the weak baseline vs hardened reverse proxy.
2. Open Validated Test Commands and run demo.ps1 all.
3. Open Live Lab Logs with Requests only enabled and show the human-readable request timeline.
4. Open Lab Config Editor.
5. Toggle required headers in the form builder.
6. Apply form to config, save, run nginx -t, restart.
7. Re-run Website Tester or Validation Probes to prove the result changed.
```

Useful lab commands:

```bash
npm run lab:status
npm run lab:logs
npm run lab:logs:secure
npm run lab:logs:vulnerable
npm run lab:test:secure
npm run lab:test:vulnerable
npm run lab:reload
```

## 8-Minute Demo Command

On Windows PowerShell, use the direct demo script. It prints clean before/after proof, TLS proof, active config proof, and Docker log proof:

```powershell
powershell -ExecutionPolicy Bypass -File .\demo.ps1 all
```

Run one section at a time:

```powershell
powershell -ExecutionPolicy Bypass -File .\demo.ps1 before
powershell -ExecutionPolicy Bypass -File .\demo.ps1 after
powershell -ExecutionPolicy Bypass -File .\demo.ps1 tls
powershell -ExecutionPolicy Bypass -File .\demo.ps1 config
powershell -ExecutionPolicy Bypass -File .\demo.ps1 logs
```

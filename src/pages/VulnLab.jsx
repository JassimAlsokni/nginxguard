import { useState } from "react";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowRight,
  BarChart2,
  Check,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  Eye,
  Lock,
  Play,
  Radar,
  Settings,
  Shield,
  Terminal,
} from "lucide-react";
import { Link } from "react-router-dom";

function CopyBtn({ text }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={() => {
        navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 1600);
      }}
      className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1 transition-colors flex-shrink-0"
    >
      {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
      {copied ? "Copied" : "Copy"}
    </button>
  );
}

function CodeBlock({ code, label }) {
  return (
    <div className="rounded-xl overflow-hidden border border-border">
      {label && (
        <div className="flex items-center justify-between px-4 py-2 bg-secondary/30 border-b border-border">
          <span className="text-xs font-mono text-muted-foreground">{label}</span>
          <CopyBtn text={code} />
        </div>
      )}
      <pre className="p-4 text-xs font-mono text-foreground/90 overflow-x-auto bg-background/50 leading-relaxed whitespace-pre">
        {code}
      </pre>
    </div>
  );
}

function Section({ title, icon: SectionIcon, color = "border-border", children, defaultOpen }) {
  const [open, setOpen] = useState(defaultOpen || false);
  const Icon = SectionIcon;

  return (
    <div className={`bg-card/80 border ${color} rounded-2xl overflow-hidden`}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between p-5 hover:bg-secondary/20 transition-colors text-left"
      >
        <div className="flex items-center gap-3">
          <Icon className="w-5 h-5 text-foreground" />
          <h3 className="font-bold text-foreground">{title}</h3>
        </div>
        {open ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
      </button>
      {open && <div className="border-t border-border p-5 space-y-4">{children}</div>}
    </div>
  );
}

const runCommands = `# Run from the repository root
npm install
npm run lab
npm run scanner-api
npm run dev:local

# Main pages
http://127.0.0.1:5173/vuln-lab
http://127.0.0.1:5173/command-tests
http://127.0.0.1:5173/live-lab-logs

# Lab targets
http://localhost:8082
https://localhost:8443`;

const proofCommands = `# Complete validation in PowerShell
powershell -ExecutionPolicy Bypass -File .\\demo.ps1 all

# Run one proof section at a time
powershell -ExecutionPolicy Bypass -File .\\demo.ps1 before
powershell -ExecutionPolicy Bypass -File .\\demo.ps1 after
powershell -ExecutionPolicy Bypass -File .\\demo.ps1 tls
powershell -ExecutionPolicy Bypass -File .\\demo.ps1 config
powershell -ExecutionPolicy Bypass -File .\\demo.ps1 logs`;

const dockerComposeOverview = `services:
  certgen:
    image: alpine:3.20
    command: creates local self-signed certs for classroom testing

  app:
    image: node:20-alpine
    expose:
      - "3000"

  nginx:
    image: nginx:alpine
    ports:
      - "8080:80"
      - "8443:443"
    proxy_pass: http://app:3000
    logs: nginx-lab/logs/secure

  vulnerable:
    image: nginx:alpine
    ports:
      - "8082:80"
    root: nginx-lab/vulnerable/html
    logs: nginx-lab/logs/vulnerable`;

const weakNginxConfig = `server {
    listen 80;
    server_name localhost;
    server_tokens on;

    access_log /var/log/nginx/access.log;
    access_log /dev/stdout;
    error_log /var/log/nginx/error.log warn;
    error_log /dev/stderr warn;

    add_header Access-Control-Allow-Origin "*";

    location / {
        root /usr/share/nginx/html;
        index index.html;
    }
}`;

const hardenedNginxConfig = `limit_req_zone $binary_remote_addr zone=general:10m rate=10r/s;
limit_conn_zone $binary_remote_addr zone=addr:10m;

server {
    listen 80;
    server_name localhost;
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl;
    http2 on;
    server_name localhost;
    server_tokens off;

    ssl_certificate /etc/nginx/certs/selfsigned.crt;
    ssl_certificate_key /etc/nginx/certs/selfsigned.key;
    ssl_protocols TLSv1.3;
    ssl_session_tickets off;

    add_header Strict-Transport-Security "max-age=63072000; includeSubDomains; preload" always;
    add_header Content-Security-Policy "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'self'; frame-ancestors 'none';" always;
    add_header X-Frame-Options "DENY" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;
    add_header Permissions-Policy "camera=(), microphone=(), geolocation=(), payment=()" always;
    add_header Cross-Origin-Opener-Policy "same-origin" always;

    location ~ /\\.(?!well-known) {
        deny all;
    }

    location ~* \\.(env|git|htaccess|sql|bak|config)$ {
        deny all;
    }

    location / {
        limit_req zone=general burst=20 nodelay;
        limit_conn addr 10;
        proxy_pass http://app:3000;
    }
}`;

const baselineHtml = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Northwind Staff Portal</title>
  </head>
  <body>
    <header>Northwind Staff Portal</header>
    <main>
      <h1>Operations dashboard</h1>
      <p>Internal staff view for tickets, messages, and service notes.</p>

      <section>
        <h2>Quick login</h2>
        <input id="email" value="admin@example.local" />
        <input id="password" type="password" value="password123" />
        <button onclick="login()">Sign in</button>
        <div id="loginStatus">Waiting for staff login.</div>
      </section>

      <section>
        <h2>Ticket comment preview</h2>
        <textarea id="comment" placeholder="Example: <img src=x onerror='alert(1)'>"></textarea>
        <button onclick="postComment()">Preview comment</button>
        <div id="output"></div>
      </section>
    </main>

    <script>
      function login() {
        document.getElementById("loginStatus").textContent =
          "Login request accepted by the legacy target.";
      }
      function postComment() {
        document.getElementById("output").innerHTML =
          document.getElementById("comment").value || "No comment entered.";
      }
    </script>
  </body>
</html>`;

const headerCompareCommands = `# Header comparison
curl.exe -I http://localhost:8082
curl.exe -k -I https://localhost:8443

# TLS version proof
curl.exe -k -I --tlsv1.3 --tls-max 1.3 https://localhost:8443
curl.exe -k -I --tlsv1.2 --tls-max 1.2 https://localhost:8443

# Show only security headers
$weak = curl.exe -s -I http://localhost:8082
$hard = curl.exe -k -s -I https://localhost:8443

"=== BASELINE ==="
$weak | Select-String -Pattern "server:|strict|content-security|frame|content-type-options|referrer|permission|cross-origin" -CaseSensitive:$false

"=== HARDENED ==="
$hard | Select-String -Pattern "server:|strict|content-security|frame|content-type-options|referrer|permission|cross-origin" -CaseSensitive:$false`;

const requestProbeCommands = `# Local request probes for log evidence
curl.exe -I http://localhost:8082/.env
curl.exe -k -I https://localhost:8443/.env

curl.exe -I "http://localhost:8082/login"
curl.exe -k -I "https://localhost:8443/login"

1..30 | ForEach-Object {
  curl.exe -s -o NUL -w "%{http_code} baseline request $_\`n" http://localhost:8082/login
}

1..30 | ForEach-Object {
  curl.exe -k -s -o NUL -w "%{http_code} hardened request $_\`n" https://localhost:8443/login
}`;

const browserMarkerCommands = `# Browser marker validation

1. Open http://localhost:8082
2. Paste this marker into the ticket comment preview:
   <img src=x onerror="document.body.dataset.marker='inline-handler-ran'">
3. Click Preview comment.
4. Baseline result: inline handler can run because CSP is absent.

Repeat on https://localhost:8443.
Hardened result: CSP blocks the inline handler and DevTools shows a CSP block message.`;

const logCommands = `# Nginx config and log checks
docker compose -f nginx-lab/docker-compose.yml ps
docker compose -f nginx-lab/docker-compose.yml exec -T nginx nginx -t
docker compose -f nginx-lab/docker-compose.yml exec -T vulnerable nginx -t
docker compose -f nginx-lab/docker-compose.yml exec -T nginx nginx -T
docker compose -f nginx-lab/docker-compose.yml logs --tail=30 nginx
docker compose -f nginx-lab/docker-compose.yml logs --tail=30 vulnerable`;

const presenterScript = `1. Open the lab page and name the two targets.
   8082 is the weak baseline. 8443 is the hardened reverse proxy.

2. Show the baseline headers.
   It is HTTP only, exposes the Nginx version, and does not return the required security headers.

3. Show the hardened headers.
   TLS 1.3, HSTS, CSP, X-Frame-Options, nosniff, Referrer-Policy, Permissions-Policy, and hidden server version are visible.

4. Open Validated Test Commands.
   Run demo.ps1 all to print the same proof in a clean command format.

5. Open Live Logs with Requests only enabled.
   The timeline shows request method, path, status code, and the reason each request matters.

6. Open Config Editor.
   Change the required header form, apply it to the config, run nginx -t, restart, and rerun the proof.`;

const targetCards = [
  {
    title: "Weak Baseline",
    url: "http://localhost:8082",
    command: "curl.exe -I http://localhost:8082",
    tone: "border-amber-500/25 bg-amber-500/10 text-amber-300",
    meta: "HTTP only, version visible, wildcard CORS, missing required headers",
  },
  {
    title: "Hardened Reverse Proxy",
    url: "https://localhost:8443",
    command: "curl.exe -k -I https://localhost:8443",
    tone: "border-primary/25 bg-primary/10 text-primary",
    meta: "TLS 1.3, required headers, hidden version, rate limit, protected paths",
  },
];

const showcaseSteps = [
  {
    title: "Start",
    text: "Run the Docker lab, scanner API, and Vite app from the repository root.",
    command: "npm run lab",
  },
  {
    title: "Compare",
    text: "Open both targets and show the visible before/after behavior.",
    command: "8082 vs 8443",
  },
  {
    title: "Validate",
    text: "Run the command proof page and review the actual headers returned by Nginx.",
    command: "demo.ps1 all",
  },
  {
    title: "Explain",
    text: "Use Live Logs to connect each request to the response and the Nginx control.",
    command: "Requests only",
  },
];

const toolLinks = [
  { path: "/command-tests", icon: Terminal, color: "text-primary", bg: "bg-primary/10 border-primary/20", label: "Test Commands", desc: "All validated commands for the report, presentation, and GitHub handoff." },
  { path: "/one-click-vuln-runner", icon: CheckSquare, color: "text-blue-400", bg: "bg-blue-500/10 border-blue-500/20", label: "Header Proof", desc: "One-click comparison of the weak baseline and hardened reverse proxy." },
  { path: "/validation-probes", icon: Radar, color: "text-amber-300", bg: "bg-amber-500/10 border-amber-500/20", label: "Validation Probes", desc: "Visual request probes with command, response, and JSON evidence." },
  { path: "/live-lab-logs", icon: Terminal, color: "text-cyan-400", bg: "bg-cyan-500/10 border-cyan-500/20", label: "Live Logs", desc: "Human-readable request timeline with an option to hide service noise." },
  { path: "/lab-config-editor", icon: Settings, color: "text-emerald-400", bg: "bg-emerald-500/10 border-emerald-500/20", label: "Config Editor", desc: "Edit required headers with a form, test nginx -t, and restart Docker." },
  { path: "/rate-limit-viz", icon: BarChart2, color: "text-orange-400", bg: "bg-orange-500/10 border-orange-500/20", label: "Rate Limit View", desc: "Explain request throttling without relying only on terminal output." },
];

const weakPoints = [
  "HTTP only on port 8082",
  "Nginx version exposed",
  "Wildcard CORS header",
  "No HSTS",
  "No CSP",
  "No X-Frame-Options",
  "No nosniff header",
  "No edge rate limit",
];

const hardenedPoints = [
  "HTTPS on port 8443",
  "TLS 1.3 enforced",
  "HSTS enabled",
  "CSP with frame-ancestors none",
  "X-Frame-Options DENY",
  "X-Content-Type-Options nosniff",
  "Referrer and Permissions policies",
  "Rate limit and sensitive path blocks",
];

const comparisonRows = [
  ["TLS", "No HTTPS", "TLS 1.3 only"],
  ["HSTS", "Missing", "max-age=63072000 with preload"],
  ["CSP", "Missing", "default-src self, object-src none, frame-ancestors none"],
  ["Clickjacking", "Can be framed", "X-Frame-Options DENY"],
  ["MIME sniffing", "No nosniff header", "X-Content-Type-Options nosniff"],
  ["Version disclosure", "Server version visible", "server_tokens off"],
  ["Rate limiting", "No edge throttle", "10 requests per second with burst 20"],
  ["Sensitive paths", "No dedicated block rule", ".env, .git, backup, and config paths blocked"],
];

export default function VulnLab() {
  return (
    <div className="p-6 lg:p-10 max-w-6xl mx-auto space-y-6">
      <div className="mb-2">
        <div className="flex items-center gap-3 mb-3">
          <div className="w-12 h-12 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center">
            <Shield className="w-6 h-6 text-primary" />
          </div>
          <div>
            <h1 className="text-3xl font-bold text-foreground">Nginx Implementation Lab</h1>
            <p className="text-muted-foreground">
              Compare a weak Nginx baseline with a hardened reverse proxy using Docker, commands, logs, and response evidence.
            </p>
          </div>
        </div>
        <div className="p-4 bg-secondary/30 border border-border rounded-xl flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-400 flex-shrink-0 mt-0.5" />
          <p className="text-sm text-foreground/75 leading-relaxed">
            All validation traffic stays on localhost. The weak target exists only to make the before-state measurable, while the hardened target proves the required TLS and header controls.
          </p>
        </div>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="grid xl:grid-cols-[1.25fr_0.75fr] gap-4"
      >
        <div className="bg-card/80 border border-primary/20 rounded-2xl p-5 space-y-5">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <div>
              <p className="text-xs uppercase tracking-wider text-primary font-semibold">Showcase path</p>
              <h2 className="text-xl font-bold text-foreground mt-1">Eight-minute implementation demo</h2>
              <p className="text-sm text-muted-foreground mt-1">
                Show the running targets, execute the proof commands, then use logs and config editor evidence for the report.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                to="/command-tests"
                className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 transition-colors"
              >
                Test commands <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/validation-probes"
                className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-secondary border border-border text-sm font-semibold text-foreground hover:bg-secondary/80 transition-colors"
              >
                Validation probes <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>

          <div className="grid md:grid-cols-4 gap-3">
            {showcaseSteps.map((step, index) => (
              <div key={step.title} className="border border-border rounded-xl p-3 bg-background/25">
                <div className="w-7 h-7 rounded-lg bg-primary/10 border border-primary/20 text-primary flex items-center justify-center text-xs font-bold mb-3">
                  {index + 1}
                </div>
                <h3 className="text-sm font-bold text-foreground">{step.title}</h3>
                <p className="text-xs text-muted-foreground mt-1 leading-relaxed">{step.text}</p>
                <code className="block text-[11px] font-mono text-primary mt-3 break-all">{step.command}</code>
              </div>
            ))}
          </div>

          <CodeBlock label="run commands" code={runCommands} />
        </div>

        <div className="space-y-3">
          {targetCards.map((target) => (
            <div key={target.url} className={`border rounded-2xl p-4 ${target.tone}`}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-bold text-sm">{target.title}</h3>
                  <p className="text-xs opacity-80 mt-1">{target.meta}</p>
                </div>
                <a href={target.url} target="_blank" rel="noopener noreferrer" className="p-2 rounded-lg bg-background/35 hover:bg-background/50 transition-colors">
                  <ExternalLink className="w-4 h-4" />
                </a>
              </div>
              <div className="mt-3 rounded-lg border border-current/20 bg-background/30 overflow-hidden">
                <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-current/15">
                  <span className="text-[11px] font-mono opacity-80">{target.url}</span>
                  <CopyBtn text={target.command} />
                </div>
                <pre className="p-3 text-[11px] font-mono overflow-x-auto whitespace-pre-wrap">{target.command}</pre>
              </div>
            </div>
          ))}
        </div>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="grid md:grid-cols-3 gap-4"
      >
        {toolLinks.map((tool) => (
          <Link key={tool.path} to={tool.path} className={`block border rounded-2xl p-5 hover:scale-[1.02] transition-all duration-200 group ${tool.bg}`}>
            <div className="flex items-center gap-2 mb-2">
              <tool.icon className={`w-5 h-5 ${tool.color}`} />
              <h3 className={`font-bold text-sm ${tool.color}`}>{tool.label}</h3>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed mb-3">{tool.desc}</p>
            <span className={`text-xs flex items-center gap-1 group-hover:gap-2 transition-all font-medium ${tool.color}`}>
              Open <ArrowRight className="w-3 h-3" />
            </span>
          </Link>
        ))}
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="grid md:grid-cols-2 gap-4"
      >
        <div className="bg-amber-500/5 border border-amber-500/20 rounded-2xl p-5">
          <div className="flex items-center gap-2 mb-3">
            <div className="w-3 h-3 rounded-full bg-amber-400" />
            <h3 className="font-bold text-amber-300">Weak Baseline - Port 8082</h3>
          </div>
          <ul className="space-y-1.5 text-xs text-foreground/70">
            {weakPoints.map((item) => (
              <li key={item} className="flex gap-2"><span className="text-amber-300">Check</span>{item}</li>
            ))}
          </ul>
        </div>

        <div className="bg-primary/5 border border-primary/20 rounded-2xl p-5">
          <div className="flex items-center gap-2 mb-3">
            <div className="w-3 h-3 rounded-full bg-primary" />
            <h3 className="font-bold text-primary">Hardened Reverse Proxy - Port 8443</h3>
          </div>
          <ul className="space-y-1.5 text-xs text-foreground/70">
            {hardenedPoints.map((item) => (
              <li key={item} className="flex gap-2"><span className="text-primary">OK</span>{item}</li>
            ))}
          </ul>
        </div>
      </motion.div>

      <Section title="Step 1 - Run The Lab" icon={Terminal} color="border-blue-500/20" defaultOpen>
        <p className="text-sm text-foreground/80">
          Start Docker first, then run these commands from the repository root. Keep the scanner API and Vite dev server windows open.
        </p>
        <CodeBlock label="PowerShell" code={runCommands} />
      </Section>

      <Section title="Step 2 - Run Validated Commands" icon={Play} color="border-primary/20" defaultOpen>
        <p className="text-sm text-foreground/80">
          These commands were built for the report and presentation. They print before-state headers, after-state headers, TLS proof, running Nginx config, and request logs.
        </p>
        <CodeBlock label="PowerShell proof script" code={proofCommands} />
      </Section>

      <Section title="Docker Services" icon={Play}>
        <CodeBlock label="nginx-lab/docker-compose.yml summary" code={dockerComposeOverview} />
      </Section>

      <Section title="Nginx Config Evidence" icon={Shield}>
        <p className="text-sm text-foreground/80">
          The baseline exposes the missing controls. The hardened reverse proxy enforces TLS 1.3, security headers, sensitive-path blocking, and proxying to the backend app.
        </p>
        <CodeBlock label="nginx-lab/vulnerable/conf.d/default.conf" code={weakNginxConfig} />
        <CodeBlock label="nginx-lab/nginx/conf.d/default.conf" code={hardenedNginxConfig} />
      </Section>

      <Section title="Realistic Baseline Page" icon={Eye}>
        <p className="text-sm text-foreground/80">
          The weak target looks like a small staff portal instead of a banner page. That makes the before/after evidence easier to explain.
        </p>
        <CodeBlock label="nginx-lab/vulnerable/html/index.html" code={baselineHtml} />
      </Section>

      <Section title="Request And Header Tests" icon={Terminal}>
        <p className="text-sm text-foreground/80">
          Use these for manual verification when you do not want to run the full proof script.
        </p>
        <CodeBlock label="headers and TLS" code={headerCompareCommands} />
        <CodeBlock label="local request probes" code={requestProbeCommands} />
        <CodeBlock label="browser CSP marker" code={browserMarkerCommands} />
        <CodeBlock label="Docker and Nginx logs" code={logCommands} />
      </Section>

      <Section title="Presenter Script" icon={Play}>
        <CodeBlock label="what to say" code={presenterScript} />
      </Section>

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.2 }}
        className="bg-card/80 border border-border rounded-2xl p-6 overflow-x-auto"
      >
        <h2 className="font-bold text-foreground mb-4 flex items-center gap-2">
          <Lock className="w-5 h-5 text-primary" /> Requirement Coverage
        </h2>
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-border">
              <th className="text-left py-2 pr-4 text-muted-foreground font-semibold">Control</th>
              <th className="text-left py-2 pr-4 text-amber-300 font-semibold">Weak Baseline</th>
              <th className="text-left py-2 text-primary font-semibold">Hardened Reverse Proxy</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {comparisonRows.map(([control, weak, hardened]) => (
              <tr key={control}>
                <td className="py-2.5 pr-4 font-medium text-foreground">{control}</td>
                <td className="py-2.5 pr-4 text-amber-300">{weak}</td>
                <td className="py-2.5 text-primary">{hardened}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </motion.div>
    </div>
  );
}

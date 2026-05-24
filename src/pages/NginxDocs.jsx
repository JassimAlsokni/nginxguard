import DocSection, { CodeBlock } from "@/components/docs/DocSection";
import { ArrowRight, FileText, Folder, MonitorSmartphone, Server, Shield, Zap } from "lucide-react";

export default function NginxDocs() {
  return (
    <div className="p-6 lg:p-10 max-w-4xl mx-auto space-y-6">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-foreground mb-1">Nginx Project Documentation</h1>
        <p className="text-muted-foreground">Valid implementation notes for this Docker-based reverse proxy lab.</p>
      </div>

      <DocSection title="Implementation Scope" icon={Server} defaultOpen>
        <p className="text-sm text-foreground/80 leading-relaxed">
          NginxGuard implements Nginx as a secure reverse proxy in Docker. The secure Nginx container receives HTTPS
          traffic on port 8443, applies TLS and security headers, then forwards the request to the backend app container.
          A separate weak-baseline Nginx container is included only for before-and-after comparison.
        </p>
        <CodeBlock
          label="Runtime architecture"
          code={`Browser
  -> https://localhost:8443
  -> secure nginx container
  -> proxy_pass http://app:3000
  -> Node backend app

Browser
  -> http://localhost:8082
  -> weak baseline nginx container`}
        />
      </DocSection>

      <DocSection title="Docker Services" icon={Folder}>
        <p className="text-sm text-foreground/80 mb-3">
          The implementation uses Docker Compose. Nginx is not installed on the host machine.
        </p>
        <CodeBlock
          label="Services"
          code={`nginx        hardened reverse proxy on 8080 and 8443
app          Node backend served behind the hardened proxy
vulnerable   weak baseline Nginx target on 8082
certgen      creates the local self-signed certificate for the lab`}
        />
        <CodeBlock
          label="Start and inspect"
          code={`npm run lab
docker compose -f nginx-lab/docker-compose.yml ps
docker compose -f nginx-lab/docker-compose.yml logs --tail=20 nginx`}
        />
      </DocSection>

      <DocSection title="Important Files" icon={FileText}>
        <CodeBlock
          label="Project structure"
          code={`nginx-lab/docker-compose.yml
nginx-lab/nginx/conf.d/default.conf
nginx-lab/vulnerable/conf.d/default.conf
nginx-lab/vulnerable/html/index.html
nginx-lab/app/server.js
server/scanner-server.mjs
src/`}
        />
      </DocSection>

      <DocSection title="Secure Reverse Proxy" icon={ArrowRight}>
        <p className="text-sm text-foreground/80 mb-3">
          The hardened proxy configuration is in <code className="text-primary">nginx-lab/nginx/conf.d/default.conf</code>.
          These are the important implementation lines:
        </p>
        <CodeBlock
          label="Hardened Nginx config"
          code={`server_tokens off;
ssl_protocols TLSv1.3;

add_header Strict-Transport-Security "max-age=63072000; includeSubDomains; preload" always;
add_header Content-Security-Policy "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'self'; frame-ancestors 'none';" always;
add_header X-Frame-Options "DENY" always;
add_header X-Content-Type-Options "nosniff" always;
add_header Referrer-Policy "strict-origin-when-cross-origin" always;
add_header Permissions-Policy "camera=(), microphone=(), geolocation=(), payment=()" always;

location / {
    limit_req zone=general burst=20 nodelay;
    limit_conn addr 10;
    proxy_pass http://app:3000;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
}`}
        />
      </DocSection>

      <DocSection title="Baseline Comparison" icon={Shield}>
        <p className="text-sm text-foreground/80 mb-3">
          The baseline target is intentionally weak. It is not production code. It exists to prove what changes after
          hardening.
        </p>
        <CodeBlock
          label="Baseline config characteristics"
          code={`server_tokens on;
add_header Access-Control-Allow-Origin "*";

# Missing by design:
# Strict-Transport-Security
# Content-Security-Policy
# X-Frame-Options
# TLS enforcement`}
        />
      </DocSection>

      <DocSection title="Logs" icon={MonitorSmartphone}>
        <p className="text-sm text-foreground/80 mb-3">
          Nginx writes request logs to Docker stdout for demos and to mounted log files for the Live Logs page.
        </p>
        <CodeBlock
          label="Log commands"
          code={`docker compose -f nginx-lab/docker-compose.yml logs --tail=20 nginx
docker compose -f nginx-lab/docker-compose.yml logs --tail=20 vulnerable

nginx-lab/logs/secure/access.log
nginx-lab/logs/vulnerable/access.log`}
        />
      </DocSection>

      <DocSection title="Clean Proof Commands" icon={Zap}>
        <p className="text-sm text-foreground/80 mb-3">
          For report evidence or a short presentation, use the PowerShell script instead of long manual commands.
        </p>
        <CodeBlock
          label="Windows proof script"
          code={`powershell -ExecutionPolicy Bypass -File .\\demo.ps1 before
powershell -ExecutionPolicy Bypass -File .\\demo.ps1 after
powershell -ExecutionPolicy Bypass -File .\\demo.ps1 tls
powershell -ExecutionPolicy Bypass -File .\\demo.ps1 config
powershell -ExecutionPolicy Bypass -File .\\demo.ps1 logs`}
        />
      </DocSection>
    </div>
  );
}

import DocSection, { CodeBlock } from "@/components/docs/DocSection";
import { CheckCircle2, FileCode2, GitBranch, Play, ScrollText, Shield, Terminal } from "lucide-react";

const proofSteps = [
  {
    title: "Weak baseline target check",
    command: "powershell -ExecutionPolicy Bypass -File .\\demo.ps1 before",
    proves: "The weak target exposes the Nginx version, allows wildcard CORS, and does not return the required security headers.",
  },
  {
    title: "Hardened target check",
    command: "powershell -ExecutionPolicy Bypass -File .\\demo.ps1 after",
    proves: "The secure proxy hides the version and returns HSTS, CSP, X-Frame-Options, nosniff, Referrer-Policy, Permissions-Policy, and COOP.",
  },
  {
    title: "TLS enforcement check",
    command: "powershell -ExecutionPolicy Bypass -File .\\demo.ps1 tls",
    proves: "TLS 1.3 succeeds and TLS 1.2 is rejected.",
  },
  {
    title: "Active config check",
    command: "powershell -ExecutionPolicy Bypass -File .\\demo.ps1 config",
    proves: "The running Nginx container contains ssl_protocols TLSv1.3, proxy_pass http://app:3000, and the required header directives.",
  },
  {
    title: "Request log check",
    command: "powershell -ExecutionPolicy Bypass -File .\\demo.ps1 logs",
    proves: "Both the hardened and weak baseline containers receive real HTTP requests and write request logs.",
  },
];

export default function CommandTests() {
  return (
    <div className="p-6 lg:p-10 max-w-4xl mx-auto space-y-6">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-foreground mb-1">Validated Test Commands</h1>
        <p className="text-muted-foreground">
          Commands used to validate the reverse proxy, TLS 1.3 enforcement, security headers, Docker logs, and GitHub-ready build.
        </p>
      </div>

      <DocSection title="Full Validation" icon={Play} defaultOpen>
        <p className="text-sm text-foreground/80 mb-3">
          Run this after the lab is started. It prints all proof sections in a clean order.
        </p>
        <CodeBlock
          label="Complete validation"
          code={`npm run lab
powershell -ExecutionPolicy Bypass -File .\\demo.ps1 all`}
        />
      </DocSection>

      <DocSection title="Proof Commands" icon={Terminal}>
        <div className="space-y-4">
          {proofSteps.map((step) => (
            <div key={step.title} className="rounded-xl border border-border bg-secondary/20 p-4">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-foreground">{step.title}</p>
                  <p className="text-xs text-muted-foreground mt-1">{step.proves}</p>
                  <pre className="mt-3 rounded-lg border border-border bg-background/50 p-3 text-xs text-primary font-mono whitespace-pre-wrap break-all">
                    {step.command}
                  </pre>
                </div>
              </div>
            </div>
          ))}
        </div>
      </DocSection>

      <DocSection title="Raw Header Commands" icon={Shield}>
        <CodeBlock
          label="Before and after headers"
          code={`curl.exe -I http://localhost:8082
curl.exe -k -I https://localhost:8443
curl.exe -k -I --tlsv1.3 --tls-max 1.3 https://localhost:8443
curl.exe -k -I --tlsv1.2 --tls-max 1.2 https://localhost:8443`}
        />
      </DocSection>

      <DocSection title="Docker And Nginx Checks" icon={FileCode2}>
        <CodeBlock
          label="Container and config checks"
          code={`docker compose -f nginx-lab/docker-compose.yml ps
docker compose -f nginx-lab/docker-compose.yml exec -T nginx nginx -t
docker compose -f nginx-lab/docker-compose.yml exec -T vulnerable nginx -t
docker compose -f nginx-lab/docker-compose.yml exec -T nginx nginx -T`}
        />
      </DocSection>

      <DocSection title="Request Logs" icon={ScrollText}>
        <CodeBlock
          label="Readable request evidence"
          code={`docker compose -f nginx-lab/docker-compose.yml logs --tail=20 nginx
docker compose -f nginx-lab/docker-compose.yml logs --tail=20 vulnerable

# The Live Logs page can filter request lines only:
http://127.0.0.1:5173/live-lab-logs`}
        />
      </DocSection>

      <DocSection title="Repository Readiness" icon={GitBranch}>
        <CodeBlock
          label="Final checks before GitHub push"
          code={`npm run check
git init
git add .
git commit -m "Initial secure nginx reverse proxy lab"
git branch -M main
git remote add origin YOUR_GITHUB_REPO_URL
git push -u origin main`}
        />
      </DocSection>
    </div>
  );
}

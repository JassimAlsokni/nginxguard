import DocSection, { CodeBlock } from "@/components/docs/DocSection";
import { AlertTriangle, CheckCircle2, FileText, Key, Lock, Shield } from "lucide-react";

export default function SSLTLSGuide() {
  return (
    <div className="p-6 lg:p-10 max-w-4xl mx-auto space-y-6">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-foreground mb-1">TLS 1.3 Implementation</h1>
        <p className="text-muted-foreground">Project-specific TLS notes for the hardened Docker Nginx target.</p>
      </div>

      <DocSection title="What This Project Enforces" icon={Lock} defaultOpen>
        <p className="text-sm text-foreground/80 leading-relaxed">
          The secure target enforces TLS 1.3 only. This satisfies the mandatory TLS 1.3 requirement. The
          local lab uses a self-signed certificate for repeatable testing; production deployments should mount a real
          certificate from a trusted certificate authority.
        </p>
        <CodeBlock
          label="Current secure target"
          code={`https://localhost:8443

ssl_certificate     /etc/nginx/certs/selfsigned.crt;
ssl_certificate_key /etc/nginx/certs/selfsigned.key;
ssl_protocols       TLSv1.3;`}
        />
      </DocSection>

      <DocSection title="Why TLS 1.3" icon={Key}>
        <div className="space-y-2">
          {[
            "TLS 1.3 removes older weak protocol behavior and legacy cipher negotiation.",
            "The handshake is simpler and faster than older TLS versions.",
            "The lab proves enforcement by accepting TLS 1.3 and rejecting TLS 1.2.",
            "Nginx terminates TLS before forwarding safe traffic to the backend app container.",
          ].map((item) => (
            <div key={item} className="flex items-start gap-2 text-sm text-foreground/75">
              <CheckCircle2 className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
              {item}
            </div>
          ))}
        </div>
      </DocSection>

      <DocSection title="Certificate Generation" icon={FileText}>
        <p className="text-sm text-foreground/80 mb-3">
          The <code className="text-primary">certgen</code> service generates local certificate files if they do not
          already exist. These generated files are ignored by Git and should not be committed.
        </p>
        <CodeBlock
          label="Docker certificate flow"
          code={`certgen service
  -> creates nginx-lab/certs/selfsigned.crt
  -> creates nginx-lab/certs/selfsigned.key
  -> nginx mounts them read-only at /etc/nginx/certs/

Start or regenerate:
npm run lab`}
        />
      </DocSection>

      <DocSection title="Security Headers Over HTTPS" icon={Shield}>
        <p className="text-sm text-foreground/80 mb-3">
          TLS protects the transport. The following headers harden browser behavior after the HTTPS response is received:
        </p>
        <CodeBlock
          label="Headers added by secure Nginx"
          code={`Strict-Transport-Security: max-age=63072000; includeSubDomains; preload
Content-Security-Policy: default-src 'self'; ...; frame-ancestors 'none'
X-Frame-Options: DENY
X-Content-Type-Options: nosniff
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()
Cross-Origin-Opener-Policy: same-origin`}
        />
      </DocSection>

      <DocSection title="Proof Used In The Report" icon={CheckCircle2}>
        <p className="text-sm text-foreground/80 mb-3">
          These are the exact proof points used for validation. The PowerShell script prints clean output for screenshots.
        </p>
        <CodeBlock
          label="TLS proof commands"
          code={`powershell -ExecutionPolicy Bypass -File .\\demo.ps1 tls
powershell -ExecutionPolicy Bypass -File .\\demo.ps1 config

Expected result:
TLS 1.3 returns HTTP/1.1 200 OK
TLS 1.2 is rejected
Active config shows ssl_protocols TLSv1.3;`}
        />
      </DocSection>

      <DocSection title="Production Notes" icon={AlertTriangle}>
        <p className="text-sm text-foreground/80 mb-3">
          The source repository is production-ready as code, but the local certificate is only for testing. For a real
          deployment, replace the certificate and review the policy values for the real domain.
        </p>
        <CodeBlock
          label="Before production deployment"
          code={`Use a trusted public certificate, not the generated self-signed lab cert.
Mount certificate files into the Nginx container as secrets or read-only volumes.
Keep ssl_protocols TLSv1.3 unless legacy clients are explicitly required.
Review Content-Security-Policy for your real scripts, styles, images, and APIs.
Do not commit .env.local, certificate private keys, logs, node_modules, or dist.`}
        />
      </DocSection>
    </div>
  );
}

import DocSection, { CodeBlock } from "@/components/docs/DocSection";
import { Shield, Lock, Eye, MonitorSmartphone, AlertTriangle, FileWarning, Frame, Server } from "lucide-react";

const headers = [
  {
    title: "Strict-Transport-Security (HSTS)",
    icon: Lock,
    description: "HSTS tells browsers to always use HTTPS for your domain. After the first visit, the browser will refuse to connect over HTTP, preventing protocol downgrade attacks and cookie hijacking.",
    directives: [
      { name: "max-age", desc: "Time in seconds the browser should remember to use HTTPS. Minimum recommended: 31536000 (1 year)." },
      { name: "includeSubDomains", desc: "Applies the policy to all subdomains. Essential if any subdomain handles sensitive data." },
      { name: "preload", desc: "Allows submission to the HSTS Preload List, which is built into browsers. This prevents even the first HTTP request." },
    ],
    config: `add_header Strict-Transport-Security "max-age=63072000; includeSubDomains; preload" always;`,
    warning: "Once preloaded, removing HSTS requires submission to the removal list and takes months. Start with a shorter max-age for testing.",
  },
  {
    title: "Content-Security-Policy (CSP)",
    icon: Shield,
    description: "CSP is the most powerful security header. It defines which sources of content (scripts, styles, images, etc.) are allowed to load, providing a strong defense against XSS attacks.",
    directives: [
      { name: "default-src", desc: "Fallback for all resource types not explicitly defined. Start with 'self'." },
      { name: "script-src", desc: "Controls which scripts can execute. Avoid 'unsafe-inline' and 'unsafe-eval'." },
      { name: "style-src", desc: "Controls stylesheets. 'unsafe-inline' is often needed for frameworks but weakens CSP." },
      { name: "img-src", desc: "Controls image sources. Usually 'self' data: https: for external images." },
      { name: "connect-src", desc: "Controls fetch/XHR/WebSocket destinations." },
      { name: "frame-ancestors", desc: "Replaces X-Frame-Options. Controls who can embed your page in an iframe." },
    ],
    config: `add_header Content-Security-Policy "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; font-src 'self'; connect-src 'self'; frame-ancestors 'none';" always;`,
    warning: "CSP can break your site if too restrictive. Deploy with Content-Security-Policy-Report-Only first to identify issues.",
  },
  {
    title: "X-Frame-Options",
    icon: Frame,
    description: "Prevents your page from being embedded in iframes on other sites, which is the primary defense against clickjacking attacks.",
    directives: [
      { name: "DENY", desc: "Page cannot be displayed in an iframe at all. Most secure option." },
      { name: "SAMEORIGIN", desc: "Page can only be framed by pages on the same origin." },
    ],
    config: `add_header X-Frame-Options "DENY" always;`,
    warning: "X-Frame-Options is being replaced by CSP's frame-ancestors directive. Use both for maximum compatibility.",
  },
  {
    title: "X-Content-Type-Options",
    icon: FileWarning,
    description: "Prevents browsers from MIME-type sniffing, which can turn non-executable MIME types into executable content, leading to XSS attacks.",
    directives: [
      { name: "nosniff", desc: "The only valid value. Prevents the browser from guessing the content type." },
    ],
    config: `add_header X-Content-Type-Options "nosniff" always;`,
    warning: null,
  },
  {
    title: "Referrer-Policy",
    icon: Eye,
    description: "Controls how much referrer information is sent with requests. This protects user privacy and prevents leaking sensitive URL data.",
    directives: [
      { name: "no-referrer", desc: "Never send referrer information. Most private." },
      { name: "strict-origin", desc: "Send only the origin (domain) for cross-origin HTTPS requests." },
      { name: "strict-origin-when-cross-origin", desc: "Full URL for same-origin, origin-only for cross-origin. Recommended default." },
      { name: "same-origin", desc: "Full referrer for same-origin requests, none for cross-origin." },
    ],
    config: `add_header Referrer-Policy "strict-origin-when-cross-origin" always;`,
    warning: null,
  },
  {
    title: "Permissions-Policy",
    icon: MonitorSmartphone,
    description: "Controls which browser features and APIs can be used by the page. Replaces the older Feature-Policy header.",
    directives: [
      { name: "geolocation=()", desc: "Disable geolocation API." },
      { name: "microphone=()", desc: "Disable microphone access." },
      { name: "camera=()", desc: "Disable camera access." },
      { name: "payment=()", desc: "Disable Payment Request API." },
      { name: "usb=()", desc: "Disable WebUSB API." },
    ],
    config: `add_header Permissions-Policy "geolocation=(), microphone=(), camera=(), payment=(), usb=()" always;`,
    warning: "Only disable features you don't need. If your app uses the camera or microphone, allow those specifically.",
  },
  {
    title: "Server Version Hiding",
    icon: Server,
    description: "Nginx can expose its exact version in the Server response header. Hiding the version reduces easy fingerprinting and makes automated CVE matching less reliable.",
    directives: [
      { name: "server_tokens off", desc: "Removes the Nginx version from error pages and the Server header." },
      { name: "headers-more", desc: "Optional third-party module if you need to remove or rewrite the Server product name entirely." },
    ],
    config: `server_tokens off;

# Optional, requires ngx_headers_more:
# more_clear_headers Server;`,
    warning: "This is hardening, not a patch. You still need to update Nginx when security releases are published.",
  },
];

export default function SecurityHeaders() {
  return (
    <div className="p-6 lg:p-10 max-w-4xl mx-auto space-y-6">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-foreground mb-1">Security Headers Guide</h1>
        <p className="text-muted-foreground">Deep-dive into each HTTP security header for Nginx</p>
      </div>

      <div className="bg-primary/5 border border-primary/20 rounded-2xl p-6 mb-6">
        <h2 className="font-bold text-foreground mb-2">Why Security Headers Matter</h2>
        <p className="text-sm text-foreground/70 leading-relaxed">
          Security headers are HTTP response headers that instruct browsers to enable built-in security mechanisms.
          They form a critical layer of defense-in-depth against XSS, clickjacking, protocol downgrade, and data injection attacks.
          With Nginx, all headers should include the <code className="text-primary font-mono">always</code> directive
          to ensure they are sent on all response codes (including error pages).
        </p>
      </div>

      <div className="bg-card/80 border border-border rounded-2xl p-6 mb-6">
        <h2 className="font-bold text-foreground mb-2">Modernized Nginx Hardening Preset</h2>
        <p className="text-sm text-foreground/70 leading-relaxed mb-4">
          This preset keeps the useful hardening ideas from common Nginx security gists, but updates old browser headers for modern deployments.
          Prefer CSP over legacy XSS filters, hide version details, disable TLS tickets, and block sensitive dotfiles.
        </p>
        <CodeBlock
          label="nginx hardening snippet"
          code={`server_tokens off;

ssl_protocols TLSv1.2 TLSv1.3;
ssl_prefer_server_ciphers off;
ssl_session_cache shared:SSL:10m;
ssl_session_timeout 1d;
ssl_session_tickets off;
ssl_stapling on;
ssl_stapling_verify on;

add_header Strict-Transport-Security "max-age=63072000; includeSubDomains; preload" always;
add_header Content-Security-Policy "default-src 'self'; script-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none';" always;
add_header X-Frame-Options "DENY" always;
add_header X-Content-Type-Options "nosniff" always;
add_header Referrer-Policy "strict-origin-when-cross-origin" always;
add_header Permissions-Policy "geolocation=(), microphone=(), camera=(), payment=()" always;
add_header X-XSS-Protection "0" always;

location ~ /\\.(?!well-known) {
    deny all;
}
location ~* \\.(env|git|htaccess|sql|bak|config|ini|log)$ {
    deny all;
}`}
        />
      </div>

      {headers.map((h) => (
        <DocSection key={h.title} title={h.title} icon={h.icon}>
          <p className="text-sm text-foreground/80 leading-relaxed">{h.description}</p>

          <div className="mt-3">
            <p className="text-xs font-semibold text-primary mb-2">Directives</p>
            <div className="space-y-2">
              {h.directives.map((d) => (
                <div key={d.name} className="flex items-start gap-3 p-2.5 rounded-lg bg-secondary/30">
                  <code className="text-xs font-mono text-primary bg-primary/10 px-2 py-0.5 rounded flex-shrink-0">{d.name}</code>
                  <span className="text-xs text-foreground/70">{d.desc}</span>
                </div>
              ))}
            </div>
          </div>

          <CodeBlock label="Nginx Configuration" code={h.config} />

          {h.warning && (
            <div className="bg-destructive/10 border border-destructive/20 rounded-lg p-3 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-destructive mt-0.5 flex-shrink-0" />
              <p className="text-xs text-foreground/70">{h.warning}</p>
            </div>
          )}
        </DocSection>
      ))}
    </div>
  );
}

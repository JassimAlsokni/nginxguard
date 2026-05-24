import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { CheckCircle2, XCircle, AlertTriangle, Copy, Check, Zap, Code2 } from "lucide-react";
import { Button } from "@/components/ui/button";

const RULES = [
  {
    id: "server_tokens",
    severity: "high",
    label: "Server version hidden",
    test: (c) => /server_tokens\s+off/i.test(c),
    fix: "server_tokens off;",
    desc: "Prevents Nginx version disclosure which enables targeted CVE attacks.",
  },
  {
    id: "hsts",
    severity: "critical",
    label: "HSTS header present",
    test: (c) => /Strict-Transport-Security/i.test(c),
    fix: 'add_header Strict-Transport-Security "max-age=63072000; includeSubDomains; preload" always;',
    desc: "Forces browsers to always use HTTPS — prevents SSL stripping attacks.",
  },
  {
    id: "csp",
    severity: "critical",
    label: "Content-Security-Policy present",
    test: (c) => /Content-Security-Policy/i.test(c),
    fix: "add_header Content-Security-Policy \"default-src 'self'; script-src 'self'; object-src 'none';\" always;",
    desc: "Blocks XSS by restricting which scripts can execute on the page.",
  },
  {
    id: "xframe",
    severity: "high",
    label: "X-Frame-Options present",
    test: (c) => /X-Frame-Options/i.test(c),
    fix: 'add_header X-Frame-Options "DENY" always;',
    desc: "Prevents your site from being embedded in iframes (clickjacking).",
  },
  {
    id: "xcontent",
    severity: "medium",
    label: "X-Content-Type-Options present",
    test: (c) => /X-Content-Type-Options/i.test(c),
    fix: 'add_header X-Content-Type-Options "nosniff" always;',
    desc: "Stops MIME sniffing — browsers must respect declared content type.",
  },
  {
    id: "referrer",
    severity: "medium",
    label: "Referrer-Policy present",
    test: (c) => /Referrer-Policy/i.test(c),
    fix: 'add_header Referrer-Policy "strict-origin-when-cross-origin" always;',
    desc: "Controls how much referrer info is sent with requests.",
  },
  {
    id: "tls",
    severity: "critical",
    label: "TLS 1.3 configured",
    test: (c) => /ssl_protocols[^;]*TLSv1\.(2|3)/i.test(c),
    fix: "ssl_protocols TLSv1.3;",
    desc: "Only allow modern TLS — old protocols have known vulnerabilities.",
  },
  {
    id: "rate_limit",
    severity: "high",
    label: "Rate limiting configured",
    test: (c) => /limit_req_zone/i.test(c),
    fix: "limit_req_zone $binary_remote_addr zone=api:10m rate=10r/s;",
    desc: "Prevents brute-force attacks and DoS flooding.",
  },
  {
    id: "dotfiles",
    severity: "critical",
    label: "Dot-files blocked (.git, .env)",
    test: (c) => /location\s+~\s+\/\\?\\./.test(c),
    fix: "location ~ /\\.(?!well-known) { deny all; }",
    desc: "Prevents exposure of .git, .env, .htaccess files.",
  },
  {
    id: "unsafe_inline_cors",
    severity: "high",
    label: "No wildcard CORS (Access-Control-Allow-Origin *)",
    test: (c) => !/Access-Control-Allow-Origin\s+"?\*"?/i.test(c),
    fix: 'add_header Access-Control-Allow-Origin "https://yourdomain.com";',
    desc: "Wildcard CORS allows any website to read your responses.",
  },
  {
    id: "ssl_cert",
    severity: "medium",
    label: "SSL certificate configured",
    test: (c) => /ssl_certificate\s+[^;]+;/i.test(c),
    fix: "ssl_certificate /etc/letsencrypt/live/example.com/fullchain.pem;",
    desc: "HTTPS requires a valid certificate path to be set.",
  },
  {
    id: "no_listen_80_only",
    severity: "high",
    label: "HTTPS redirect from port 80",
    test: (c) => /listen\s+443/i.test(c) || /return\s+301\s+https/i.test(c),
    fix: "server { listen 80; return 301 https://$host$request_uri; }",
    desc: "Port 80 should redirect to HTTPS — not serve content directly.",
  },
];

const SAMPLE = `server {
    listen 80;
    server_name example.com;
    server_tokens off;

    add_header Strict-Transport-Security "max-age=63072000; includeSubDomains; preload" always;
    add_header Content-Security-Policy "default-src 'self';" always;
    add_header X-Frame-Options "DENY" always;

    ssl_protocols TLSv1.3;
    ssl_certificate /etc/letsencrypt/live/example.com/fullchain.pem;

    limit_req_zone $binary_remote_addr zone=api:10m rate=10r/s;

    location / {
        limit_req zone=api burst=20 nodelay;
        proxy_pass http://backend;
    }

    location ~ /\\.(?!well-known) { deny all; }
}`;

const severityOrder = { critical: 0, high: 1, medium: 2 };
const severityColor = {
  critical: { badge: "bg-red-500/10 text-red-400 border-red-500/20", icon: "text-red-400" },
  high:     { badge: "bg-orange-500/10 text-orange-400 border-orange-500/20", icon: "text-orange-400" },
  medium:   { badge: "bg-yellow-500/10 text-yellow-400 border-yellow-500/20", icon: "text-yellow-400" },
};

function CopyBtn({ text }) {
  const [c, setC] = useState(false);
  return (
    <button onClick={() => { navigator.clipboard.writeText(text); setC(true); setTimeout(() => setC(false), 2000); }}
      className="text-[10px] text-muted-foreground hover:text-foreground flex items-center gap-1">
      {c ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
      {c ? "Copied" : "Copy"}
    </button>
  );
}

export default function NginxValidator() {
  const [config, setConfig] = useState("");
  const [results, setResults] = useState(null);

  const validate = () => {
    const r = RULES.map(rule => ({ ...rule, pass: rule.test(config) }));
    setResults(r);
  };

  const score = results
    ? Math.round((results.filter(r => r.pass).length / results.length) * 100)
    : null;

  const failures = results?.filter(r => !r.pass).sort((a, b) => severityOrder[a.severity] - severityOrder[b.severity]);
  const passes   = results?.filter(r => r.pass);

  return (
    <div className="p-6 lg:p-10 max-w-5xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center">
          <Code2 className="w-5 h-5 text-blue-400" />
        </div>
        <div>
          <h1 className="text-3xl font-bold text-foreground">Nginx Config Validator</h1>
          <p className="text-muted-foreground">Paste your nginx.conf — get instant security analysis</p>
        </div>
      </div>

      <div className="grid lg:grid-cols-5 gap-6">
        <div className="lg:col-span-3 space-y-3">
          <textarea
            value={config}
            onChange={e => setConfig(e.target.value)}
            placeholder="Paste your nginx.conf or server block here…"
            className="w-full h-72 bg-secondary/30 border border-border rounded-xl p-4 text-xs font-mono text-foreground/80 placeholder:text-muted-foreground/40 resize-none focus:outline-none focus:ring-2 focus:ring-blue-500/30"
          />
          <div className="flex gap-3">
            <Button onClick={validate} disabled={!config.trim()} className="gap-2 bg-blue-600 hover:bg-blue-700 text-white">
              <Zap className="w-4 h-4" /> Validate Config
            </Button>
            <Button variant="outline" className="text-xs gap-1" onClick={() => { setConfig(SAMPLE); setResults(null); }}>
              Load Sample
            </Button>
            {config && <Button variant="ghost" className="text-xs" onClick={() => { setConfig(""); setResults(null); }}>Clear</Button>}
          </div>
        </div>

        {/* Score panel */}
        <div className="lg:col-span-2">
          {results ? (
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
              className="bg-card/80 border border-border rounded-2xl p-6 text-center space-y-4 h-full flex flex-col justify-center">
              <div className={`text-6xl font-bold font-mono ${score >= 80 ? "text-primary" : score >= 50 ? "text-yellow-400" : "text-red-400"}`}>
                {score}<span className="text-2xl text-muted-foreground">%</span>
              </div>
              <p className={`font-semibold ${score >= 80 ? "text-primary" : score >= 50 ? "text-yellow-400" : "text-red-400"}`}>
                {score >= 80 ? "Well Hardened" : score >= 50 ? "Needs Improvement" : "Critically Insecure"}
              </p>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="bg-primary/10 border border-primary/20 rounded-lg p-3">
                  <p className="text-2xl font-bold text-primary">{passes.length}</p>
                  <p className="text-muted-foreground">Passed</p>
                </div>
                <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-3">
                  <p className="text-2xl font-bold text-red-400">{failures.length}</p>
                  <p className="text-muted-foreground">Failed</p>
                </div>
              </div>
            </motion.div>
          ) : (
            <div className="bg-card/50 border border-border rounded-2xl p-6 h-full flex flex-col justify-center items-center text-center gap-3 min-h-[200px]">
              <Code2 className="w-8 h-8 text-muted-foreground/30" />
              <p className="text-sm text-muted-foreground">Paste your config and click Validate</p>
            </div>
          )}
        </div>
      </div>

      {/* Results */}
      <AnimatePresence>
        {results && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
            {failures.length > 0 && (
              <div className="space-y-2">
                <h2 className="font-bold text-foreground flex items-center gap-2">
                  <XCircle className="w-5 h-5 text-red-400" /> Issues Found ({failures.length})
                </h2>
                {failures.map(r => (
                  <div key={r.id} className={`border rounded-xl p-4 space-y-2 ${severityColor[r.severity].badge}`}>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <AlertTriangle className={`w-4 h-4 ${severityColor[r.severity].icon}`} />
                        <span className="font-semibold text-sm text-foreground">{r.label}</span>
                      </div>
                      <span className={`text-[10px] px-2 py-0.5 rounded-full border font-bold uppercase ${severityColor[r.severity].badge}`}>
                        {r.severity}
                      </span>
                    </div>
                    <p className="text-xs text-foreground/60">{r.desc}</p>
                    <div className="bg-background/40 rounded-lg border border-border overflow-hidden">
                      <div className="flex items-center justify-between px-3 py-1.5 border-b border-border bg-secondary/20">
                        <span className="text-[10px] text-muted-foreground font-mono">Suggested fix</span>
                        <CopyBtn text={r.fix} />
                      </div>
                      <pre className="px-3 py-2 text-[11px] font-mono text-primary/90 overflow-x-auto">{r.fix}</pre>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {passes.length > 0 && (
              <div className="space-y-2">
                <h2 className="font-bold text-foreground flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5 text-primary" /> Passing ({passes.length})
                </h2>
                <div className="grid md:grid-cols-2 gap-2">
                  {passes.map(r => (
                    <div key={r.id} className="flex items-center gap-2 bg-primary/5 border border-primary/15 rounded-lg p-3">
                      <CheckCircle2 className="w-4 h-4 text-primary flex-shrink-0" />
                      <span className="text-xs text-foreground/80">{r.label}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
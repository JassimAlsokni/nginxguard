import { useState } from "react";
import { motion } from "framer-motion";
import {
  Shield, Copy, Check, AlertTriangle, CheckCircle2, XCircle,
  ChevronDown, ChevronUp, Zap, Code2, Lock, AlertCircle
} from "lucide-react";
import { Button } from "@/components/ui/button";

const DIRECTIVE_INFO = {
  "default-src": { category: "fallback", desc: "Fallback for all directives not explicitly set" },
  "script-src": { category: "script", desc: "Controls which scripts can execute on the page" },
  "style-src": { category: "style", desc: "Controls which stylesheets can load" },
  "img-src": { category: "resource", desc: "Controls which images can load" },
  "font-src": { category: "resource", desc: "Controls which fonts can load" },
  "connect-src": { category: "resource", desc: "Controls fetch/XHR/WebSocket destinations" },
  "media-src": { category: "resource", desc: "Controls audio/video sources" },
  "object-src": { category: "security", desc: "Controls <object>, <embed>, <applet> elements" },
  "base-uri": { category: "security", desc: "Restricts URLs for <base> element" },
  "form-action": { category: "security", desc: "Restricts form submission destinations" },
  "frame-ancestors": { category: "security", desc: "Controls if page can be embedded in iframes (replaces X-Frame-Options)" },
  "frame-src": { category: "resource", desc: "Controls which frames/iframes can embed" },
  "child-src": { category: "resource", desc: "Controls frames and workers (deprecated)" },
  "manifest-src": { category: "resource", desc: "Controls manifest files" },
  "sandbox": { category: "security", desc: "Apply sandbox restrictions" },
  "report-uri": { category: "reporting", desc: "Legacy endpoint to report CSP violations" },
  "report-to": { category: "reporting", desc: "Modern endpoint for violation reporting (Reporting API)" },
  "require-sri-for": { category: "security", desc: "Require Subresource Integrity for scripts/styles" },
  "upgrade-insecure-requests": { category: "security", desc: "Upgrade HTTP requests to HTTPS" },
  "block-all-mixed-content": { category: "security", desc: "Block all mixed HTTP/HTTPS content (deprecated)" },
};

const SOURCE_ISSUES = {
  "'unsafe-inline'": { severity: "critical", msg: "Allows inline scripts/styles — major XSS risk", fix: "Remove and use 'nonce-X' or 'sha256-X' for inline code" },
  "'unsafe-eval'": { severity: "critical", msg: "Allows eval() and Function() — enables dynamic code execution", fix: "Remove and refactor code to avoid eval" },
  "http:": { severity: "high", msg: "Allows loading from HTTP (unencrypted) sources", fix: "Remove and enforce HTTPS only (use https:)" },
  "'none'": { severity: "info", msg: "No sources allowed — most restrictive option", fix: null },
  "'self'": { severity: "info", msg: "Same-origin only — good baseline", fix: null },
  "'strict-dynamic'": { severity: "info", msg: "Modern directive — only loads scripts with nonce/hash", fix: null },
  "'report-sample'": { severity: "low", msg: "Include sample of violating code in violation reports", fix: null },
};

function parseCSP(raw) {
  const directives = {};
  const invalid = [];
  const parts = raw.split(";").map(p => p.trim()).filter(p => p);

  parts.forEach((part, i) => {
    const [key, ...values] = part.split(/\s+/);
    const cleanKey = key.toLowerCase();

    if (!DIRECTIVE_INFO[cleanKey]) {
      invalid.push({ index: i, key: cleanKey, detail: `Unknown directive: ${key}` });
    }

    if (directives[cleanKey]) {
      invalid.push({ index: i, key: cleanKey, detail: `Duplicate directive: ${key}` });
    }

    directives[cleanKey] = {
      key: cleanKey,
      rawKey: key,
      sources: values,
      raw: part,
    };
  });

  return { directives, invalid };
}

function analyzeDirective(directive) {
  const issues = [];
  directive.sources.forEach((src, idx) => {
    const lower = src.toLowerCase();
    if (SOURCE_ISSUES[lower]) {
      issues.push({
        index: idx,
        source: src,
        ...SOURCE_ISSUES[lower],
      });
    }
    if (src.startsWith("'nonce-")) {
      issues.push({ index: idx, source: src, severity: "info", msg: "Nonce-based — secure approach for inline scripts", fix: null });
    }
    if (src.startsWith("'sha256-") || src.startsWith("'sha384-") || src.startsWith("'sha512-")) {
      issues.push({ index: idx, source: src, severity: "info", msg: "Hash-based — secure for static inline code", fix: null });
    }
    if (src === "'report-sample'") {
      issues.push({ index: idx, source: src, severity: "low", msg: "Include sample in violation reports", fix: null });
    }
  });
  return issues;
}

function getSeverity(issues) {
  if (issues.some(i => i.severity === "critical")) return "critical";
  if (issues.some(i => i.severity === "high")) return "high";
  if (issues.some(i => i.severity === "medium")) return "medium";
  return "low";
}

function DirectiveCard({ directive, index }) {
  const [open, setOpen] = useState(false);
  const info = DIRECTIVE_INFO[directive.key] || {};
  const issues = analyzeDirective(directive);
  const severity = getSeverity(issues);
  const criticalCount = issues.filter(i => i.severity === "critical").length;

  const severityStyle = {
    critical: "bg-red-500/10 border-red-500/20 text-red-400",
    high: "bg-orange-500/10 border-orange-500/20 text-orange-400",
    medium: "bg-yellow-500/10 border-yellow-500/20 text-yellow-400",
    low: "bg-blue-500/10 border-blue-500/20 text-blue-400",
  };

  const severityIcon = {
    critical: <XCircle className="w-4 h-4" />,
    high: <AlertTriangle className="w-4 h-4" />,
    medium: <AlertCircle className="w-4 h-4" />,
    low: <CheckCircle2 className="w-4 h-4" />,
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.05 }}
      className={`border rounded-xl overflow-hidden bg-card/70 ${severityStyle[severity]}`}
    >
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center gap-3 p-4 hover:bg-secondary/20 transition-colors text-left"
      >
        {severityIcon[severity]}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <code className="text-sm font-mono font-bold text-foreground">{directive.key}</code>
            {issues.length > 0 && (
              <span className={`text-[10px] px-2 py-0.5 rounded-full border font-bold ${severityStyle[severity]}`}>
                {criticalCount > 0 ? `${criticalCount} critical` : issues.length > 0 ? `${issues.length} issue${issues.length > 1 ? "s" : ""}` : "OK"}
              </span>
            )}
          </div>
          <p className="text-xs text-muted-foreground">{info.desc}</p>
        </div>
        {open ? <ChevronUp className="w-4 h-4 text-muted-foreground flex-shrink-0" /> : <ChevronDown className="w-4 h-4 text-muted-foreground flex-shrink-0" />}
      </button>

      {open && (
        <div className="border-t border-current/10 p-4 space-y-3 bg-background/30">
          <div>
            <p className="text-xs font-semibold text-muted-foreground mb-1">Directive Category</p>
            <span className={`text-[10px] px-2 py-0.5 rounded-full border font-medium ${
              info.category === "fallback" ? "bg-primary/10 text-primary border-primary/20" :
              info.category === "script" ? "bg-red-500/10 text-red-400 border-red-500/20" :
              info.category === "style" ? "bg-yellow-500/10 text-yellow-400 border-yellow-500/20" :
              info.category === "resource" ? "bg-blue-500/10 text-blue-400 border-blue-500/20" :
              "bg-orange-500/10 text-orange-400 border-orange-500/20"
            }`}>{info.category}</span>
          </div>

          <div>
            <p className="text-xs font-semibold text-muted-foreground mb-2">Source Values</p>
            <div className="flex flex-wrap gap-2">
              {directive.sources.map((src, i) => (
                <code key={i} className="text-xs font-mono bg-secondary/50 border border-border px-2.5 py-1.5 rounded text-foreground/90">
                  {src}
                </code>
              ))}
            </div>
          </div>

          {issues.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-muted-foreground mb-2">Issues Found</p>
              <div className="space-y-2">
                {issues.map((issue, i) => {
                  const st = issue.severity === "critical" ? "bg-red-500/15 border-red-500/20 text-red-400" :
                             issue.severity === "high" ? "bg-orange-500/15 border-orange-500/20 text-orange-400" :
                             issue.severity === "medium" ? "bg-yellow-500/15 border-yellow-500/20 text-yellow-400" :
                             "bg-blue-500/15 border-blue-500/20 text-blue-400";
                  return (
                    <div key={i} className={`border rounded-lg p-3 ${st}`}>
                      <div className="flex items-start gap-2 mb-1">
                        <code className="text-xs font-mono font-bold bg-background/50 px-1.5 py-0.5 rounded text-foreground/90 flex-shrink-0">{issue.source}</code>
                        <span className={`text-[10px] px-1.5 py-0.5 rounded font-bold uppercase tracking-wider flex-shrink-0 ${st}`}>
                          {issue.severity}
                        </span>
                      </div>
                      <p className="text-xs mb-1">{issue.msg}</p>
                      {issue.fix && (
                        <p className="text-xs font-semibold text-foreground/80">✓ Fix: {issue.fix}</p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="bg-secondary/30 rounded-lg p-3 border border-border">
            <p className="text-xs font-semibold text-muted-foreground mb-1">Raw Directive</p>
            <pre className="text-[10px] font-mono text-foreground/90 overflow-x-auto whitespace-pre-wrap break-all">{directive.raw}</pre>
          </div>
        </div>
      )}
    </motion.div>
  );
}

function RecommendationCard({ title, severity, items }) {
  const colors = {
    critical: "bg-red-500/10 border-red-500/20",
    high: "bg-orange-500/10 border-orange-500/20",
    medium: "bg-yellow-500/10 border-yellow-500/20",
    low: "bg-blue-500/10 border-blue-500/20",
  };

  return (
    <div className={`border rounded-xl p-4 ${colors[severity]}`}>
      <p className={`text-sm font-bold mb-2 ${
        severity === "critical" ? "text-red-400" :
        severity === "high" ? "text-orange-400" :
        severity === "medium" ? "text-yellow-400" :
        "text-blue-400"
      }`}>{title}</p>
      <ul className="space-y-1">
        {items.map((item, i) => (
          <li key={i} className="text-xs text-foreground/70 flex gap-2">
            <span className="flex-shrink-0">•</span>{item}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function CSPParser() {
  const [raw, setRaw] = useState("");
  const [parsed, setParsed] = useState(null);
  const [copied, setCopied] = useState(false);

  const handleParse = () => {
    if (!raw.trim()) return;
    const result = parseCSP(raw);
    setParsed(result);
  };

  const buildFixed = () => {
    if (!parsed) return "";
    const fixed = [];
    Object.values(parsed.directives).forEach(d => {
      const safeSources = d.sources.filter(s => {
        const lower = s.toLowerCase();
        return !["'unsafe-inline'", "'unsafe-eval'", "http:", "*"].includes(lower);
      });
      if (safeSources.length > 0 || d.key === "object-src") {
        if (d.key === "object-src" && safeSources.length === 0) {
          fixed.push(`${d.key} 'none'`);
        } else {
          fixed.push(`${d.key} ${safeSources.join(" ")}`);
        }
      }
    });
    return fixed.join("; ");
  };

  const allIssues = parsed
    ? Object.values(parsed.directives)
        .flatMap((d, i) => analyzeDirective(d).map(issue => ({ ...issue, directiveKey: d.key })))
    : [];

  const criticalIssues = allIssues.filter(i => i.severity === "critical");
  const highIssues = allIssues.filter(i => i.severity === "high");

  const recommendations = [];
  if (criticalIssues.some(i => i.source?.includes("'unsafe-inline'"))) {
    recommendations.push({
      title: "Remove 'unsafe-inline' from script-src",
      severity: "critical",
      items: [
        "Use nonce-based CSP: script-src 'nonce-{random}'",
        "Or use hash-based CSP: script-src 'sha256-{hash}'",
        "Refactor inline scripts into separate .js files",
      ]
    });
  }
  if (criticalIssues.some(i => i.source === "'unsafe-eval'")) {
    recommendations.push({
      title: "Remove 'unsafe-eval' — enables dangerous code execution",
      severity: "critical",
      items: [
        "Refactor code to avoid eval()",
        "Replace with safer alternatives (JSON.parse, Function constructor with validation)",
        "Use libraries that don't require eval",
      ]
    });
  }
  if (highIssues.some(i => i.source === "http:")) {
    recommendations.push({
      title: "Remove 'http:' — enforce HTTPS only",
      severity: "high",
      items: [
        "Use 'https:' instead to allow only HTTPS resources",
        "Combine with 'upgrade-insecure-requests' for backwards compatibility",
      ]
    });
  }
  if (!parsed?.directives["frame-ancestors"]) {
    recommendations.push({
      title: "Add frame-ancestors directive",
      severity: "high",
      items: [
        "Add: frame-ancestors 'none' (most restrictive)",
        "Or: frame-ancestors 'self' (allow same-origin only)",
        "Replaces deprecated X-Frame-Options header",
      ]
    });
  }
  if (!parsed?.directives["object-src"]) {
    recommendations.push({
      title: "Add object-src 'none'",
      severity: "medium",
      items: [
        "Prevents <object>, <embed>, <applet> attacks",
        "Generally safe to disable unless you explicitly use these elements",
      ]
    });
  }

  return (
    <div className="p-6 lg:p-10 max-w-5xl mx-auto space-y-6">

      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center">
          <Code2 className="w-5 h-5 text-cyan-400" />
        </div>
        <div>
          <h1 className="text-3xl font-bold text-foreground">CSP Parser & Validator</h1>
          <p className="text-muted-foreground">Analyze, validate, and fix Content-Security-Policy headers</p>
        </div>
      </div>

      {/* Input */}
      <div className="bg-card/80 border border-border rounded-2xl p-6 space-y-4">
        <textarea
          value={raw}
          onChange={(e) => setRaw(e.target.value)}
          placeholder={`Paste your Content-Security-Policy header here…\n\nExample:\ndefault-src 'self'; script-src 'nonce-xyz' 'strict-dynamic'; object-src 'none'; frame-ancestors 'none'`}
          className="w-full h-40 bg-secondary/30 border border-border rounded-xl p-4 text-sm font-mono text-foreground/80 placeholder:text-muted-foreground/50 resize-none focus:outline-none focus:ring-2 focus:ring-cyan-500/30"
        />
        <div className="flex gap-3">
          <Button
            onClick={handleParse}
            disabled={!raw.trim()}
            className="bg-cyan-600 text-white hover:bg-cyan-700 gap-2"
          >
            <Zap className="w-4 h-4" /> Analyze CSP
          </Button>
          <Button
            onClick={() => {
              const example = "default-src 'self'; script-src 'nonce-810e9xf81mWnLPd8R8geUg' 'strict-dynamic' 'report-sample' 'unsafe-eval' 'unsafe-inline' https: http:; object-src 'none'; base-uri 'self'; report-uri https://csp.withgoogle.com/csp/gws/other-hp";
              setRaw(example);
              setTimeout(() => {
                const result = parseCSP(example);
                setParsed(result);
              }, 0);
            }}
            variant="outline"
            className="text-xs gap-1"
          >
            Load Google Example
          </Button>
        </div>
      </div>

      {/* Results */}
      {parsed && (
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">

          {/* Summary */}
          <div className="grid md:grid-cols-3 gap-3">
            <div className="bg-card/80 border border-border rounded-xl p-4 text-center">
              <p className="text-2xl font-bold text-foreground">{Object.keys(parsed.directives).length}</p>
              <p className="text-xs text-muted-foreground mt-1">Directives Found</p>
            </div>
            <div className={`rounded-xl p-4 text-center border ${
              criticalIssues.length > 0 ? "bg-red-500/10 border-red-500/20" :
              highIssues.length > 0 ? "bg-orange-500/10 border-orange-500/20" :
              "bg-primary/10 border-primary/20"
            }`}>
              <p className={`text-2xl font-bold ${
                criticalIssues.length > 0 ? "text-red-400" :
                highIssues.length > 0 ? "text-orange-400" :
                "text-primary"
              }`}>{allIssues.length}</p>
              <p className="text-xs text-muted-foreground mt-1">Issues</p>
            </div>
            <div className={`rounded-xl p-4 text-center border ${
              parsed.invalid.length > 0 ? "bg-yellow-500/10 border-yellow-500/20" : "bg-primary/10 border-primary/20"
            }`}>
              <p className={`text-2xl font-bold ${parsed.invalid.length > 0 ? "text-yellow-400" : "text-primary"}`}>
                {parsed.invalid.length}
              </p>
              <p className="text-xs text-muted-foreground mt-1">Invalid</p>
            </div>
          </div>

          {/* Recommendations */}
          {recommendations.length > 0 && (
            <div className="space-y-3">
              <h2 className="font-bold text-foreground flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-orange-400" /> Recommended Fixes
              </h2>
              <div className="grid gap-3">
                {recommendations.map((rec, i) => (
                  <RecommendationCard key={i} {...rec} />
                ))}
              </div>
            </div>
          )}

          {/* Directives */}
          <div className="space-y-3">
            <h2 className="font-bold text-foreground flex items-center gap-2">
              <Shield className="w-5 h-5 text-cyan-400" /> Directives
            </h2>
            <div className="space-y-2">
              {Object.values(parsed.directives).map((d, i) => (
                <DirectiveCard key={d.key} directive={d} index={i} />
              ))}
            </div>
          </div>

          {/* Invalid directives */}
          {parsed.invalid.length > 0 && (
            <div className="bg-yellow-500/10 border border-yellow-500/20 rounded-xl p-4">
              <p className="font-semibold text-yellow-400 mb-2">⚠ Invalid Entries</p>
              <ul className="space-y-1">
                {parsed.invalid.map((inv, i) => (
                  <li key={i} className="text-xs text-foreground/70">{inv.detail}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Fixed CSP */}
          {buildFixed() && (
            <div className="bg-card/80 border border-border rounded-2xl p-6 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-foreground flex items-center gap-2">
                  <Lock className="w-5 h-5 text-primary" /> Hardened CSP
                </h2>
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(buildFixed());
                    setCopied(true);
                    setTimeout(() => setCopied(false), 2000);
                  }}
                  className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1"
                >
                  {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  {copied ? "Copied" : "Copy"}
                </button>
              </div>
              <pre className="text-xs font-mono bg-background/60 border border-border rounded-lg p-4 overflow-x-auto text-foreground/90 whitespace-pre-wrap break-all leading-relaxed">
                {buildFixed()}
              </pre>
              <p className="text-xs text-muted-foreground">
                This version removes dangerous directives ('unsafe-inline', 'unsafe-eval', 'http:') while preserving functionality.
              </p>
            </div>
          )}

        </motion.div>
      )}
    </div>
  );
}
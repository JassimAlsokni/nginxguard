import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  FileDown,
  Globe,
  Loader2,
  Lock,
  Search,
  Shield,
  XCircle,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import LiveScanTrace from "@/components/scanner/LiveScanTrace";
import { getGrade } from "@/lib/securityChecks";
import { scanHeaders } from "@/lib/localAnalysis";

const SEVERITY_COLOR = {
  critical: { badge: "bg-red-500/15 text-red-400 border-red-500/30" },
  high: { badge: "bg-orange-500/15 text-orange-400 border-orange-500/30" },
  medium: { badge: "bg-yellow-500/15 text-yellow-400 border-yellow-500/30" },
  low: { badge: "bg-blue-500/15 text-blue-400 border-blue-500/30" },
};

const EXAMPLE_URLS = [
  "https://localhost:8443",
  "http://localhost:8082",
  "https://cloudflare.com",
  "https://github.com",
  "https://example.com",
];

function HeaderRow({ header, index }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const { pass, partial, detail } = header.result;
  const sc = SEVERITY_COLOR[header.severity];

  const statusIcon = pass
    ? partial
      ? <AlertTriangle className="w-4 h-4 text-yellow-400" />
      : <CheckCircle2 className="w-4 h-4 text-primary" />
    : <XCircle className="w-4 h-4 text-destructive" />;

  const statusLabel = pass ? (partial ? "WARN" : "PASS") : "FAIL";
  const statusStyle = pass
    ? partial
      ? "bg-yellow-500/10 text-yellow-400 border-yellow-500/20"
      : "bg-primary/10 text-primary border-primary/20"
    : "bg-destructive/10 text-destructive border-destructive/20";

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.05 }}
      className="bg-card/70 border border-border rounded-xl overflow-hidden"
    >
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center gap-3 p-4 hover:bg-secondary/20 transition-colors text-left"
      >
        {statusIcon}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-mono text-sm font-medium text-foreground">
              {header.name}
            </span>
            <span
              className={`text-[10px] px-2 py-0.5 rounded-full border font-bold uppercase ${sc.badge}`}
            >
              {header.severity}
            </span>
            <span
              className={`text-[10px] px-2 py-0.5 rounded-full border font-bold uppercase ${statusStyle}`}
            >
              {statusLabel}
            </span>
          </div>
          <p className="text-xs text-muted-foreground mt-0.5 truncate">
            {detail}
          </p>
        </div>
        {header.rawValue && (
          <span className="hidden md:block text-xs font-mono text-muted-foreground truncate max-w-48 bg-secondary/30 px-2 py-1 rounded">
            {header.rawValue.substring(0, 60)}
            {header.rawValue.length > 60 ? "..." : ""}
          </span>
        )}
        {open ? (
          <ChevronUp className="w-4 h-4 text-muted-foreground flex-shrink-0" />
        ) : (
          <ChevronDown className="w-4 h-4 text-muted-foreground flex-shrink-0" />
        )}
      </button>

      {open && (
        <div className="border-t border-border p-4 space-y-3 bg-background/30">
          <p className="text-sm text-foreground/80">{header.description}</p>
          {header.rawValue && (
            <div>
              <p className="text-xs font-semibold text-muted-foreground mb-1">
                Header Value
              </p>
              <pre className="text-xs font-mono bg-secondary/30 border border-border rounded-lg p-3 overflow-x-auto whitespace-pre-wrap break-all text-foreground/90">
                {header.rawValue}
              </pre>
            </div>
          )}
          <div>
            <p className="text-xs font-semibold text-muted-foreground mb-1">
              Recommendation
            </p>
            <p className="text-xs text-foreground/70">{header.recommendation}</p>
          </div>
          <div>
            <div className="flex items-center justify-between mb-1">
              <p className="text-xs font-semibold text-muted-foreground">
                Fix (Nginx)
              </p>
              <button
                onClick={() => {
                  navigator.clipboard.writeText(header.nginx);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                }}
                className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1"
              >
                {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                {copied ? "Copied" : "Copy"}
              </button>
            </div>
            <pre className="text-xs font-mono bg-background/60 border border-border rounded-lg p-3 overflow-x-auto text-primary">
              {header.nginx}
            </pre>
          </div>
        </div>
      )}
    </motion.div>
  );
}

function ScoreRing({ score }) {
  const { grade, color } = getGrade(score);
  const circumference = 2 * Math.PI * 45;
  const progress = (score / 100) * circumference;

  return (
    <div className="relative w-36 h-36">
      <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
        <circle cx="50" cy="50" r="45" fill="none" stroke="hsl(var(--border))" strokeWidth="8" />
        <circle
          cx="50"
          cy="50"
          r="45"
          fill="none"
          stroke="hsl(var(--primary))"
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={`${progress} ${circumference}`}
          className="transition-all duration-1000"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className={`text-3xl font-black ${color}`}>{grade}</span>
        <span className="text-sm font-bold text-foreground">
          {score}
          <span className="text-xs text-muted-foreground">/100</span>
        </span>
      </div>
    </div>
  );
}

export default function RealTest() {
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState(null);
  const [phase, setPhase] = useState("");
  const [error, setError] = useState("");

  const normalizeInput = (value) => {
    const trimmed = String(value || "").trim();
    if (!trimmed) return "";
    return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  };

  const runTest = async (targetUrl) => {
    const normalized = normalizeInput(targetUrl);
    if (!normalized) {
      setError("Enter a website URL first.");
      return;
    }

    setUrl(normalized);
    setLoading(true);
    setResults(null);
    setError("");
    setPhase("Fetching live headers with local scanner API...");

    try {
      await new Promise((resolve) => setTimeout(resolve, 350));
      const audit = await scanHeaders(normalized);

      setResults({
        checks: audit.checks,
        score: audit.score,
        url: normalized,
        tls: audit.tls_version || "Unknown",
        responseTime: audit.response_time_ms || null,
        serverIp: audit.server_ip || "Unknown",
        redirectsHttps: audit.redirects_https ?? true,
        certIssuer: audit.cert_issuer || "Unknown",
        certDays: audit.cert_valid_days || null,
        notes: audit.notes || "",
        source: audit.source,
        statusCode: audit.status_code,
        finalUrl: audit.final_url,
        trace: audit.trace,
        timestamp: new Date().toLocaleString(),
      });
    } catch (testError) {
      setError(testError.message || "Website test failed. Make sure scanner-api is running.");
    } finally {
      setLoading(false);
      setPhase("");
    }
  };

  const exportReport = () => {
    if (!results) return;
    const { grade } = getGrade(results.score);
    const lines = [
      "NGINX SECURITY AUDIT REPORT",
      `URL: ${results.url}`,
      `Date: ${results.timestamp}`,
      `Grade: ${grade} (${results.score}/100)`,
      `TLS: ${results.tls}`,
      `Cert By: ${results.certIssuer}`,
      `HTTPS Redirect: ${results.redirectsHttps ? "Yes" : "No"}`,
      "",
      "HEADER ANALYSIS",
      ...results.checks.map((c) => {
        const status = c.result.pass ? (c.result.partial ? "WARN" : "PASS") : "FAIL";
        return `[${status}] ${c.name}: ${c.result.detail}`;
      }),
      "",
      "NOTES",
      results.notes,
      "",
      "Generated by NginxGuard Open Source",
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/plain" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    let host = "website";
    try {
      host = new URL(results.url).hostname || host;
    } catch {
      host = "website";
    }
    a.download = `security-audit-${host}-${Date.now()}.txt`;
    a.click();
  };

  const passCount = results?.checks.filter((c) => c.result.pass && !c.result.partial).length || 0;
  const warnCount = results?.checks.filter((c) => c.result.pass && c.result.partial).length || 0;
  const failCount = results?.checks.filter((c) => !c.result.pass).length || 0;

  return (
    <div className="p-6 lg:p-10 max-w-5xl mx-auto space-y-8">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center">
          <Zap className="w-5 h-5 text-primary" />
        </div>
        <div>
          <h1 className="text-3xl font-bold text-foreground">Live Website Security Test</h1>
          <p className="text-muted-foreground">
            Open-source scanner using a local Node API, with deterministic fallback.
          </p>
        </div>
      </div>

      <div className="bg-card/80 border border-border rounded-2xl p-6 space-y-4">
        <div className="flex gap-3">
          <div className="relative flex-1">
            <Globe className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input
              type="text"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && runTest(url)}
              placeholder="https://localhost:8443"
              className="w-full pl-9 pr-4 py-3 bg-secondary/50 border border-border rounded-xl text-sm font-mono text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
            />
          </div>
          <Button
            onClick={() => url && runTest(url)}
            disabled={loading || !url.trim()}
            className="px-6 bg-primary text-primary-foreground hover:bg-primary/90"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
            {loading ? "Scanning..." : "Scan"}
          </Button>
        </div>

        <div className="flex flex-wrap gap-2">
          <span className="text-xs text-muted-foreground">Try:</span>
          {EXAMPLE_URLS.map((u) => (
            <button
              key={u}
              onClick={() => runTest(u)}
              className="text-xs px-2.5 py-1 rounded-lg bg-secondary/50 border border-border text-muted-foreground hover:text-primary hover:border-primary/30 transition-all font-mono"
            >
              {u.replace("https://", "").replace("http://", "")}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="bg-destructive/10 border border-destructive/20 rounded-2xl p-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-destructive flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-destructive">Website test failed</p>
              <p className="text-sm text-foreground/75 mt-1">{error}</p>
              <p className="text-xs text-muted-foreground mt-2">
                Start the scanner API with <code className="font-mono text-foreground">npm run scanner-api</code>, then try again.
              </p>
            </div>
          </div>
        </div>
      )}

      <AnimatePresence>
        {loading && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="bg-card/80 border border-border rounded-2xl p-8 flex flex-col items-center gap-4"
          >
            <div className="relative">
              <div className="w-16 h-16 rounded-full border-4 border-primary/20 border-t-primary animate-spin" />
              <Shield className="absolute inset-0 m-auto w-6 h-6 text-primary" />
            </div>
            <div className="text-center">
              <p className="font-semibold text-foreground">{phase || "Initializing scan..."}</p>
              <p className="text-sm text-muted-foreground mt-1">
                Local scanner API, no hosted backend
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {results && !loading && (
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
          <div className="grid md:grid-cols-3 gap-4">
            <div className="bg-card/80 border border-border rounded-2xl p-6 flex flex-col items-center gap-3">
              <ScoreRing score={results.score} />
              <div className="flex gap-4 text-center">
                <div>
                  <p className="text-lg font-bold text-primary">{passCount}</p>
                  <p className="text-xs text-muted-foreground">Pass</p>
                </div>
                <div>
                  <p className="text-lg font-bold text-yellow-400">{warnCount}</p>
                  <p className="text-xs text-muted-foreground">Warn</p>
                </div>
                <div>
                  <p className="text-lg font-bold text-destructive">{failCount}</p>
                  <p className="text-xs text-muted-foreground">Fail</p>
                </div>
              </div>
            </div>

            <div className="md:col-span-2 bg-card/80 border border-border rounded-2xl p-6 space-y-3">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs text-muted-foreground font-semibold uppercase tracking-wider">
                    Scanned URL
                  </p>
                  <p className="font-mono text-sm text-foreground mt-1 break-all">{results.url}</p>
                </div>
                <div className="flex gap-2 flex-shrink-0 ml-3">
                  <Button variant="outline" size="sm" className="text-xs" onClick={exportReport}>
                    <FileDown className="w-3 h-3 mr-1" /> Export
                  </Button>
                  <a href={results.url} target="_blank" rel="noopener noreferrer">
                    <Button variant="outline" size="sm" className="text-xs">
                      <ExternalLink className="w-3 h-3 mr-1" /> Open
                    </Button>
                  </a>
                </div>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mt-2">
                {[
                  { label: "TLS Version", value: results.tls, ok: results.tls.includes("1.3") },
                  { label: "HTTPS Redirect", value: results.redirectsHttps ? "Yes" : "No", ok: results.redirectsHttps },
                  { label: "Cert Issuer", value: results.certIssuer, ok: true },
                  { label: "Cert Valid", value: results.certDays ? `~${results.certDays} days` : "Unknown", ok: (results.certDays || 0) > 14 },
                  { label: "Response Time", value: results.responseTime ? `${results.responseTime} ms` : "N/A", ok: (results.responseTime || 0) < 1000 },
                  { label: "Scanned At", value: results.timestamp, ok: true },
                ].map(({ label, value, ok }) => (
                  <div key={label} className="bg-secondary/30 rounded-lg p-3">
                    <p className="text-xs text-muted-foreground">{label}</p>
                    <p className={`text-sm font-semibold mt-0.5 ${ok ? "text-foreground" : "text-destructive"}`}>
                      {value}
                    </p>
                  </div>
                ))}
              </div>

              {results.notes && (
                <div className="bg-accent/5 border border-accent/15 rounded-lg p-3">
                  <p className="text-xs font-semibold text-accent mb-1">Analysis</p>
                  <p className="text-xs text-foreground/70 leading-relaxed">{results.notes}</p>
                  {results.source && (
                    <p className="text-[11px] text-muted-foreground mt-2">
                      Source: {results.source}
                      {results.statusCode ? ` | HTTP ${results.statusCode}` : ""}
                      {results.finalUrl ? ` | Final: ${results.finalUrl}` : ""}
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-bold text-foreground flex items-center gap-2">
                <Shield className="w-5 h-5 text-primary" /> Header Breakdown
              </h2>
              <Lock className="w-4 h-4 text-muted-foreground" />
            </div>
            <div className="space-y-2">
              {results.checks.map((h, i) => (
                <HeaderRow key={h.key} header={h} index={i} />
              ))}
            </div>
          </div>

          <LiveScanTrace trace={results.trace} />
        </motion.div>
      )}
    </div>
  );
}

import { useState } from "react";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowRight,
  Bug,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Code2,
  Copy,
  Database,
  FileDown,
  FileSearch,
  KeyRound,
  Network,
  Radar,
  Route,
  Server,
  Shield,
  Terminal,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { runValidationProbeSuite } from "@/lib/localAnalysis";

const sourceNotes = [
  "Validation probes cover security misconfiguration, injection markers, SSRF markers, sensitive-file paths, and rate-limit behavior.",
  "Each probe is hardcoded to the Docker lab targets and produces command, status-code, and log evidence.",
  "The same checks can be reproduced from the Test Commands page or with demo.ps1.",
];

const visualScripts = [
  {
    id: "recon-root",
    title: "Header Fingerprinting",
    category: "Recon",
    icon: Radar,
    request: "HEAD /",
    path: "/",
    payload: "User-Agent: NginxGuard-Validation-Probe",
    visual: ["Script", "HTTP HEAD", "Nginx", "Headers", "Finding"],
    vulnerable: "Version and missing protections are visible.",
    secure: "Version is hidden and hardening headers are present.",
    defense: "server_tokens off plus security headers.",
  },
  {
    id: "secret-env",
    title: ".env File Probe",
    category: "Sensitive File",
    icon: FileSearch,
    request: "GET /.env",
    path: "/.env",
    payload: "Looks for leaked secrets and API keys.",
    visual: ["Script", "Dotfile URL", "Nginx rule", "403/404", "Blocked"],
    vulnerable: "Request reaches the site layer.",
    secure: "Dotfile location rule blocks the request.",
    defense: "location ~ /\\.(?!well-known) { deny all; }",
  },
  {
    id: "git-config",
    title: ".git Metadata Probe",
    category: "Sensitive File",
    icon: FileSearch,
    request: "GET /.git/config",
    path: "/.git/config",
    payload: "Looks for source-code disclosure.",
    visual: ["Script", "Git path", "Nginx rule", "403/404", "Blocked"],
    vulnerable: "Request reaches the site layer.",
    secure: "Sensitive path rule rejects it early.",
    defense: "Block .git, .env, backup, config, and log paths.",
  },
  {
    id: "xss-reflected",
    title: "XSS Marker",
    category: "Injection",
    icon: Bug,
    request: "GET /?comment=<img marker>",
    path: "/?comment=...",
    payload: "<img src=x onerror=\"document.body.dataset.marker='inline-handler-ran'\">",
    visual: ["Script", "Payload", "Browser", "CSP", "Blocked"],
    vulnerable: "Missing CSP allows inline browser event handlers in the weak baseline UI.",
    secure: "CSP blocks inline script execution.",
    defense: "Content-Security-Policy with script-src and frame-ancestors.",
  },
  {
    id: "sqli-marker",
    title: "SQLi Recon Marker",
    category: "Injection",
    icon: Database,
    request: "GET /login?user=admin' OR '1'='1",
    path: "/login?...",
    payload: "admin' OR '1'='1",
    visual: ["Script", "Query", "App route", "Logs", "Detection"],
    vulnerable: "Request reaches the app path and becomes log evidence.",
    secure: "Nginx hardening helps visibility; app validation still matters.",
    defense: "Input validation in app plus edge logging/rate limits.",
  },
  {
    id: "ssrf-metadata-marker",
    title: "SSRF Metadata Marker",
    category: "SSRF",
    icon: Network,
    request: "GET /fetch?url=169.254.169.254",
    path: "/fetch?url=...",
    payload: "http://169.254.169.254/latest/meta-data/",
    visual: ["Script", "URL param", "App fetch", "Metadata", "Deny"],
    vulnerable: "The marker reaches the app path.",
    secure: "The lab shows the signal; real app must deny metadata IPs.",
    defense: "Deny link-local/private metadata destinations in app code.",
  },
  {
    id: "traversal-marker",
    title: "Path Traversal Marker",
    category: "Access Control",
    icon: Route,
    request: "GET /assets/../../../etc/passwd",
    path: "/assets/%2e%2e/...",
    payload: "../../../etc/passwd",
    visual: ["Script", "Encoded path", "Normalize", "Static files", "Reject"],
    vulnerable: "Traversal-shaped path reaches the site layer.",
    secure: "Nginx/app normalization should reject sensitive access.",
    defense: "Normalize paths and deny sensitive filesystem access.",
  },
  {
    id: "auth-spray",
    title: "Login Burst",
    category: "Rate Limit",
    icon: KeyRound,
    request: "POST /login x24",
    path: "/login",
    payload: "username=demo&password=sample",
    visual: ["Script", "Burst", "Nginx limit", "429/503", "Throttled"],
    vulnerable: "Requests can reach the site without edge throttling.",
    secure: "Rate limit rejects excess requests.",
    defense: "limit_req zone with burst control.",
  },
];

function CopyButton({ text }) {
  const [copied, setCopied] = useState(false);

  return (
    <button
      type="button"
      onClick={() => {
        navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      }}
      className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1"
    >
      <Copy className="w-3 h-3" />
      {copied ? "Copied" : "Copy"}
    </button>
  );
}

function CommandBox({ command }) {
  return (
    <div className="border border-border rounded-xl overflow-hidden bg-background/35">
      <div className="flex items-center justify-between gap-3 px-3 py-2 bg-secondary/30 border-b border-border">
        <span className="text-xs text-muted-foreground font-mono">curl</span>
        <CopyButton text={command} />
      </div>
      <pre className="p-3 text-xs font-mono text-primary overflow-x-auto whitespace-pre-wrap break-all">
        {command}
      </pre>
    </div>
  );
}

function findProbe(suite, id) {
  return suite?.results?.find((item) => item.id === id || item.id.startsWith(`${id}-`));
}

function VisualScriptWalkthrough({ results }) {
  const [activeId, setActiveId] = useState(visualScripts[0].id);
  const active = visualScripts.find((script) => script.id === activeId) || visualScripts[0];
  const Icon = active.icon;
  const vulnerableProbe = findProbe(results?.vulnerable, active.id);
  const secureProbe = findProbe(results?.secure, active.id);

  return (
    <div className="bg-card/80 border border-border rounded-2xl p-5 space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-wider text-primary font-semibold">Validation walkthrough</p>
          <h2 className="text-xl font-bold text-foreground mt-1">How Each Request Is Tested</h2>
          <p className="text-sm text-muted-foreground mt-1 max-w-3xl">
            Select a probe to see the request path, marker, Nginx decision point, and the evidence used in the report.
          </p>
        </div>
        <div className="flex items-center gap-2 rounded-xl border border-border bg-background/30 px-3 py-2">
          <Server className="w-4 h-4 text-primary" />
          <span className="text-xs text-muted-foreground">Local lab only</span>
        </div>
      </div>

      <div className="grid lg:grid-cols-[280px_1fr] gap-5">
        <div className="grid sm:grid-cols-2 lg:grid-cols-1 gap-2">
          {visualScripts.map((script) => {
            const ScriptIcon = script.icon;
            const selected = script.id === activeId;
            return (
              <button
                type="button"
                key={script.id}
                onClick={() => setActiveId(script.id)}
                className={`text-left rounded-xl border p-3 transition-colors ${
                  selected
                    ? "border-primary/40 bg-primary/10"
                    : "border-border bg-background/25 hover:bg-secondary/25"
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className={`w-9 h-9 rounded-lg border flex items-center justify-center ${
                    selected ? "border-primary/30 bg-primary/10 text-primary" : "border-border bg-secondary/20 text-muted-foreground"
                  }`}>
                    <ScriptIcon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-foreground truncate">{script.title}</p>
                    <p className="text-xs text-muted-foreground">{script.category}</p>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        <div className="space-y-4">
          <div className="rounded-2xl border border-border bg-background/25 p-5">
            <div className="flex items-start gap-4">
              <div className="w-11 h-11 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center flex-shrink-0">
                <Icon className="w-5 h-5 text-primary" />
              </div>
              <div className="min-w-0">
                <h3 className="text-lg font-bold text-foreground">{active.title}</h3>
                <p className="text-sm text-muted-foreground mt-1">{active.category}</p>
              </div>
            </div>

            <div className="grid md:grid-cols-3 gap-3 mt-5">
              <div className="rounded-xl border border-border bg-card/50 p-3">
                <p className="text-xs font-semibold text-muted-foreground mb-1">Request</p>
                <p className="text-xs font-mono text-foreground break-all">{active.request}</p>
              </div>
              <div className="rounded-xl border border-border bg-card/50 p-3">
                <p className="text-xs font-semibold text-muted-foreground mb-1">Target Path</p>
                <p className="text-xs font-mono text-foreground break-all">{active.path}</p>
              </div>
              <div className="rounded-xl border border-border bg-card/50 p-3">
                <p className="text-xs font-semibold text-muted-foreground mb-1">Request Marker</p>
                <p className="text-xs font-mono text-foreground break-all">{active.payload}</p>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-background/25 p-4">
            <div className="grid md:grid-cols-5 gap-2">
              {active.visual.map((step, index) => (
                <div key={step} className="flex md:block items-center gap-2">
                  <div className="rounded-xl border border-border bg-card/60 p-3 min-h-24 flex flex-col justify-center">
                    <div className="w-7 h-7 rounded-lg bg-primary/10 border border-primary/20 text-primary flex items-center justify-center text-xs font-bold">
                      {index + 1}
                    </div>
                    <p className="text-xs font-semibold text-foreground mt-3">{step}</p>
                  </div>
                  {index < active.visual.length - 1 && (
                    <ArrowRight className="w-4 h-4 text-muted-foreground flex-shrink-0 hidden md:block mx-auto mt-2" />
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="grid lg:grid-cols-2 gap-3">
            <div className="rounded-xl border border-amber-500/20 bg-amber-500/10 p-4">
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-bold text-amber-300">Baseline path</p>
                <span className="text-xs font-mono text-amber-200">
                  {vulnerableProbe ? `HTTP ${vulnerableProbe.status_code}` : "run probes"}
                </span>
              </div>
              <p className="text-xs text-foreground/80 mt-2 leading-relaxed">{active.vulnerable}</p>
            </div>
            <div className="rounded-xl border border-primary/20 bg-primary/10 p-4">
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-bold text-primary">Hardened path</p>
                <span className="text-xs font-mono text-primary">
                  {secureProbe ? `HTTP ${secureProbe.status_code}` : "run probes"}
                </span>
              </div>
              <p className="text-xs text-foreground/80 mt-2 leading-relaxed">{active.secure}</p>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-background/30 p-4">
            <div className="flex items-center gap-2 mb-2">
              <Code2 className="w-4 h-4 text-primary" />
              <p className="text-sm font-semibold text-foreground">Defense Logic</p>
            </div>
            <p className="text-xs text-foreground/75 leading-relaxed">{active.defense}</p>
          </div>

          {(vulnerableProbe || secureProbe) && (
            <div className="grid lg:grid-cols-2 gap-3">
              {vulnerableProbe && <CommandBox command={vulnerableProbe.command} />}
              {secureProbe && <CommandBox command={secureProbe.command} />}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function ResultTable({ title, suite, tone }) {
  const [openRows, setOpenRows] = useState({});
  if (!suite) return null;

  const rateLimited = suite.results.filter((item) => item.status_code === 429).length;

  return (
    <div className="bg-card/80 border border-border rounded-2xl overflow-hidden">
      <div className={`p-5 border-b border-border ${tone}`}>
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-wider opacity-80">Target</p>
            <h2 className="text-lg font-bold mt-1">{title}</h2>
            <p className="text-xs mt-1 opacity-80 font-mono break-all">{suite.target_url}</p>
          </div>
          <div className="grid grid-cols-3 gap-2 text-center min-w-48">
            <div className="rounded-lg bg-background/25 p-2">
              <p className="text-lg font-bold">{suite.summary.total_requests}</p>
              <p className="text-[10px] opacity-75">requests</p>
            </div>
            <div className="rounded-lg bg-background/25 p-2">
              <p className="text-lg font-bold">{suite.summary.blocked_or_rejected}</p>
              <p className="text-[10px] opacity-75">blocked</p>
            </div>
            <div className="rounded-lg bg-background/25 p-2">
              <p className="text-lg font-bold">{rateLimited}</p>
              <p className="text-[10px] opacity-75">429</p>
            </div>
          </div>
        </div>
      </div>

      <div className="divide-y divide-border">
        {suite.results.map((item, index) => {
          const open = openRows[index];
          const ok = item.blocked || [301, 302, 400, 403, 404, 405, 429, 503].includes(item.status_code);
          const Icon = ok ? CheckCircle2 : item.status_code >= 500 ? XCircle : AlertTriangle;
          const iconClass = ok ? "text-primary" : item.status_code >= 500 ? "text-destructive" : "text-yellow-400";

          return (
            <div key={`${item.id}-${index}`}>
              <button
                type="button"
                onClick={() => setOpenRows((prev) => ({ ...prev, [index]: !open }))}
                className="w-full text-left p-4 hover:bg-secondary/20 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <Icon className={`w-4 h-4 flex-shrink-0 ${iconClass}`} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-semibold text-foreground">{item.name}</span>
                      <span className="text-[10px] rounded-full border border-border px-2 py-0.5 text-muted-foreground">
                        {item.category}
                      </span>
                      <span className="text-[10px] rounded-full border border-border px-2 py-0.5 font-mono text-foreground">
                        HTTP {item.status_code}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground mt-1 truncate">
                      {item.method} {item.path}
                    </p>
                  </div>
                  {open ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
                </div>
              </button>
              {open && (
                <div className="px-4 pb-4 space-y-3">
                  <div className="grid md:grid-cols-2 gap-3">
                    <div className="rounded-xl border border-border bg-background/30 p-3">
                      <p className="text-xs font-semibold text-muted-foreground mb-1">Signal</p>
                      <p className="text-xs text-foreground/75 leading-relaxed">{item.signal}</p>
                    </div>
                    <div className="rounded-xl border border-border bg-background/30 p-3">
                      <p className="text-xs font-semibold text-muted-foreground mb-1">Expected Behavior</p>
                      <p className="text-xs text-foreground/75 leading-relaxed">
                        {suite.target === "secure" ? item.expected_secure : item.expected_vulnerable}
                      </p>
                    </div>
                  </div>
                  <CommandBox command={item.command} />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function ValidationProbes() {
  const [running, setRunning] = useState(false);
  const [results, setResults] = useState(null);
  const [error, setError] = useState("");

  const runSuite = async () => {
    setRunning(true);
    setError("");
    setResults(null);

    try {
      setResults(await runValidationProbeSuite());
    } catch (suiteError) {
      setError(suiteError.message || "Validation probes failed. Start scanner-api and lab first.");
    } finally {
      setRunning(false);
    }
  };

  const exportReport = () => {
    if (!results) return;
    const lines = [
      "NGINXGUARD VALIDATION PROBE REPORT",
      `Generated: ${results.generatedAt}`,
      "",
      "SAFETY SCOPE",
      results.vulnerable.safety_scope,
      "",
      "COMMANDS",
      ...results.commands,
      "",
      "VULNERABLE SUMMARY",
      JSON.stringify(results.vulnerable.summary, null, 2),
      "",
      "SECURE SUMMARY",
      JSON.stringify(results.secure.summary, null, 2),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/plain" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `nginxguard-validation-probe-report-${Date.now()}.txt`;
    a.click();
  };

  return (
    <div className="p-6 lg:p-10 max-w-7xl mx-auto space-y-8">
      <div className="flex flex-col xl:flex-row xl:items-end xl:justify-between gap-5">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center">
            <Radar className="w-6 h-6 text-primary" />
          </div>
          <div>
            <h1 className="text-3xl font-bold text-foreground">Validation Probe Runner</h1>
            <p className="text-muted-foreground mt-1 max-w-3xl">
              Repeatable local checks for reconnaissance, sensitive-file paths, XSS markers, SQLi markers,
              SSRF markers, traversal markers, and capped login burst behavior.
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          {results && (
            <Button variant="outline" onClick={exportReport} className="gap-2">
              <FileDown className="w-4 h-4" />
              Export
            </Button>
          )}
          <Button onClick={runSuite} disabled={running} className="gap-2">
            <Radar className="w-4 h-4" />
            {running ? "Running..." : "Run Validation Probes"}
          </Button>
        </div>
      </div>

      <div className="grid lg:grid-cols-[1.1fr_0.9fr] gap-4">
        <div className="bg-card/80 border border-border rounded-2xl p-5">
          <div className="flex items-center gap-3 mb-4">
            <Shield className="w-5 h-5 text-primary" />
            <h2 className="font-bold text-foreground">Validation Scope</h2>
          </div>
          <p className="text-sm text-foreground/75 leading-relaxed">
            The runner is hardcoded to the Docker lab targets. It records HTTP status codes, request paths,
            user agents, curl commands, and Nginx logs for the report.
          </p>
          <div className="grid sm:grid-cols-2 gap-3 mt-4">
            <div className="rounded-xl border border-amber-500/20 bg-amber-500/10 p-3">
              <p className="text-xs text-amber-300 font-semibold">Weak baseline target</p>
              <p className="text-xs font-mono text-amber-200 mt-1">http://localhost:8082</p>
            </div>
            <div className="rounded-xl border border-primary/20 bg-primary/10 p-3">
              <p className="text-xs text-primary font-semibold">Hardened target</p>
              <p className="text-xs font-mono text-primary mt-1">https://localhost:8443</p>
            </div>
          </div>
        </div>

        <div className="bg-card/80 border border-border rounded-2xl p-5">
          <div className="flex items-center gap-3 mb-4">
            <Terminal className="w-5 h-5 text-primary" />
            <h2 className="font-bold text-foreground">Validated Coverage</h2>
          </div>
          <div className="space-y-2">
            {sourceNotes.map((note) => (
              <div key={note} className="flex gap-2 text-sm text-foreground/75">
                <CheckCircle2 className="w-4 h-4 text-primary flex-shrink-0 mt-0.5" />
                <span>{note}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <VisualScriptWalkthrough results={results} />

      {error && (
        <div className="bg-destructive/10 border border-destructive/20 rounded-2xl p-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-destructive flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-destructive">Validation run failed</p>
              <p className="text-sm text-foreground/75 mt-1">{error}</p>
              <p className="text-xs text-muted-foreground mt-2">
                Start with <code className="font-mono text-foreground">npm run lab</code> and <code className="font-mono text-foreground">npm run scanner-api</code>.
              </p>
            </div>
          </div>
        </div>
      )}

      {running && (
        <div className="bg-card/80 border border-border rounded-2xl p-8 flex items-center gap-4">
          <div className="w-10 h-10 rounded-full border-4 border-primary/20 border-t-primary animate-spin" />
          <div>
            <p className="font-semibold text-foreground">Running validation probes</p>
            <p className="text-sm text-muted-foreground">
              Sending capped requests to the lab targets and collecting response evidence.
            </p>
          </div>
        </div>
      )}

      {results && (
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
          <div className="grid xl:grid-cols-2 gap-5">
            <ResultTable
              title="Weak Baseline Target"
              suite={results.vulnerable}
              tone="bg-amber-500/10 text-amber-200"
            />
            <ResultTable
              title="Hardened Local Target"
              suite={results.secure}
              tone="bg-primary/10 text-primary"
            />
          </div>

          <div className="bg-card/80 border border-border rounded-2xl p-5">
            <h2 className="font-bold text-foreground mb-3">API Commands</h2>
            <div className="grid lg:grid-cols-2 gap-3">
              {results.commands.map((command) => (
                <CommandBox key={command} command={command} />
              ))}
            </div>
          </div>
        </motion.div>
      )}
    </div>
  );
}

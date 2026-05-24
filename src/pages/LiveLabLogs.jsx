import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Copy,
  FileJson,
  RefreshCw,
  ScrollText,
  Server,
  Terminal,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { getLabLogs, getLabStatus } from "@/lib/localAnalysis";

const serviceOptions = [
  { value: "all", label: "All services" },
  { value: "nginx", label: "Secure Nginx" },
  { value: "vulnerable", label: "Weak Baseline Nginx" },
  { value: "app", label: "Backend app" },
];

const importantCommands = [
  "docker compose -f nginx-lab/docker-compose.yml ps",
  "docker compose -f nginx-lab/docker-compose.yml logs -f nginx",
  "docker compose -f nginx-lab/docker-compose.yml logs -f vulnerable",
  "docker compose -f nginx-lab/docker-compose.yml exec -T nginx nginx -t",
  "docker compose -f nginx-lab/docker-compose.yml exec -T nginx nginx -T",
  "docker compose -f nginx-lab/docker-compose.yml restart nginx vulnerable",
];

function CopyButton({ text }) {
  const [copied, setCopied] = useState(false);

  return (
    <button
      type="button"
      onClick={() => {
        navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 1600);
      }}
      className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1"
    >
      <Copy className="w-3 h-3" />
      {copied ? "Copied" : "Copy"}
    </button>
  );
}

function statusTone(status) {
  if (!status) return "text-muted-foreground border-border bg-secondary/20";
  if (status >= 500) return "text-red-300 border-red-500/25 bg-red-500/10";
  if (status >= 400) return "text-yellow-300 border-yellow-500/25 bg-yellow-500/10";
  if (status >= 300) return "text-blue-300 border-blue-500/25 bg-blue-500/10";
  return "text-primary border-primary/25 bg-primary/10";
}

function requestType(entry) {
  const path = entry.path || "";
  const agent = entry.user_agent || "";
  const status = entry.status || 0;

  if (!entry.method) return "Service event";
  if (path.includes(".env") || path.includes(".git") || path.includes("..")) return "Sensitive path probe";
  if (path.includes("/login") && ["POST", "PUT"].includes(entry.method)) return "Login/rate-limit test";
  if (path.includes("169.254.169.254") || path.includes("metadata")) return "SSRF marker";
  if (path.includes("comment=") || path.includes("<") || path.includes("%3C")) return "XSS marker";
  if (path.includes("'") || path.toLowerCase().includes("%27")) return "SQLi marker";
  if (path.includes("favicon") || path.includes(".css") || path.includes(".js")) return "Browser asset";
  if (entry.method === "HEAD") return "Header check";
  if (status >= 400) return "Blocked request";
  if (/scanner|curl|NginxGuard/i.test(agent)) return "Validation request";
  return "Application request";
}

function explainEntry(entry) {
  if (entry.method && entry.status) {
    const target = entry.path || "unknown path";
    const type = requestType(entry);
    if (type === "Sensitive path probe") {
      return `Sensitive path probe for ${target}. A 403/404 response proves Nginx blocked or did not expose the file.`;
    }
    if (type === "Login/rate-limit test") {
      return `Login or burst request to ${target}. Repeated requests should appear here and trigger rate-limit evidence on the hardened target.`;
    }
    if (type === "Header check") {
      return `Header validation request for ${target}. This is the cleanest proof line for before/after testing.`;
    }
    if (type === "Browser asset") {
      return `Browser asset request for ${target}. This is normal page-loading traffic.`;
    }
    if (entry.status >= 500) {
      return `Nginx rejected or failed this ${entry.method} request to ${target}. Use this as rate-limit or upstream failure evidence.`;
    }
    if (entry.status >= 400) {
      return `Nginx blocked or could not find ${target}. For security probes, this is usually the expected hardened behavior.`;
    }
    if (entry.status >= 300) {
      return `Nginx redirected ${target}. This commonly proves HTTP-to-HTTPS redirect behavior.`;
    }
    return `The request ${entry.method} ${target} reached the service and returned successfully.`;
  }

  if (entry.message?.includes("configuration file") && entry.message?.includes("successful")) {
    return "Nginx configuration test passed.";
  }
  if (entry.message?.includes("start worker processes")) {
    return "Nginx started worker processes and is ready to receive traffic.";
  }
  if (entry.message?.includes("signal process started")) {
    return "Nginx reload/restart signal was accepted.";
  }
  return "Container or Nginx runtime message.";
}

function entryTitle(entry) {
  if (entry.method && entry.path) return `${requestType(entry)} - ${entry.method} ${entry.path}`;
  if (entry.source === "file") return "Nginx file log";
  return "Docker service log";
}

export default function LiveLabLogs() {
  const [service, setService] = useState("all");
  const [tail, setTail] = useState(180);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [requestsOnly, setRequestsOnly] = useState(true);
  const [showJson, setShowJson] = useState(false);
  const [logs, setLogs] = useState(null);
  const [status, setStatus] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const [logResult, statusResult] = await Promise.all([
        getLabLogs({ service, tail }),
        getLabStatus(),
      ]);
      setLogs(logResult);
      setStatus(statusResult);
    } catch (loadError) {
      setError(loadError.message || "Failed to load lab logs");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [service, tail]);

  useEffect(() => {
    if (!autoRefresh) return undefined;
    const id = setInterval(load, 4000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoRefresh, service, tail]);

  const summary = useMemo(() => {
    const entries = (logs?.entries || []).filter((entry) => !requestsOnly || entry.method);
    return {
      total: entries.length,
      errors: entries.filter((entry) => (entry.status || 0) >= 400).length,
      requests: entries.filter((entry) => entry.method).length,
      services: [...new Set(entries.map((entry) => entry.service))].length,
    };
  }, [logs, requestsOnly]);

  const visibleEntries = useMemo(
    () => (logs?.entries || []).filter((entry) => !requestsOnly || entry.method),
    [logs, requestsOnly],
  );

  return (
    <div className="p-6 lg:p-10 max-w-7xl mx-auto space-y-7">
      <div className="flex flex-col xl:flex-row xl:items-end xl:justify-between gap-5">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center">
            <ScrollText className="w-6 h-6 text-primary" />
          </div>
          <div>
            <h1 className="text-3xl font-bold text-foreground">Live Lab Logs</h1>
            <p className="text-muted-foreground mt-1 max-w-3xl">
              Watch Nginx request evidence while testing the weak baseline and hardened targets. Use request-only mode for clearer report screenshots.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setShowJson((value) => !value)} className="gap-2">
            <FileJson className="w-4 h-4" />
            {showJson ? "Hide JSON" : "Raw JSON"}
          </Button>
          <Button onClick={load} disabled={loading} className="gap-2">
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>
      </div>

      <div className="grid xl:grid-cols-[1fr_340px] gap-5">
        <div className="space-y-5">
          <div className="bg-card/80 border border-border rounded-2xl p-5">
            <div className="grid md:grid-cols-4 gap-3">
              {[
                ["Log lines", summary.total],
                ["Requests", summary.requests],
                ["4xx/5xx", summary.errors],
                ["Services", summary.services],
              ].map(([label, value]) => (
                <div key={label} className="rounded-xl border border-border bg-background/30 p-4">
                  <p className="text-xs text-muted-foreground">{label}</p>
                  <p className="text-2xl font-bold text-foreground mt-1">{value}</p>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-3 mt-5">
              <select
                value={service}
                onChange={(event) => setService(event.target.value)}
                className="bg-secondary/50 border border-border rounded-lg px-3 py-2 text-sm text-foreground"
              >
                {serviceOptions.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
              <select
                value={tail}
                onChange={(event) => setTail(Number(event.target.value))}
                className="bg-secondary/50 border border-border rounded-lg px-3 py-2 text-sm text-foreground"
              >
                {[80, 180, 300, 600].map((value) => (
                  <option key={value} value={value}>Last {value} lines</option>
                ))}
              </select>
              <label className="flex items-center gap-2 text-sm text-muted-foreground">
                <input
                  type="checkbox"
                  checked={autoRefresh}
                  onChange={(event) => setAutoRefresh(event.target.checked)}
                />
                Auto refresh
              </label>
              <label className="flex items-center gap-2 text-sm text-muted-foreground">
                <input
                  type="checkbox"
                  checked={requestsOnly}
                  onChange={(event) => setRequestsOnly(event.target.checked)}
                />
                Requests only
              </label>
            </div>
          </div>

          {error && (
            <div className="bg-destructive/10 border border-destructive/20 rounded-2xl p-4 flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-destructive flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-destructive">Could not load logs</p>
                <p className="text-sm text-foreground/75 mt-1">{error}</p>
                <p className="text-xs text-muted-foreground mt-2">
                  Start the lab with <code className="font-mono text-foreground">npm run lab</code> and the API with <code className="font-mono text-foreground">npm run scanner-api</code>.
                </p>
              </div>
            </div>
          )}

          <div className="bg-card/80 border border-border rounded-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3 border-b border-border bg-secondary/20">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-primary" />
                <h2 className="font-bold text-foreground">Human-Readable Timeline</h2>
              </div>
              <span className="text-xs text-muted-foreground">
                {requestsOnly ? "filtered to request lines" : logs?.command || "docker compose logs"}
              </span>
            </div>
            <div className="divide-y divide-border max-h-[560px] overflow-auto">
              {visibleEntries.map((entry, index) => (
                <div key={`${entry.raw}-${index}`} className="px-4 py-3 hover:bg-secondary/15">
                  <div className="grid lg:grid-cols-[180px_110px_1fr] gap-3">
                    <div className="flex items-center gap-2 min-w-0">
                      <Server className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                      <div className="min-w-0">
                        <span className="block text-xs text-foreground font-semibold truncate">{entry.service}</span>
                        <span className="block text-[10px] text-muted-foreground uppercase">{entry.source || "docker"}</span>
                      </div>
                    </div>
                    <div>
                      <span className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-mono ${statusTone(entry.status)}`}>
                        {entry.status ? `HTTP ${entry.status}` : entry.method || "log"}
                      </span>
                      {entry.method && (
                        <span className="mt-1 block text-[10px] text-muted-foreground">{requestType(entry)}</span>
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-foreground">{entryTitle(entry)}</p>
                      <p className="text-xs text-muted-foreground mt-1">{explainEntry(entry)}</p>
                      {entry.user_agent && (
                        <p className="text-[11px] text-muted-foreground mt-1 font-mono truncate">UA: {entry.user_agent}</p>
                      )}
                    </div>
                  </div>
                  <details className="mt-3">
                    <summary className="text-xs text-muted-foreground cursor-pointer">Raw line</summary>
                    <pre className="mt-2 text-xs text-foreground/80 font-mono whitespace-pre-wrap break-all rounded-lg border border-border bg-background/35 p-3">{entry.message}</pre>
                  </details>
                </div>
              ))}
              {logs && visibleEntries.length === 0 && (
                <div className="p-8 text-center text-sm text-muted-foreground">
                  No matching log lines returned yet. Run <code className="font-mono text-foreground">demo.ps1 logs</code> or send a request to a lab target.
                </div>
              )}
            </div>
          </div>

          {showJson && (
            <div className="bg-card/80 border border-border rounded-2xl overflow-hidden">
              <div className="flex items-center justify-between px-5 py-3 border-b border-border bg-secondary/20">
                <h2 className="font-bold text-foreground">Raw JSON</h2>
                <CopyButton text={JSON.stringify({ logs, status }, null, 2)} />
              </div>
              <pre className="p-5 text-xs font-mono text-foreground/85 overflow-auto max-h-[520px] whitespace-pre">
                {JSON.stringify({ logs, status }, null, 2)}
              </pre>
            </div>
          )}
        </div>

        <div className="space-y-5">
          <div className="bg-card/80 border border-border rounded-2xl p-5">
            <div className="flex items-center gap-2 mb-3">
              <CheckCircle2 className="w-5 h-5 text-primary" />
              <h2 className="font-bold text-foreground">Docker Status</h2>
            </div>
            <pre className="text-xs font-mono text-foreground/80 whitespace-pre-wrap break-all rounded-xl border border-border bg-background/35 p-3 max-h-72 overflow-auto">
              {status?.raw || "No status yet"}
            </pre>
          </div>

          <div className="bg-card/80 border border-border rounded-2xl p-5">
            <div className="flex items-center gap-2 mb-3">
              <Terminal className="w-5 h-5 text-primary" />
              <h2 className="font-bold text-foreground">Important Commands</h2>
            </div>
            <div className="space-y-3">
              {importantCommands.map((command) => (
                <div key={command} className="rounded-xl border border-border bg-background/35 overflow-hidden">
                  <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-border bg-secondary/20">
                    <span className="text-xs text-muted-foreground">command</span>
                    <CopyButton text={command} />
                  </div>
                  <pre className="p-3 text-xs font-mono text-primary whitespace-pre-wrap break-all">{command}</pre>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

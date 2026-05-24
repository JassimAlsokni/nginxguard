import { useState, useRef } from "react";

import { motion, AnimatePresence } from "framer-motion";
import {
  FileText, Upload, AlertTriangle, CheckCircle2, XCircle,
  Loader2, Globe, Activity, Shield, Copy, Trash2, Zap
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { analyzeLogsLocally } from "@/lib/localAnalysis";

const SAMPLE_LOG = `127.0.0.1 - - [15/May/2026:10:23:01 +0000] "GET / HTTP/1.1" 200 1234 "-" "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"
192.168.1.50 - - [15/May/2026:10:23:15 +0000] "POST /login HTTP/1.1" 401 89 "-" "python-requests/2.28.0"
192.168.1.50 - - [15/May/2026:10:23:15 +0000] "POST /login HTTP/1.1" 401 89 "-" "python-requests/2.28.0"
192.168.1.50 - - [15/May/2026:10:23:16 +0000] "POST /login HTTP/1.1" 401 89 "-" "python-requests/2.28.0"
192.168.1.50 - - [15/May/2026:10:23:16 +0000] "POST /login HTTP/1.1" 401 89 "-" "python-requests/2.28.0"
192.168.1.50 - - [15/May/2026:10:23:17 +0000] "POST /login HTTP/1.1" 401 89 "-" "python-requests/2.28.0"
10.0.0.1 - - [15/May/2026:10:24:00 +0000] "GET /admin HTTP/1.1" 403 162 "-" "sqlmap/1.7 (https://sqlmap.org)"
10.0.0.1 - - [15/May/2026:10:24:01 +0000] "GET /admin?id=1' OR '1'='1 HTTP/1.1" 403 162 "-" "sqlmap/1.7"
203.0.113.5 - - [15/May/2026:10:24:30 +0000] "GET /wp-admin HTTP/1.1" 404 153 "-" "Mozilla/5.0 (compatible; Googlebot/2.1)"
203.0.113.5 - - [15/May/2026:10:24:31 +0000] "GET /.env HTTP/1.1" 403 153 "-" "curl/7.88.1"
203.0.113.5 - - [15/May/2026:10:24:32 +0000] "GET /.git/config HTTP/1.1" 403 153 "-" "curl/7.88.1"
98.76.54.32 - - [15/May/2026:10:25:00 +0000] "GET /api/users HTTP/1.1" 200 4521 "-" "axios/1.4.0"
98.76.54.32 - - [15/May/2026:10:25:01 +0000] "GET /api/users HTTP/1.1" 200 4521 "-" "axios/1.4.0"
45.33.32.156 - - [15/May/2026:10:26:00 +0000] "GET / HTTP/1.1" 200 1234 "-" "masscan"
45.33.32.156 - - [15/May/2026:10:26:00 +0000] "GET /phpmyadmin HTTP/1.1" 404 153 "-" "masscan"
45.33.32.156 - - [15/May/2026:10:26:01 +0000] "GET /mysql HTTP/1.1" 404 153 "-" "masscan"
127.0.0.1 - - [15/May/2026:10:27:10 +0000] "GET /static/app.js HTTP/1.1" 200 89231 "-" "Mozilla/5.0"
127.0.0.1 - - [15/May/2026:10:27:11 +0000] "GET /static/style.css HTTP/1.1" 304 0 "-" "Mozilla/5.0"
172.16.0.1 - - [15/May/2026:10:28:00 +0000] "DELETE /api/users/1 HTTP/1.1" 401 89 "-" "curl/7.88.1"
172.16.0.1 - - [15/May/2026:10:28:01 +0000] "PUT /api/admin/settings HTTP/1.1" 401 89 "-" "curl/7.88.1"`;

function parseNginxLogs(raw) {
  const lines = raw.split("\n").filter(l => l.trim());
  const regex = /^(\S+)\s+\S+\s+\S+\s+\[([^\]]+)\]\s+"([^"]+)"\s+(\d+)\s+(\d+)\s+"([^"]*)"\s+"([^"]*)"/;

  return lines.map((line, i) => {
    const m = line.match(regex);
    if (!m) return { raw: line, index: i, valid: false };
    const [, ip, time, request, status, bytes, referer, ua] = m;
    const [method, path] = request.split(" ");
    return {
      index: i, valid: true, raw: line,
      ip, time, request, method: method || "GET",
      path: path || "/", status: parseInt(status),
      bytes: parseInt(bytes), referer, ua,
    };
  });
}

function detectThreats(entries) {
  const valid = entries.filter(e => e.valid);
  const threats = [];

  // Brute force: same IP, multiple 401/403 in short window
  const ipCounts = {};
  valid.forEach(e => {
    if ([401, 403].includes(e.status)) {
      ipCounts[e.ip] = (ipCounts[e.ip] || 0) + 1;
    }
  });
  Object.entries(ipCounts).forEach(([ip, count]) => {
    if (count >= 3) {
      threats.push({ type: "brute_force", severity: "critical", ip, count, detail: `${count} failed auth attempts from ${ip}` });
    }
  });

  // SQLi / scanner detection
  valid.forEach(e => {
    if (e.ua?.toLowerCase().includes("sqlmap")) threats.push({ type: "sql_injection", severity: "critical", ip: e.ip, count: 1, detail: `SQLMap detected from ${e.ip}: ${e.path}` });
    if (e.ua?.toLowerCase().includes("masscan") || e.ua?.toLowerCase().includes("nmap")) threats.push({ type: "port_scan", severity: "high", ip: e.ip, count: 1, detail: `Scanner detected from ${e.ip} (${e.ua.split("/")[0]})` });
    if (e.path?.match(/\.(env|git|sql|bak|config)($|\/)/)) threats.push({ type: "sensitive_path", severity: "high", ip: e.ip, count: 1, detail: `Sensitive file probe: ${e.path} from ${e.ip}` });
    if (e.path?.includes("' OR ") || e.path?.includes("UNION SELECT") || e.path?.includes("1=1")) threats.push({ type: "sql_injection", severity: "critical", ip: e.ip, count: 1, detail: `SQL injection attempt: ${e.path}` });
    if ([e.method].includes("DELETE") || e.method === "PUT") {
      if (e.status === 401 || e.status === 403) threats.push({ type: "api_probe", severity: "medium", ip: e.ip, count: 1, detail: `Unauthorized ${e.method} attempt: ${e.path}` });
    }
  });

  // Deduplicate
  const seen = new Set();
  return threats.filter(t => {
    const key = `${t.type}-${t.ip}-${t.path}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function statusColor(s) {
  if (s < 300) return "text-primary";
  if (s < 400) return "text-blue-400";
  if (s < 500) return "text-yellow-400";
  return "text-destructive";
}

const SEVERITY_STYLE = {
  critical: "bg-red-500/15 text-red-400 border-red-500/30",
  high: "bg-orange-500/15 text-orange-400 border-orange-500/30",
  medium: "bg-yellow-500/15 text-yellow-400 border-yellow-500/30",
  low: "bg-blue-500/15 text-blue-400 border-blue-500/30",
};

const THREAT_TYPE_LABEL = {
  brute_force: "🔐 Brute Force",
  sql_injection: "💉 SQL Injection",
  port_scan: "🔍 Port Scanner",
  sensitive_path: "📂 Path Probe",
  api_probe: "⚡ API Abuse",
};

export default function LogAnalyzer() {
  const [raw, setRaw] = useState("");
  const [entries, setEntries] = useState([]);
  const [threats, setThreats] = useState([]);
  const [aiAnalysis, setAiAnalysis] = useState(null);
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState("threats");
  const [statusFilter, setStatusFilter] = useState("all");
  const [copied, setCopied] = useState(false);
  const fileRef = useRef();

  const analyze = async (logText) => {
    const parsed = parseNginxLogs(logText);
    const detected = detectThreats(parsed);
    setEntries(parsed);
    setThreats(detected);
    setLoading(true);
    setTab("threats");

    const res = analyzeLogsLocally(logText, detected);

    setAiAnalysis(res);
    setLoading(false);
  };

  const loadSample = () => {
    setRaw(SAMPLE_LOG);
    analyze(SAMPLE_LOG);
  };

  const handleFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = ev.target.result;
      setRaw(text);
      analyze(text);
    };
    reader.readAsText(file);
  };

  const filteredEntries = entries.filter(e => {
    if (!e.valid) return false;
    if (statusFilter === "all") return true;
    if (statusFilter === "2xx") return e.status >= 200 && e.status < 300;
    if (statusFilter === "4xx") return e.status >= 400 && e.status < 500;
    if (statusFilter === "5xx") return e.status >= 500;
    if (statusFilter === "errors") return e.status >= 400;
    return true;
  });

  const stats = {
    total: entries.filter(e => e.valid).length,
    s2xx: entries.filter(e => e.valid && e.status >= 200 && e.status < 300).length,
    s4xx: entries.filter(e => e.valid && e.status >= 400 && e.status < 500).length,
    s5xx: entries.filter(e => e.valid && e.status >= 500).length,
    uniqueIps: new Set(entries.filter(e => e.valid).map(e => e.ip)).size,
    threatCount: threats.length,
    criticalCount: threats.filter(t => t.severity === "critical").length,
  };

  const hasData = entries.length > 0;

  return (
    <div className="p-6 lg:p-10 max-w-6xl mx-auto space-y-6">

      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center">
          <Activity className="w-5 h-5 text-cyan-400" />
        </div>
        <div>
          <h1 className="text-3xl font-bold text-foreground">Nginx Log Analyzer</h1>
          <p className="text-muted-foreground">Detect attacks, scan patterns, and get local remediation</p>
        </div>
      </div>

      {/* Input */}
      <div className="bg-card/80 border border-border rounded-2xl p-6 space-y-4">
        <div className="flex flex-wrap gap-3">
          <Button onClick={loadSample} variant="outline" className="text-xs gap-2">
            <FileText className="w-4 h-4" /> Load Sample Logs
          </Button>
          <Button onClick={() => fileRef.current?.click()} variant="outline" className="text-xs gap-2">
            <Upload className="w-4 h-4" /> Upload access.log
          </Button>
          <input ref={fileRef} type="file" accept=".log,.txt" className="hidden" onChange={handleFile} />
          {hasData && (
            <Button onClick={() => { setRaw(""); setEntries([]); setThreats([]); setAiAnalysis(null); }} variant="ghost" className="text-xs gap-2 text-destructive">
              <Trash2 className="w-4 h-4" /> Clear
            </Button>
          )}
        </div>

        <textarea
          value={raw}
          onChange={(e) => setRaw(e.target.value)}
          placeholder={`Paste Nginx access.log lines here, or click "Load Sample Logs"…\n\nExample:\n127.0.0.1 - - [15/May/2026:10:23:01 +0000] "GET / HTTP/1.1" 200 1234 "-" "Mozilla/5.0"`}
          className="w-full h-40 bg-secondary/30 border border-border rounded-xl p-4 text-xs font-mono text-foreground/80 placeholder:text-muted-foreground/50 resize-none focus:outline-none focus:ring-2 focus:ring-primary/30"
        />
        <Button
          onClick={() => raw && analyze(raw)}
          disabled={!raw || loading}
          className="bg-primary text-primary-foreground hover:bg-primary/90 gap-2"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4" />}
          {loading ? "Analyzing…" : "Analyze Logs"}
        </Button>
      </div>

      {/* Loading */}
      <AnimatePresence>
        {loading && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="bg-card/80 border border-border rounded-2xl p-6 flex items-center gap-4">
            <Loader2 className="w-5 h-5 text-primary animate-spin flex-shrink-0" />
            <div>
              <p className="text-sm font-semibold text-foreground">Running local threat analysis...</p>
              <p className="text-xs text-muted-foreground">Correlating IPs, detecting patterns, generating recommendations</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Results */}
      {hasData && (
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">

          {/* Stats */}
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3">
            {[
              { label: "Total Requests", value: stats.total, icon: Globe, color: "text-foreground" },
              { label: "2xx OK", value: stats.s2xx, icon: CheckCircle2, color: "text-primary" },
              { label: "4xx Errors", value: stats.s4xx, icon: XCircle, color: "text-yellow-400" },
              { label: "5xx Errors", value: stats.s5xx, icon: AlertTriangle, color: "text-destructive" },
              { label: "Unique IPs", value: stats.uniqueIps, icon: Globe, color: "text-blue-400" },
              { label: "Threats", value: stats.threatCount, icon: Shield, color: "text-orange-400" },
              { label: "Critical", value: stats.criticalCount, icon: AlertTriangle, color: "text-red-400" },
            ].map(({ label, value, icon: Icon, color }) => (
              <div key={label} className="bg-card/70 border border-border rounded-xl p-4 text-center">
                <Icon className={`w-4 h-4 mx-auto mb-1 ${color}`} />
                <p className={`text-xl font-bold ${color}`}>{value}</p>
                <p className="text-[10px] text-muted-foreground">{label}</p>
              </div>
            ))}
          </div>

          {/* Local Analysis */}
          {aiAnalysis && (
            <div className="bg-card/80 border border-border rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-foreground flex items-center gap-2">
                  <Zap className="w-5 h-5 text-primary" /> Local Threat Analysis
                </h2>
                <span className={`text-xs px-3 py-1 rounded-full border font-semibold ${
                  aiAnalysis.risk_level?.toLowerCase().includes("high") || aiAnalysis.risk_level?.toLowerCase().includes("critical")
                    ? "bg-red-500/15 text-red-400 border-red-500/30"
                    : aiAnalysis.risk_level?.toLowerCase().includes("medium")
                    ? "bg-yellow-500/15 text-yellow-400 border-yellow-500/30"
                    : "bg-primary/15 text-primary border-primary/30"
                }`}>Risk: {aiAnalysis.risk_level || "Unknown"}</span>
              </div>

              <p className="text-sm text-foreground/80 leading-relaxed">{aiAnalysis.threat_summary}</p>

              <div className="grid md:grid-cols-2 gap-4">
                {aiAnalysis.top_threats?.length > 0 && (
                  <div>
                    <p className="text-xs font-semibold text-red-400 mb-2">Top Threats Detected</p>
                    <ul className="space-y-1">
                      {aiAnalysis.top_threats.map((t, i) => (
                        <li key={i} className="text-xs text-foreground/70 flex gap-2">
                          <span className="text-red-400 flex-shrink-0">•</span>{t}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {aiAnalysis.suspicious_ips?.length > 0 && (
                  <div>
                    <p className="text-xs font-semibold text-orange-400 mb-2">Suspicious IPs</p>
                    <div className="flex flex-wrap gap-2">
                      {aiAnalysis.suspicious_ips.map((ip, i) => (
                        <span key={i} className="text-xs font-mono bg-secondary/50 border border-border px-2 py-0.5 rounded text-foreground/80">{ip}</span>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {aiAnalysis.nginx_fixes?.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-primary mb-2">Nginx Fixes</p>
                  <div className="space-y-2">
                    {aiAnalysis.nginx_fixes.map((fix, i) => (
                      <div key={i} className="relative">
                        <pre className="text-xs font-mono bg-background/60 border border-border rounded-lg p-3 overflow-x-auto text-primary pr-16 whitespace-pre-wrap">{fix}</pre>
                        <button
                          onClick={() => { navigator.clipboard.writeText(fix); }}
                          className="absolute top-2 right-2 text-muted-foreground hover:text-foreground p-1"
                        >
                          <Copy className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {aiAnalysis.recommendations?.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-muted-foreground mb-2">Recommendations</p>
                  <ul className="space-y-1.5">
                    {aiAnalysis.recommendations.map((r, i) => (
                      <li key={i} className="text-xs text-foreground/70 flex gap-2">
                        <CheckCircle2 className="w-3 h-3 text-primary flex-shrink-0 mt-0.5" />{r}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {/* Threat list */}
          {threats.length > 0 && (
            <div className="bg-card/80 border border-red-500/15 rounded-2xl p-6 space-y-3">
              <h2 className="font-bold text-foreground flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-red-400" />
                Detected Threats ({threats.length})
              </h2>
              <div className="space-y-2">
                {threats.map((t, i) => (
                  <div key={i} className={`flex items-start gap-3 p-3 rounded-xl border ${SEVERITY_STYLE[t.severity]} bg-opacity-10`}>
                    <span className="text-base">{THREAT_TYPE_LABEL[t.type]?.split(" ")[0]}</span>
                    <div className="flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`text-xs font-bold px-2 py-0.5 rounded-full border ${SEVERITY_STYLE[t.severity]}`}>{t.severity.toUpperCase()}</span>
                        <span className="text-xs font-medium text-foreground">{THREAT_TYPE_LABEL[t.type]?.split(" ").slice(1).join(" ")}</span>
                        <code className="text-xs font-mono text-muted-foreground">{t.ip}</code>
                      </div>
                      <p className="text-xs text-foreground/70 mt-1">{t.detail}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Log table */}
          <div className="bg-card/80 border border-border rounded-2xl overflow-hidden">
            <div className="flex items-center justify-between p-4 border-b border-border flex-wrap gap-3">
              <h2 className="font-bold text-foreground flex items-center gap-2">
                <FileText className="w-5 h-5 text-muted-foreground" /> Request Log
              </h2>
              <div className="flex gap-2 flex-wrap">
                {["all", "2xx", "4xx", "5xx", "errors"].map(f => (
                  <button
                    key={f}
                    onClick={() => setStatusFilter(f)}
                    className={`text-xs px-3 py-1.5 rounded-lg border transition-all font-medium ${
                      statusFilter === f
                        ? "bg-primary/15 text-primary border-primary/30"
                        : "bg-secondary/40 text-muted-foreground border-border hover:text-foreground"
                    }`}
                  >
                    {f === "all" ? "All" : f === "errors" ? "Errors (4xx+5xx)" : f}
                  </button>
                ))}
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs font-mono">
                <thead>
                  <tr className="border-b border-border bg-secondary/20">
                    <th className="text-left px-4 py-2 text-muted-foreground font-semibold">IP</th>
                    <th className="text-left px-4 py-2 text-muted-foreground font-semibold">Time</th>
                    <th className="text-left px-4 py-2 text-muted-foreground font-semibold">Method</th>
                    <th className="text-left px-4 py-2 text-muted-foreground font-semibold">Path</th>
                    <th className="text-left px-4 py-2 text-muted-foreground font-semibold">Status</th>
                    <th className="text-left px-4 py-2 text-muted-foreground font-semibold">Bytes</th>
                    <th className="text-left px-4 py-2 text-muted-foreground font-semibold">User-Agent</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredEntries.slice(0, 100).map((e, i) => {
                    const isThreatIp = threats.some(t => t.ip === e.ip);
                    return (
                      <tr key={i} className={`hover:bg-secondary/20 transition-colors ${isThreatIp ? "bg-red-500/5" : ""}`}>
                        <td className={`px-4 py-2 ${isThreatIp ? "text-red-400 font-bold" : "text-foreground/80"}`}>{e.ip}</td>
                        <td className="px-4 py-2 text-muted-foreground whitespace-nowrap">{e.time}</td>
                        <td className="px-4 py-2">
                          <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                            e.method === "GET" ? "bg-primary/10 text-primary" :
                            e.method === "POST" ? "bg-yellow-500/10 text-yellow-400" :
                            "bg-red-500/10 text-red-400"
                          }`}>{e.method}</span>
                        </td>
                        <td className="px-4 py-2 text-foreground/80 max-w-48 truncate">{e.path}</td>
                        <td className={`px-4 py-2 font-bold ${statusColor(e.status)}`}>{e.status}</td>
                        <td className="px-4 py-2 text-muted-foreground">{e.bytes?.toLocaleString()}</td>
                        <td className="px-4 py-2 text-muted-foreground max-w-48 truncate">{e.ua}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {filteredEntries.length > 100 && (
                <p className="text-xs text-muted-foreground text-center py-3">Showing first 100 of {filteredEntries.length} entries</p>
              )}
            </div>
          </div>

        </motion.div>
      )}
    </div>
  );
}

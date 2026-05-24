import { useState } from "react";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  ExternalLink,
  FileDown,
  Play,
  Shield,
  Terminal,
  XCircle,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import LiveScanTrace from "@/components/scanner/LiveScanTrace";
import { getGrade } from "@/lib/securityChecks";
import { runLiveOneClickVulnerabilitySuite } from "@/lib/localAnalysis";

const labCommand = "npm run lab";
const stopCommand = "npm run lab:stop";

function CopyButton({ text }) {
  const [copied, setCopied] = useState(false);

  return (
    <button
      onClick={() => {
        navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      }}
      className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1 transition-colors"
    >
      <Copy className="w-3 h-3" />
      {copied ? "Copied" : "Copy"}
    </button>
  );
}

function ScorePanel({ title, audit, tone }) {
  const { grade, color } = getGrade(audit.score);

  return (
    <div className="bg-card/80 border border-border rounded-2xl p-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs text-muted-foreground uppercase tracking-wider">
            {title}
          </p>
          <p className={`text-4xl font-black mt-2 ${color}`}>{grade}</p>
          <p className="text-sm text-muted-foreground">{audit.score}/100</p>
        </div>
        <div
          className={`w-12 h-12 rounded-xl border flex items-center justify-center ${tone}`}
        >
          {audit.score >= 80 ? (
            <Shield className="w-5 h-5" />
          ) : (
            <AlertTriangle className="w-5 h-5" />
          )}
        </div>
      </div>
      <div className="mt-4 space-y-2">
        {audit.checks.slice(0, 5).map((check) => (
          <div key={check.key} className="flex items-center justify-between gap-3 text-xs">
            <span className="text-foreground/80">{check.name}</span>
            {check.result.pass ? (
              <CheckCircle2 className="w-3.5 h-3.5 text-primary flex-shrink-0" />
            ) : (
              <XCircle className="w-3.5 h-3.5 text-destructive flex-shrink-0" />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export default function OneClickVulnRunner() {
  const [running, setRunning] = useState(false);
  const [results, setResults] = useState(null);
  const [error, setError] = useState("");

  const runSuite = async () => {
    setRunning(true);
    setResults(null);
    setError("");

    try {
      await new Promise((resolve) => setTimeout(resolve, 250));
      setResults(await runLiveOneClickVulnerabilitySuite());
    } catch (suiteError) {
      setError(suiteError.message || "One-click scan failed");
    } finally {
      setRunning(false);
    }
  };

  const exportReport = () => {
    if (!results) return;
    const lines = [
      "NGINXGUARD ONE-CLICK HEADER PROOF REPORT",
      `Generated: ${results.generatedAt}`,
      "",
      `Weak baseline score: ${results.vulnerable.score}/100`,
      `Hardened target score: ${results.secure.score}/100`,
      `Mitigations proven: ${results.prevented.length}`,
      "",
      "FINDINGS",
      ...results.findings.map(
        (finding) =>
          `- ${finding.title}: ${finding.vulnerable ? "weak baseline exposed" : "not exposed"}; mitigation: ${finding.mitigation}`
      ),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/plain" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `nginxguard-one-click-${Date.now()}.txt`;
    a.click();
  };

  return (
    <div className="p-6 lg:p-10 max-w-6xl mx-auto space-y-8">
      <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-5">
        <div className="flex items-start gap-4">
          <div className="w-11 h-11 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center">
            <Zap className="w-5 h-5 text-amber-300" />
          </div>
          <div>
            <h1 className="text-3xl font-bold text-foreground">
              One-Click Header Proof
            </h1>
            <p className="text-muted-foreground mt-1 max-w-2xl">
              Run the local before/after comparison in the browser: weak baseline
              Nginx profile vs hardened Nginx profile, using the local scanner API.
            </p>
          </div>
        </div>

        <Button
          onClick={runSuite}
          disabled={running}
          className="gap-2"
        >
          <Play className="w-4 h-4" />
          {running ? "Running..." : "Run All Checks"}
        </Button>
      </div>

      <div className="grid lg:grid-cols-3 gap-4">
        <div className="bg-card/80 border border-border rounded-2xl p-5 lg:col-span-2">
          <div className="flex items-center gap-3 mb-4">
            <Terminal className="w-5 h-5 text-primary" />
            <h2 className="font-bold text-foreground">Local Lab Command</h2>
          </div>
          <p className="text-sm text-muted-foreground mb-4">
            Start the Docker lab once, then use this page repeatedly.
          </p>
          <div className="grid md:grid-cols-2 gap-3">
            <div className="border border-border rounded-xl overflow-hidden">
              <div className="flex items-center justify-between px-4 py-2 bg-secondary/30 border-b border-border">
                <span className="text-xs font-mono text-muted-foreground">start lab</span>
                <CopyButton text={labCommand} />
              </div>
              <pre className="p-4 text-sm font-mono text-primary bg-background/50">{labCommand}</pre>
            </div>
            <div className="border border-border rounded-xl overflow-hidden">
              <div className="flex items-center justify-between px-4 py-2 bg-secondary/30 border-b border-border">
                <span className="text-xs font-mono text-muted-foreground">stop lab</span>
                <CopyButton text={stopCommand} />
              </div>
              <pre className="p-4 text-sm font-mono text-primary bg-background/50">{stopCommand}</pre>
            </div>
          </div>
        </div>

        <div className="bg-card/80 border border-border rounded-2xl p-5">
          <h2 className="font-bold text-foreground mb-3">Targets</h2>
          <div className="space-y-2">
            <a
              href="http://localhost:8082"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between p-3 rounded-lg bg-amber-500/10 border border-amber-500/20 text-sm text-amber-300"
            >
              Weak baseline HTTP target
              <ExternalLink className="w-4 h-4" />
            </a>
            <a
              href="https://localhost:8443"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between p-3 rounded-lg bg-primary/10 border border-primary/20 text-sm text-primary"
            >
              Hardened HTTPS target
              <ExternalLink className="w-4 h-4" />
            </a>
          </div>
        </div>
      </div>

      {running && (
        <div className="bg-card/80 border border-border rounded-2xl p-8 flex items-center gap-4">
          <div className="w-10 h-10 rounded-full border-4 border-primary/20 border-t-primary animate-spin" />
          <div>
            <p className="font-semibold text-foreground">Running live header checks</p>
            <p className="text-sm text-muted-foreground">
              Calling the local scanner API for port 8082 and port 8443.
            </p>
          </div>
        </div>
      )}

      {error && (
        <div className="bg-destructive/10 border border-destructive/20 rounded-2xl p-4">
          <p className="text-sm text-destructive">{error}</p>
        </div>
      )}

      {results && (
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-foreground">Results</h2>
              <p className="text-sm text-muted-foreground">Generated {results.generatedAt}</p>
            </div>
            <Button variant="outline" size="sm" onClick={exportReport} className="gap-2">
              <FileDown className="w-4 h-4" />
              Export
            </Button>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <ScorePanel
              title="Weak baseline target"
              audit={results.vulnerable}
              tone="bg-amber-500/10 border-amber-500/20 text-amber-300"
            />
            <ScorePanel
              title="Hardened target"
              audit={results.secure}
              tone="bg-primary/10 border-primary/20 text-primary"
            />
          </div>

          <div className="grid xl:grid-cols-2 gap-4">
            <LiveScanTrace trace={results.vulnerable.trace} />
            <LiveScanTrace trace={results.secure.trace} />
          </div>

          <div className="bg-card/80 border border-border rounded-2xl p-5">
            <h3 className="font-bold text-foreground mb-4">
              Controls Covered
            </h3>
            <div className="grid md:grid-cols-2 gap-3">
              {results.findings.map((finding) => (
                <div
                  key={finding.title}
                  className="border border-border rounded-xl p-4 bg-background/20"
                >
                  <div className="flex items-center gap-2">
                    {finding.vulnerable ? (
                      <AlertTriangle className="w-4 h-4 text-amber-300" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4 text-primary" />
                    )}
                    <h4 className="font-semibold text-foreground text-sm">
                      {finding.title}
                    </h4>
                  </div>
                  <p className="text-xs text-muted-foreground mt-2">
                    {finding.mitigation}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </motion.div>
      )}
    </div>
  );
}

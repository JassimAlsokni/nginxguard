import { useState } from "react";
import { Check, Copy, FileText, Terminal } from "lucide-react";

function CopyButton({ text }) {
  const [copied, setCopied] = useState(false);

  const copy = () => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <button
      onClick={copy}
      className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1 transition-colors"
    >
      {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
      {copied ? "Copied" : "Copy"}
    </button>
  );
}

export default function DockerConfigExplainer({ tabs }) {
  const tabEntries = Object.entries(tabs);
  const [activeTab, setActiveTab] = useState(tabEntries[0]?.[0] || "");
  const active = tabs[activeTab] || tabEntries[0]?.[1];

  if (!active) {
    return null;
  }

  return (
    <section className="bg-card/80 border border-border rounded-2xl overflow-hidden">
      <div className="p-6 border-b border-border flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
        <div className="flex items-start gap-4">
          <div className="w-11 h-11 rounded-xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center flex-shrink-0">
            <Terminal className="w-5 h-5 text-cyan-400" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-foreground">
              Docker Nginx Lab
            </h2>
            <p className="text-sm text-muted-foreground mt-1 max-w-2xl">
              Run a local Nginx reverse proxy with TLS, security headers, and
              rate limiting for hands-on testing.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {tabEntries.map(([key, tab]) => (
            <button
              key={key}
              onClick={() => setActiveTab(key)}
              className={`px-3 py-2 rounded-lg text-xs font-semibold border transition-all flex items-center gap-2 ${
                activeTab === key
                  ? "bg-primary/15 text-primary border-primary/30"
                  : "bg-secondary/40 text-muted-foreground border-border hover:text-foreground"
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-none overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3 bg-secondary/30 border-b border-border">
          <span className="text-xs font-mono text-muted-foreground">
            {active.label}
          </span>
          <CopyButton text={active.code} />
        </div>
        <pre className="p-5 text-xs font-mono text-foreground/90 overflow-x-auto bg-background/50 leading-relaxed whitespace-pre-wrap max-h-[560px]">
          {active.code}
        </pre>
      </div>
    </section>
  );
}

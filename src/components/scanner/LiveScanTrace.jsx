import { useMemo, useState } from "react";
import { Check, ChevronDown, ChevronUp, Copy, Radio, Server, Terminal } from "lucide-react";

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
      className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1 transition-colors"
    >
      {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
      {copied ? "Copied" : "Copy"}
    </button>
  );
}

function CommandBlock({ label, command }) {
  return (
    <div className="border border-border rounded-xl overflow-hidden bg-background/30">
      <div className="flex items-center justify-between gap-3 px-4 py-2 bg-secondary/30 border-b border-border">
        <span className="text-xs font-semibold text-muted-foreground">{label}</span>
        <CopyButton text={command} />
      </div>
      <pre className="p-3 text-xs font-mono text-primary overflow-x-auto whitespace-pre-wrap break-all">
        {command}
      </pre>
    </div>
  );
}

export default function LiveScanTrace({ trace }) {
  const [open, setOpen] = useState(true);
  const rawJson = useMemo(() => JSON.stringify(trace?.response || {}, null, 2), [trace]);

  if (!trace) return null;

  const headers = trace.response?.headers || {};
  const headerRows = Object.entries(headers).filter(([, value]) => value !== null && value !== undefined);

  return (
    <div className="bg-card/80 border border-border rounded-2xl overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between gap-3 p-4 hover:bg-secondary/20 transition-colors text-left"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center flex-shrink-0">
            <Radio className="w-4 h-4 text-primary" />
          </div>
          <div className="min-w-0">
            <h3 className="font-bold text-foreground">Live Commands and Response</h3>
            <p className="text-xs text-muted-foreground truncate">
              {trace.mode} {"->"} {trace.targetUrl}
            </p>
          </div>
        </div>
        {open ? (
          <ChevronUp className="w-4 h-4 text-muted-foreground flex-shrink-0" />
        ) : (
          <ChevronDown className="w-4 h-4 text-muted-foreground flex-shrink-0" />
        )}
      </button>

      {open && (
        <div className="border-t border-border p-4 space-y-4">
          {trace.error && (
            <div className="rounded-xl border border-yellow-500/25 bg-yellow-500/10 p-3">
              <p className="text-xs font-semibold text-yellow-400">Fallback reason</p>
              <p className="text-xs text-foreground/75 mt-1">{trace.error}</p>
            </div>
          )}

          <div>
            <div className="flex items-center gap-2 mb-3">
              <Terminal className="w-4 h-4 text-primary" />
              <p className="text-sm font-semibold text-foreground">Commands called</p>
            </div>
            <div className="grid lg:grid-cols-3 gap-3">
              {trace.commands?.map((item) => (
                <CommandBlock key={item.label} label={item.label} command={item.command} />
              ))}
            </div>
          </div>

          {headerRows.length > 0 && (
            <div>
              <div className="flex items-center gap-2 mb-3">
                <Server className="w-4 h-4 text-primary" />
                <p className="text-sm font-semibold text-foreground">Response headers</p>
              </div>
              <div className="border border-border rounded-xl overflow-hidden">
                {headerRows.map(([key, value]) => (
                  <div
                    key={key}
                    className="grid md:grid-cols-[220px_1fr] gap-2 px-3 py-2 border-b border-border last:border-b-0 bg-background/25"
                  >
                    <span className="text-xs font-mono text-muted-foreground break-all">{key}</span>
                    <span className="text-xs font-mono text-foreground break-all">{String(value)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div>
            <div className="flex items-center justify-between gap-3 mb-2">
              <p className="text-sm font-semibold text-foreground">Raw scanner response</p>
              <CopyButton text={rawJson} />
            </div>
            <pre className="max-h-80 overflow-auto rounded-xl border border-border bg-background/60 p-4 text-xs font-mono text-foreground/85 whitespace-pre">
              {rawJson}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}

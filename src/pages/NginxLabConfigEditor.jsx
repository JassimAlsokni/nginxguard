import { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  FileCode2,
  Play,
  RefreshCw,
  RotateCw,
  Save,
  Terminal,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { getLabConfig, runLabNginxCommand, saveLabConfig } from "@/lib/localAnalysis";

const presets = {
  vulnerable: `server {
    listen 80;
    server_name localhost;
    server_tokens on;
    access_log /var/log/nginx/access.log;
    error_log /var/log/nginx/error.log warn;

    add_header Access-Control-Allow-Origin "*";

    location / {
        root /usr/share/nginx/html;
        index index.html;
    }
}`,
  improved: `server {
    listen 80;
    server_name localhost;
    server_tokens off;
    access_log /var/log/nginx/access.log;
    error_log /var/log/nginx/error.log warn;

    add_header X-Frame-Options "DENY" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;
    add_header Content-Security-Policy "default-src 'self'; script-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none';" always;
    add_header Permissions-Policy "geolocation=(), microphone=(), camera=(), payment=()" always;
    add_header Cross-Origin-Opener-Policy "same-origin" always;

    location ~ /\\.(?!well-known) {
        deny all;
    }

    location ~* \\.(env|git|htaccess|sql|bak|config|ini|log)$ {
        deny all;
    }

    location / {
        root /usr/share/nginx/html;
        index index.html;
    }
}`,
};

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

function CommandOutput({ title, result }) {
  if (!result) return null;
  return (
    <div className={`rounded-2xl border p-4 ${result.ok ? "border-primary/20 bg-primary/5" : "border-destructive/20 bg-destructive/10"}`}>
      <div className="flex items-center gap-2 mb-2">
        {result.ok ? <CheckCircle2 className="w-4 h-4 text-primary" /> : <AlertTriangle className="w-4 h-4 text-destructive" />}
        <h3 className="font-semibold text-foreground text-sm">{title}</h3>
      </div>
      <p className="text-xs font-mono text-muted-foreground mb-2 break-all">{result.command}</p>
      <pre className="text-xs font-mono text-foreground/85 whitespace-pre-wrap break-all max-h-72 overflow-auto">
        {[result.stdout, result.stderr, result.error].filter(Boolean).join("\n") || "Command completed."}
      </pre>
    </div>
  );
}

export default function NginxLabConfigEditor() {
  const [target, setTarget] = useState("vulnerable");
  const [config, setConfig] = useState("");
  const [formConfig, setFormConfig] = useState({
    serverTokens: false,
    corsWildcard: false,
    hsts: false,
    hstsValue: "max-age=63072000; includeSubDomains; preload",
    csp: true,
    cspValue: "default-src 'self'; script-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none';",
    xFrame: true,
    xFrameValue: "DENY",
    xContentType: true,
    referrer: true,
    referrerValue: "strict-origin-when-cross-origin",
    permissions: true,
    permissionsValue: "geolocation=(), microphone=(), camera=(), payment=()",
    coop: true,
    blockDotfiles: true,
  });
  const [metadata, setMetadata] = useState(null);
  const [commandResult, setCommandResult] = useState(null);
  const [saveResult, setSaveResult] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const body = await getLabConfig(target);
      setMetadata(body);
      setConfig(body.content);
      setCommandResult(null);
      setSaveResult(null);
    } catch (loadError) {
      setError(loadError.message || "Failed to load Nginx config");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target]);

  const save = async () => {
    setLoading(true);
    setError("");
    try {
      setSaveResult(await saveLabConfig(target, config));
    } catch (saveError) {
      setError(saveError.message || "Failed to save config");
    } finally {
      setLoading(false);
    }
  };

  const runCommand = async (action) => {
    setLoading(true);
    setError("");
    try {
      setCommandResult(await runLabNginxCommand(target, action));
    } catch (commandError) {
      setError(commandError.message || "Failed to run Nginx command");
    } finally {
      setLoading(false);
    }
  };

  const updateForm = (key, value) => {
    setFormConfig((previous) => ({ ...previous, [key]: value }));
  };

  const buildConfigFromForm = () => {
    const lines = [
      "server {",
      "    listen 80;",
      "    server_name localhost;",
      `    server_tokens ${formConfig.serverTokens ? "on" : "off"};`,
      "    access_log /var/log/nginx/access.log;",
      "    error_log /var/log/nginx/error.log warn;",
      "",
    ];

    if (formConfig.corsWildcard) {
      lines.push('    add_header Access-Control-Allow-Origin "*";');
    }
    if (formConfig.hsts) {
      lines.push(`    add_header Strict-Transport-Security "${formConfig.hstsValue}" always;`);
    }
    if (formConfig.xFrame) {
      lines.push(`    add_header X-Frame-Options "${formConfig.xFrameValue}" always;`);
    }
    if (formConfig.xContentType) {
      lines.push('    add_header X-Content-Type-Options "nosniff" always;');
    }
    if (formConfig.referrer) {
      lines.push(`    add_header Referrer-Policy "${formConfig.referrerValue}" always;`);
    }
    if (formConfig.csp) {
      lines.push(`    add_header Content-Security-Policy "${formConfig.cspValue}" always;`);
    }
    if (formConfig.permissions) {
      lines.push(`    add_header Permissions-Policy "${formConfig.permissionsValue}" always;`);
    }
    if (formConfig.coop) {
      lines.push('    add_header Cross-Origin-Opener-Policy "same-origin" always;');
    }

    if (
      formConfig.corsWildcard ||
      formConfig.hsts ||
      formConfig.xFrame ||
      formConfig.xContentType ||
      formConfig.referrer ||
      formConfig.csp ||
      formConfig.permissions ||
      formConfig.coop
    ) {
      lines.push("");
    }

    if (formConfig.blockDotfiles) {
      lines.push("    location ~ /\\.(?!well-known) {");
      lines.push("        deny all;");
      lines.push("    }");
      lines.push("");
      lines.push("    location ~* \\.(env|git|htaccess|sql|bak|config|ini|log)$ {");
      lines.push("        deny all;");
      lines.push("    }");
      lines.push("");
    }

    lines.push("    location / {");
    lines.push("        root /usr/share/nginx/html;");
    lines.push("        index index.html;");
    lines.push("    }");
    lines.push("}");

    setConfig(lines.join("\n"));
  };

  const formRows = [
    { key: "serverTokens", label: "Expose Nginx version", help: "Turn on only for the vulnerable lesson." },
    { key: "corsWildcard", label: "Wildcard CORS", help: "Turn on only to show why Access-Control-Allow-Origin: * is risky." },
    { key: "hsts", label: "HSTS", field: "hstsValue" },
    { key: "xFrame", label: "X-Frame-Options", field: "xFrameValue" },
    { key: "xContentType", label: "X-Content-Type-Options: nosniff" },
    { key: "referrer", label: "Referrer-Policy", field: "referrerValue" },
    { key: "csp", label: "Content-Security-Policy", field: "cspValue", wide: true },
    { key: "permissions", label: "Permissions-Policy", field: "permissionsValue", wide: true },
    { key: "coop", label: "Cross-Origin-Opener-Policy" },
    { key: "blockDotfiles", label: "Block .env, .git, backups, config files" },
  ];

  return (
    <div className="p-6 lg:p-10 max-w-7xl mx-auto space-y-7">
      <div className="flex flex-col xl:flex-row xl:items-end xl:justify-between gap-5">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center">
            <FileCode2 className="w-6 h-6 text-primary" />
          </div>
          <div>
            <h1 className="text-3xl font-bold text-foreground">Lab Nginx Config Editor</h1>
            <p className="text-muted-foreground mt-1 max-w-3xl">
              Edit the local lab configuration, test it with <code className="font-mono text-foreground">nginx -t</code>, and restart the Docker service.
              This is for classroom demonstrations of insecure vs hardened Nginx.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={load} disabled={loading} className="gap-2">
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            Reload
          </Button>
          <Button onClick={save} disabled={loading} className="gap-2">
            <Save className="w-4 h-4" />
            Save Config
          </Button>
        </div>
      </div>

      <div className="grid xl:grid-cols-[1fr_360px] gap-5">
        <div className="bg-card/80 border border-border rounded-2xl overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 border-b border-border bg-secondary/20">
            <div className="flex items-center gap-3">
              <select
                value={target}
                onChange={(event) => setTarget(event.target.value)}
                className="bg-secondary/50 border border-border rounded-lg px-3 py-2 text-sm text-foreground"
              >
                <option value="vulnerable">Vulnerable site config</option>
                <option value="secure">Secure site config</option>
              </select>
              <span className="text-xs text-muted-foreground font-mono break-all">{metadata?.path}</span>
            </div>
            <CopyButton text={config} />
          </div>
          <textarea
            value={config}
            onChange={(event) => setConfig(event.target.value)}
            spellCheck={false}
            className="w-full min-h-[680px] resize-y bg-background/60 text-foreground font-mono text-xs leading-relaxed p-5 outline-none"
          />
        </div>

        <div className="space-y-5">
          <div className="bg-card/80 border border-border rounded-2xl p-5">
            <h2 className="font-bold text-foreground mb-2">Header Form Builder</h2>
            <p className="text-xs text-muted-foreground mb-4">
              Toggle required headers, edit their values, then apply the generated Nginx config to the editor.
            </p>
            <div className="space-y-3">
              {formRows.map((row) => (
                <div key={row.key} className="rounded-xl border border-border bg-background/25 p-3">
                  <label className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      checked={formConfig[row.key]}
                      onChange={(event) => updateForm(row.key, event.target.checked)}
                      className="mt-1"
                    />
                    <span className="flex-1 min-w-0">
                      <span className="block text-sm font-semibold text-foreground">{row.label}</span>
                      {row.help && <span className="block text-xs text-muted-foreground mt-0.5">{row.help}</span>}
                    </span>
                  </label>
                  {row.field && formConfig[row.key] && (
                    <textarea
                      value={formConfig[row.field]}
                      onChange={(event) => updateForm(row.field, event.target.value)}
                      rows={row.wide ? 3 : 1}
                      className="mt-3 w-full bg-secondary/40 border border-border rounded-lg px-3 py-2 text-xs font-mono text-foreground outline-none focus:ring-2 focus:ring-primary/30"
                    />
                  )}
                </div>
              ))}
            </div>
            <Button onClick={buildConfigFromForm} className="w-full mt-4">
              Apply Form To Editor
            </Button>
          </div>

          <div className="bg-card/80 border border-border rounded-2xl p-5">
            <div className="flex items-center gap-2 mb-4">
              <Terminal className="w-5 h-5 text-primary" />
              <h2 className="font-bold text-foreground">Nginx Commands</h2>
            </div>
            <div className="grid gap-2">
              <Button variant="outline" onClick={() => runCommand("test")} disabled={loading} className="justify-start gap-2">
                <Play className="w-4 h-4" />
                Test config
              </Button>
              <Button variant="outline" onClick={() => runCommand("reload")} disabled={loading} className="justify-start gap-2">
                <RotateCw className="w-4 h-4" />
                Restart service
              </Button>
              <Button variant="outline" onClick={() => runCommand("dump")} disabled={loading} className="justify-start gap-2">
                <FileCode2 className="w-4 h-4" />
                Dump active Nginx config
              </Button>
            </div>

            {metadata?.commands && (
              <div className="space-y-3 mt-5">
                {Object.entries(metadata.commands).map(([label, command]) => (
                  <div key={label} className="rounded-xl border border-border bg-background/35 overflow-hidden">
                    <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-border bg-secondary/20">
                      <span className="text-xs text-muted-foreground">{label}</span>
                      <CopyButton text={command} />
                    </div>
                    <pre className="p-3 text-xs font-mono text-primary whitespace-pre-wrap break-all">{command}</pre>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-card/80 border border-border rounded-2xl p-5">
            <h2 className="font-bold text-foreground mb-3">Teaching Presets</h2>
            <div className="space-y-2">
              <Button variant="outline" onClick={() => setConfig(presets.vulnerable)} className="w-full justify-start">
                Load intentionally vulnerable config
              </Button>
              <Button variant="outline" onClick={() => setConfig(presets.improved)} className="w-full justify-start">
                Load improved teaching config
              </Button>
            </div>
            <p className="text-xs text-muted-foreground mt-3">
              Save, test, then restart the service. After restart, run Website Tester or Validation Probes to show the impact.
            </p>
          </div>

          {error && (
            <div className="bg-destructive/10 border border-destructive/20 rounded-2xl p-4">
              <p className="font-semibold text-destructive">Config action failed</p>
              <p className="text-sm text-foreground/75 mt-1">{error}</p>
            </div>
          )}

          {saveResult && (
            <div className="rounded-2xl border border-primary/20 bg-primary/5 p-4">
              <div className="flex items-center gap-2 mb-2">
                <CheckCircle2 className="w-4 h-4 text-primary" />
                <h3 className="font-semibold text-foreground">Saved</h3>
              </div>
              <p className="text-xs text-muted-foreground break-all">Backup: {saveResult.backup_path}</p>
            </div>
          )}

          <CommandOutput title="Command Output" result={commandResult} />
        </div>
      </div>
    </div>
  );
}

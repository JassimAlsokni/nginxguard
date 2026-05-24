import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ArrowRight,
  CheckCircle2,
  FileCode2,
  FileText,
  Globe,
  Lock,
  Play,
  Radar,
  ScrollText,
  Settings,
  Shield,
  Terminal,
  Zap,
} from "lucide-react";

const primaryActions = [
  {
    title: "Run Lab",
    desc: "Start the weak baseline and hardened Nginx targets.",
    icon: Play,
    path: "/vuln-lab",
    command: "npm run lab",
    tone: "border-emerald-500/20 bg-emerald-500/5 text-emerald-400",
  },
  {
    title: "Scan Website",
    desc: "Test headers, TLS, score, raw JSON, and live command trace.",
    icon: Globe,
    path: "/real-test",
    command: "npm run scanner-api",
    tone: "border-cyan-500/20 bg-cyan-500/5 text-cyan-400",
  },
  {
    title: "Run Validation Probes",
    desc: "Compare baseline vs secure behavior with validated local probes.",
    icon: Radar,
    path: "/validation-probes",
    command: "Open Validation Probes",
    tone: "border-rose-500/20 bg-rose-500/5 text-rose-400",
  },
];

const workflow = [
  {
    title: "1. Start",
    text: "Bring up Docker, the scanner API, and the Vite UI.",
    icon: Terminal,
  },
  {
    title: "2. Baseline",
    text: "Open the weak baseline target and show missing headers or exposed paths.",
    icon: Shield,
  },
  {
    title: "3. Fix",
    text: "Edit Nginx config with the form builder, test it, then restart.",
    icon: FileCode2,
  },
  {
    title: "4. Prove",
    text: "Re-run scans and logs so the class can see what changed.",
    icon: CheckCircle2,
  },
];

const labTools = [
  {
    title: "One-Click Runner",
    desc: "Single-page comparison of weak baseline and hardened lab targets.",
    icon: Zap,
    path: "/one-click-vuln-runner",
  },
  {
    title: "Live Logs",
    desc: "Human-readable Nginx and Docker events plus raw JSON.",
    icon: ScrollText,
    path: "/live-lab-logs",
  },
  {
    title: "Config Editor",
    desc: "Form-based header editing, config test, reload, and active config dump.",
    icon: FileCode2,
    path: "/lab-config-editor",
  },
];

const buildTools = [
  {
    title: "Config Generator",
    desc: "Create hardened reverse proxy configs for production projects.",
    icon: Settings,
    path: "/config-generator",
  },
  {
    title: "Security Headers",
    desc: "Reference for each required browser security header.",
    icon: Shield,
    path: "/security-headers",
  },
  {
    title: "SSL/TLS Guide",
    desc: "TLS, certificates, ciphers, HSTS, and deployment notes.",
    icon: Lock,
    path: "/ssl-tls-guide",
  },
  {
    title: "Nginx Docs",
    desc: "Reverse proxy directives and lab configuration reference.",
    icon: FileText,
    path: "/nginx-docs",
  },
  {
    title: "Test Commands",
    desc: "Validated commands for headers, TLS, config, logs, and repository checks.",
    icon: Terminal,
    path: "/command-tests",
  },
];

const checklist = [
  "Website Tester is the single scanner entry point.",
  "Old /scanner links redirect to Website Tester.",
  "Live logs show readable events and raw JSON.",
  "Config Editor supports form-based security header changes.",
  "Validation probes stay local to the Docker lab.",
];

function ActionCard({ action, index }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.06 }}
    >
      <Link
        to={action.path}
        className={`block h-full rounded-lg border p-5 transition-colors hover:bg-secondary/40 ${action.tone}`}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-current/20 bg-background/40">
                <action.icon className="h-5 w-5" />
              </div>
              <h3 className="font-semibold text-foreground">{action.title}</h3>
            </div>
            <p className="text-sm leading-relaxed text-muted-foreground">{action.desc}</p>
            <code className="block rounded-md border border-border bg-background/70 px-3 py-2 text-xs text-foreground">
              {action.command}
            </code>
          </div>
          <ArrowRight className="mt-1 h-4 w-4 shrink-0" />
        </div>
      </Link>
    </motion.div>
  );
}

function ToolCard({ tool }) {
  return (
    <Link
      to={tool.path}
      className="group flex h-full flex-col rounded-lg border border-border bg-card/70 p-5 transition-colors hover:border-primary/30 hover:bg-secondary/30"
    >
      <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-secondary/30 text-primary">
        <tool.icon className="h-5 w-5" />
      </div>
      <h3 className="mb-2 font-semibold text-foreground">{tool.title}</h3>
      <p className="flex-1 text-sm leading-relaxed text-muted-foreground">{tool.desc}</p>
      <span className="mt-4 flex items-center gap-1 text-xs font-medium text-primary transition-all group-hover:gap-2">
        Open <ArrowRight className="h-3 w-3" />
      </span>
    </Link>
  );
}

export default function Dashboard() {
  return (
    <div className="mx-auto max-w-6xl space-y-8 p-6 lg:p-10">
      <motion.section
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className="rounded-lg border border-border bg-card/80 p-6 lg:p-8"
      >
        <div className="grid gap-6 lg:grid-cols-[1.3fr_0.7fr] lg:items-center">
          <div>
            <div className="mb-4 inline-flex items-center gap-2 rounded-md border border-primary/20 bg-primary/10 px-3 py-1 text-xs font-semibold uppercase tracking-widest text-primary">
              <Shield className="h-3.5 w-3.5" />
              Secure Nginx Student Lab
            </div>
            <h1 className="mb-4 text-3xl font-bold tracking-tight text-foreground lg:text-5xl">
              Test, fix, and prove Nginx security controls.
            </h1>
            <p className="max-w-2xl text-base leading-relaxed text-muted-foreground">
              NginxGuard compares a weak Nginx baseline against a hardened profile, with live scans,
              readable logs, editable config, and presentation-ready evidence.
            </p>
          </div>
          <div className="rounded-lg border border-border bg-background/60 p-4">
            <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              Required run order
            </p>
            <div className="space-y-2">
              {["npm install", "npm run lab", "npm run scanner-api", "npm run dev:local"].map((cmd) => (
                <code key={cmd} className="block rounded-md border border-border bg-card px-3 py-2 text-xs text-foreground">
                  {cmd}
                </code>
              ))}
            </div>
          </div>
        </div>
      </motion.section>

      <section className="grid gap-4 md:grid-cols-3">
        {primaryActions.map((action, index) => (
          <ActionCard key={action.title} action={action} index={index} />
        ))}
      </section>

      <section className="rounded-lg border border-border bg-card/70 p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-foreground">Presentation Flow</h2>
            <p className="text-sm text-muted-foreground">Use this order when demonstrating the project to students.</p>
          </div>
          <Link to="/vuln-lab" className="text-sm font-medium text-primary hover:text-primary/80">
            Open full lab guide
          </Link>
        </div>
        <div className="grid gap-3 md:grid-cols-4">
          {workflow.map((step) => (
            <div key={step.title} className="rounded-lg border border-border bg-background/50 p-4">
              <step.icon className="mb-3 h-5 w-5 text-primary" />
              <h3 className="mb-2 font-semibold text-foreground">{step.title}</h3>
              <p className="text-sm leading-relaxed text-muted-foreground">{step.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section>
        <div className="mb-4">
          <h2 className="text-xl font-bold text-foreground">Lab Operations</h2>
          <p className="text-sm text-muted-foreground">Pages used while the Docker lab is running.</p>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {labTools.map((tool) => (
            <ToolCard key={tool.title} tool={tool} />
          ))}
        </div>
      </section>

      <section>
        <div className="mb-4">
          <h2 className="text-xl font-bold text-foreground">Build & Learn</h2>
          <p className="text-sm text-muted-foreground">Reference and config tools for the hardened Nginx implementation.</p>
        </div>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
          {buildTools.map((tool) => (
            <ToolCard key={tool.title} tool={tool} />
          ))}
        </div>
      </section>

      <section className="rounded-lg border border-border bg-card/70 p-6">
        <h2 className="mb-4 text-xl font-bold text-foreground">Structure Cleanup</h2>
        <div className="grid gap-3 md:grid-cols-2">
          {checklist.map((item) => (
            <div key={item} className="flex items-start gap-3 rounded-lg border border-border bg-background/50 p-3">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <span className="text-sm text-foreground/80">{item}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

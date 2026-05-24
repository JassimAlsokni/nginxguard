import { motion } from "framer-motion";
import { CheckCircle2, XCircle, AlertTriangle, ChevronDown, ChevronUp, Copy, Check } from "lucide-react";
import { useState } from "react";

const severityBadge = {
  critical: "bg-red-500/10 text-red-400 border-red-500/20",
  high: "bg-orange-500/10 text-orange-400 border-orange-500/20",
  medium: "bg-yellow-500/10 text-yellow-400 border-yellow-500/20",
  low: "bg-blue-500/10 text-blue-400 border-blue-500/20",
};

export default function HeaderResult({ header, result, index }) {
  const [expanded, setExpanded] = useState(false);
  const [copied, setCopied] = useState(false);

  const StatusIcon = result.pass && !result.partial ? CheckCircle2 : result.pass && result.partial ? AlertTriangle : XCircle;
  const statusColor = result.pass && !result.partial ? "text-green-400" : result.pass && result.partial ? "text-yellow-400" : "text-red-400";
  const statusBg = result.pass && !result.partial ? "border-green-500/20" : result.pass && result.partial ? "border-yellow-500/20" : "border-red-500/20";

  const copyConfig = () => {
    navigator.clipboard.writeText(header.nginx);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.05 }}
      className={`bg-card/60 border ${statusBg} rounded-xl overflow-hidden`}
    >
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-between p-4 text-left hover:bg-secondary/30 transition-colors"
      >
        <div className="flex items-center gap-3 min-w-0">
          <StatusIcon className={`w-5 h-5 flex-shrink-0 ${statusColor}`} />
          <div className="min-w-0">
            <p className="font-semibold text-sm text-foreground">{header.name}</p>
            <p className="text-xs text-muted-foreground truncate">{result.detail}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0 ml-3">
          <span className={`text-[10px] px-2 py-0.5 rounded-full border font-medium uppercase ${severityBadge[header.severity]}`}>
            {header.severity}
          </span>
          {expanded ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
        </div>
      </button>

      {expanded && (
        <motion.div
          initial={{ height: 0 }}
          animate={{ height: "auto" }}
          className="border-t border-border"
        >
          <div className="p-4 space-y-3">
            <p className="text-sm text-muted-foreground">{header.description}</p>

            <div>
              <p className="text-xs font-semibold text-primary mb-1">Recommendation</p>
              <p className="text-sm text-foreground/80">{header.recommendation}</p>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <p className="text-xs font-semibold text-primary">Nginx Configuration</p>
                <button onClick={copyConfig} className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1 transition-colors">
                  {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  {copied ? "Copied" : "Copy"}
                </button>
              </div>
              <pre className="bg-background/80 border border-border rounded-lg p-3 text-xs font-mono text-foreground overflow-x-auto">
                {header.nginx}
              </pre>
            </div>
          </div>
        </motion.div>
      )}
    </motion.div>
  );
}
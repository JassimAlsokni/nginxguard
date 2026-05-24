import { motion } from "framer-motion";
import { getGrade } from "@/lib/securityChecks";

export default function ScoreCard({ score, url }) {
  const { grade, color } = getGrade(score);

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="bg-card/80 backdrop-blur-sm border border-border rounded-2xl p-8 text-center"
    >
      <p className="text-xs text-muted-foreground font-mono uppercase tracking-widest mb-1">Security Score</p>
      <p className="text-sm text-muted-foreground font-mono mb-6 truncate max-w-xs mx-auto">{url}</p>

      <div className="relative w-40 h-40 mx-auto mb-6">
        <svg className="w-full h-full -rotate-90" viewBox="0 0 120 120">
          <circle cx="60" cy="60" r="52" fill="none" stroke="hsl(var(--border))" strokeWidth="8" />
          <motion.circle
            cx="60" cy="60" r="52" fill="none"
            stroke="hsl(var(--primary))"
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={`${2 * Math.PI * 52}`}
            initial={{ strokeDashoffset: 2 * Math.PI * 52 }}
            animate={{ strokeDashoffset: 2 * Math.PI * 52 * (1 - score / 100) }}
            transition={{ duration: 1.5, ease: "easeOut" }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <motion.span
            className={`text-5xl font-bold ${color}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.5 }}
          >
            {grade}
          </motion.span>
          <span className="text-sm text-muted-foreground">{score}/100</span>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-4 text-center">
        <div className="p-3 rounded-lg bg-secondary/50">
          <p className="text-lg font-bold text-green-400">{score >= 70 ? "Good" : score >= 40 ? "Fair" : "Poor"}</p>
          <p className="text-[10px] text-muted-foreground uppercase">Overall</p>
        </div>
        <div className="p-3 rounded-lg bg-secondary/50">
          <p className="text-lg font-bold text-accent">TLS</p>
          <p className="text-[10px] text-muted-foreground uppercase">Protocol</p>
        </div>
        <div className="p-3 rounded-lg bg-secondary/50">
          <p className="text-lg font-bold text-foreground">Nginx</p>
          <p className="text-[10px] text-muted-foreground uppercase">Server</p>
        </div>
      </div>
    </motion.div>
  );
}
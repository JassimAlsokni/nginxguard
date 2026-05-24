import { useState } from "react";
import { motion } from "framer-motion";
import { Lock, Copy, Check, Shield } from "lucide-react";

const CIPHER_DB = [
  // TLS 1.3
  { name: "TLS_AES_256_GCM_SHA384",           tls: "1.3", kex: "ECDHE", auth: "RSA/ECDSA", enc: "AES-256-GCM", mac: "SHA-384", grade: "A", pfs: true,  desc: "Best — TLS 1.3 AEAD, 256-bit AES" },
  { name: "TLS_CHACHA20_POLY1305_SHA256",      tls: "1.3", kex: "ECDHE", auth: "RSA/ECDSA", enc: "ChaCha20-Poly1305", mac: "SHA-256", grade: "A", pfs: true,  desc: "Excellent — fast on mobile, no AES hardware" },
  { name: "TLS_AES_128_GCM_SHA256",            tls: "1.3", kex: "ECDHE", auth: "RSA/ECDSA", enc: "AES-128-GCM", mac: "SHA-256", grade: "A", pfs: true,  desc: "Good — TLS 1.3, slightly shorter key" },
  // TLS 1.2 strong
  { name: "ECDHE-RSA-AES256-GCM-SHA384",      tls: "1.2", kex: "ECDHE", auth: "RSA",       enc: "AES-256-GCM", mac: "SHA-384", grade: "A", pfs: true,  desc: "Strong TLS 1.2 — PFS via ECDHE" },
  { name: "ECDHE-ECDSA-AES256-GCM-SHA384",    tls: "1.2", kex: "ECDHE", auth: "ECDSA",     enc: "AES-256-GCM", mac: "SHA-384", grade: "A", pfs: true,  desc: "Strong TLS 1.2 — ECDSA cert required" },
  { name: "ECDHE-RSA-AES128-GCM-SHA256",      tls: "1.2", kex: "ECDHE", auth: "RSA",       enc: "AES-128-GCM", mac: "SHA-256", grade: "A", pfs: true,  desc: "Good TLS 1.2 — common & compatible" },
  { name: "ECDHE-RSA-CHACHA20-POLY1305",      tls: "1.2", kex: "ECDHE", auth: "RSA",       enc: "ChaCha20-Poly1305", mac: "SHA-256", grade: "A", pfs: true,  desc: "Good TLS 1.2 — excellent for mobile" },
  { name: "DHE-RSA-AES256-GCM-SHA384",        tls: "1.2", kex: "DHE",   auth: "RSA",       enc: "AES-256-GCM", mac: "SHA-384", grade: "B", pfs: true,  desc: "Acceptable — DHE PFS but slower than ECDHE" },
  // TLS 1.2 weak
  { name: "ECDHE-RSA-AES256-SHA384",          tls: "1.2", kex: "ECDHE", auth: "RSA",       enc: "AES-256-CBC", mac: "SHA-384", grade: "B", pfs: true,  desc: "Weak — CBC mode is vulnerable to BEAST/Lucky13" },
  { name: "ECDHE-RSA-AES128-SHA256",          tls: "1.2", kex: "ECDHE", auth: "RSA",       enc: "AES-128-CBC", mac: "SHA-256", grade: "B", pfs: true,  desc: "Weak — CBC mode issues" },
  { name: "AES256-GCM-SHA384",                tls: "1.2", kex: "RSA",   auth: "RSA",       enc: "AES-256-GCM", mac: "SHA-384", grade: "C", pfs: false, desc: "No PFS — static RSA key exchange, avoid" },
  { name: "AES128-SHA",                        tls: "1.2", kex: "RSA",   auth: "RSA",       enc: "AES-128-CBC", mac: "SHA-1",   grade: "F", pfs: false, desc: "Insecure — SHA-1 MAC and no PFS" },
  // Broken
  { name: "RC4-SHA",                           tls: "1.0", kex: "RSA",   auth: "RSA",       enc: "RC4",        mac: "SHA-1",   grade: "F", pfs: false, desc: "Critically broken — RC4 is completely broken" },
  { name: "DES-CBC3-SHA",                      tls: "1.0", kex: "RSA",   auth: "RSA",       enc: "3DES",       mac: "SHA-1",   grade: "F", pfs: false, desc: "Broken — SWEET32 attack, 64-bit block cipher" },
  { name: "EXP-RC4-MD5",                       tls: "1.0", kex: "RSA",   auth: "RSA",       enc: "RC4-40",     mac: "MD5",     grade: "F", pfs: false, desc: "Export-grade — 40-bit encryption, trivially broken" },
  { name: "NULL-MD5",                          tls: "1.0", kex: "RSA",   auth: "RSA",       enc: "None",       mac: "MD5",     grade: "F", pfs: false, desc: "No encryption at all — completely insecure" },
];

const GRADE_STYLE = {
  A: { bg: "bg-primary/10 border-primary/20", text: "text-primary", badge: "bg-primary/15 text-primary border border-primary/20" },
  B: { bg: "bg-yellow-500/10 border-yellow-500/20", text: "text-yellow-400", badge: "bg-yellow-500/15 text-yellow-400 border border-yellow-500/20" },
  C: { bg: "bg-orange-500/10 border-orange-500/20", text: "text-orange-400", badge: "bg-orange-500/15 text-orange-400 border border-orange-500/20" },
  F: { bg: "bg-red-500/10 border-red-500/20", text: "text-red-400", badge: "bg-red-500/15 text-red-400 border border-red-500/20" },
};

const TLS_VERSION_STYLE = {
  "1.3": "bg-primary/10 text-primary border-primary/20",
  "1.2": "bg-blue-500/10 text-blue-400 border-blue-500/20",
  "1.1": "bg-orange-500/10 text-orange-400 border-orange-500/20",
  "1.0": "bg-red-500/10 text-red-400 border-red-500/20",
};

const PRESETS = [
  {
    label: "TLS 1.3 Only (Best)",
    config: `ssl_protocols TLSv1.3;\nssl_ciphers TLS_AES_256_GCM_SHA384:TLS_CHACHA20_POLY1305_SHA256:TLS_AES_128_GCM_SHA256;\nssl_prefer_server_ciphers off;`,
    ciphers: ["TLS_AES_256_GCM_SHA384", "TLS_CHACHA20_POLY1305_SHA256", "TLS_AES_128_GCM_SHA256"],
  },
  {
    label: "TLS 1.2 + 1.3 (Compatible)",
    config: `ssl_protocols TLSv1.2 TLSv1.3;\nssl_ciphers ECDHE-ECDSA-AES128-GCM-SHA256:ECDHE-RSA-AES128-GCM-SHA256:ECDHE-ECDSA-AES256-GCM-SHA384:ECDHE-RSA-AES256-GCM-SHA384:ECDHE-ECDSA-CHACHA20-POLY1305:ECDHE-RSA-CHACHA20-POLY1305;\nssl_prefer_server_ciphers off;`,
    ciphers: ["ECDHE-RSA-AES256-GCM-SHA384", "ECDHE-RSA-AES128-GCM-SHA256", "ECDHE-RSA-CHACHA20-POLY1305"],
  },
  {
    label: "Legacy / Broken (Bad)",
    config: `ssl_protocols TLSv1 TLSv1.1 TLSv1.2;\nssl_ciphers RC4-SHA:DES-CBC3-SHA:AES128-SHA:NULL-MD5;\nssl_prefer_server_ciphers on;`,
    ciphers: ["RC4-SHA", "DES-CBC3-SHA", "AES128-SHA", "NULL-MD5"],
  },
];

function CopyBtn({ text }) {
  const [c, setC] = useState(false);
  return (
    <button onClick={() => { navigator.clipboard.writeText(text); setC(true); setTimeout(() => setC(false), 2000); }}
      className="text-[10px] text-muted-foreground hover:text-foreground flex items-center gap-1">
      {c ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
      {c ? "Copied" : "Copy"}
    </button>
  );
}

export default function CipherTester() {
  const [selected, setSelected] = useState(null);
  const [filter, setFilter] = useState("all");

  const loadPreset = (preset) => setSelected(preset);

  const visibleCiphers = selected
    ? CIPHER_DB.filter(c => selected.ciphers.includes(c.name))
    : filter === "all" ? CIPHER_DB : CIPHER_DB.filter(c => {
        if (filter === "good") return c.grade === "A";
        if (filter === "bad") return c.grade === "F";
        if (filter === "pfs") return c.pfs;
        return true;
      });

  const overallGrade = selected
    ? (visibleCiphers.every(c => c.grade === "A") ? "A"
      : visibleCiphers.some(c => c.grade === "F") ? "F"
      : "B")
    : null;

  return (
    <div className="p-6 lg:p-10 max-w-5xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center">
          <Lock className="w-5 h-5 text-purple-400" />
        </div>
        <div>
          <h1 className="text-3xl font-bold text-foreground">SSL/TLS Cipher Tester</h1>
          <p className="text-muted-foreground">Analyze cipher suites — see what's secure, broken, and why</p>
        </div>
      </div>

      {/* Presets */}
      <div className="space-y-3">
        <h2 className="font-semibold text-foreground text-sm">Load a Preset Config</h2>
        <div className="grid md:grid-cols-3 gap-3">
          {PRESETS.map((p, i) => (
            <button
              key={p.label}
              onClick={() => loadPreset(p)}
              className={`text-left p-4 rounded-xl border transition-all ${
                selected?.label === p.label
                  ? i === 2 ? "bg-red-500/15 border-red-500/30" : "bg-primary/15 border-primary/30"
                  : "bg-card/60 border-border hover:bg-secondary/40"
              }`}
            >
              <p className={`font-semibold text-sm mb-1 ${i === 2 ? "text-red-400" : i === 0 ? "text-primary" : "text-foreground"}`}>{p.label}</p>
              <p className="text-[10px] text-muted-foreground">{p.ciphers.length} cipher{p.ciphers.length > 1 ? "s" : ""}</p>
            </button>
          ))}
        </div>

        {selected && (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
            className="bg-secondary/30 rounded-xl border border-border overflow-hidden">
            <div className="flex items-center justify-between px-4 py-2 border-b border-border bg-secondary/40">
              <span className="text-xs font-mono text-muted-foreground">nginx.conf — SSL block</span>
              <CopyBtn text={selected.config} />
            </div>
            <pre className="px-4 py-3 text-xs font-mono text-foreground/80 overflow-x-auto">{selected.config}</pre>
          </motion.div>
        )}
      </div>

      {/* Filter tabs + grade */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {[
            { key: "all", label: "All Ciphers" },
            { key: "good", label: "✅ Grade A" },
            { key: "bad",  label: "❌ Grade F" },
            { key: "pfs",  label: "🔑 PFS only" },
          ].map(f => (
            <button
              key={f.key}
              onClick={() => { setSelected(null); setFilter(f.key); }}
              className={`text-xs px-3 py-1.5 rounded-lg border transition-all ${
                !selected && filter === f.key
                  ? "bg-primary/15 text-primary border-primary/30"
                  : "bg-secondary/40 text-muted-foreground border-border hover:text-foreground"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
        {overallGrade && (
          <div className={`px-4 py-2 rounded-xl border font-bold text-lg ${GRADE_STYLE[overallGrade].badge}`}>
            Config Grade: {overallGrade}
            {overallGrade === "F" && " ⚠"}
          </div>
        )}
      </div>

      {/* Cipher table */}
      <div className="space-y-2">
        {visibleCiphers.map((cipher, i) => (
          <motion.div
            key={cipher.name}
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: i * 0.03 }}
            className={`border rounded-xl p-4 ${GRADE_STYLE[cipher.grade].bg}`}
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <code className={`text-sm font-mono font-bold ${GRADE_STYLE[cipher.grade].text}`}>{cipher.name}</code>
                  <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${GRADE_STYLE[cipher.grade].badge}`}>
                    {cipher.grade}
                  </span>
                  <span className={`text-[10px] px-2 py-0.5 rounded-full border font-medium ${TLS_VERSION_STYLE[cipher.tls]}`}>
                    TLS {cipher.tls}
                  </span>
                  {cipher.pfs && (
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20 font-medium">
                      PFS ✓
                    </span>
                  )}
                </div>
                <p className="text-xs text-foreground/60">{cipher.desc}</p>
              </div>
              <div className="flex flex-wrap gap-2 text-[10px] text-muted-foreground">
                <span className="bg-secondary/50 rounded px-2 py-1 font-mono">KEX: {cipher.kex}</span>
                <span className="bg-secondary/50 rounded px-2 py-1 font-mono">Auth: {cipher.auth}</span>
                <span className="bg-secondary/50 rounded px-2 py-1 font-mono">Enc: {cipher.enc}</span>
                <span className="bg-secondary/50 rounded px-2 py-1 font-mono">MAC: {cipher.mac}</span>
              </div>
            </div>
          </motion.div>
        ))}
        {visibleCiphers.length === 0 && (
          <div className="text-center py-10 text-muted-foreground text-sm">No ciphers found for this filter</div>
        )}
      </div>

      {/* Quick reference */}
      <div className="bg-card/80 border border-border rounded-2xl p-5 space-y-3">
        <h2 className="font-bold text-foreground flex items-center gap-2 text-sm">
          <Shield className="w-4 h-4 text-primary" /> Quick Reference
        </h2>
        <div className="grid md:grid-cols-2 gap-3 text-xs">
          {[
            { icon: "✅", text: "AEAD ciphers (GCM, ChaCha20) — no separate MAC, authenticated encryption" },
            { icon: "✅", text: "ECDHE / DHE key exchange — Perfect Forward Secrecy (PFS)" },
            { icon: "✅", text: "TLS 1.3 ciphers — mandatory AEAD, no negotiation overhead" },
            { icon: "❌", text: "CBC mode — vulnerable to BEAST, Lucky13, POODLE attacks" },
            { icon: "❌", text: "RC4 — completely broken, do not use under any circumstance" },
            { icon: "❌", text: "3DES / DES — SWEET32 birthday attack with 64-bit block ciphers" },
            { icon: "❌", text: "Static RSA key exchange — no PFS, one breach decrypts all traffic" },
            { icon: "❌", text: "NULL / Export ciphers — educational only, no real encryption" },
          ].map((item, i) => (
            <div key={i} className="flex gap-2 p-2 bg-secondary/20 rounded-lg">
              <span>{item.icon}</span>
              <span className="text-foreground/70">{item.text}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
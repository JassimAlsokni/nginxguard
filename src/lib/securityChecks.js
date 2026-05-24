export const SECURITY_HEADERS = [
  {
    name: "Strict-Transport-Security",
    key: "strict-transport-security",
    description: "HSTS tells browsers to only use HTTPS, preventing protocol downgrade attacks and cookie hijacking.",
    nginx: 'add_header Strict-Transport-Security "max-age=63072000; includeSubDomains; preload" always;',
    severity: "critical",
    recommendation: "Set max-age to at least 31536000 (1 year). Include includeSubDomains and preload for full coverage.",
    check: (value) => {
      if (!value) return { pass: false, detail: "Header missing" };
      const maxAge = value.match(/max-age=(\d+)/);
      if (!maxAge) return { pass: false, detail: "No max-age directive found" };
      const age = parseInt(maxAge[1]);
      if (age < 31536000) return { pass: false, detail: `max-age=${age} is too low (minimum: 31536000)` };
      const hasSub = value.includes("includeSubDomains");
      const hasPreload = value.includes("preload");
      if (!hasSub || !hasPreload) return { pass: true, detail: `max-age OK. Missing: ${!hasSub ? 'includeSubDomains ' : ''}${!hasPreload ? 'preload' : ''}`.trim(), partial: true };
      return { pass: true, detail: "Fully configured with includeSubDomains and preload" };
    }
  },
  {
    name: "Content-Security-Policy",
    key: "content-security-policy",
    description: "CSP prevents XSS attacks by specifying which content sources are allowed to load.",
    nginx: "add_header Content-Security-Policy \"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self';\" always;",
    severity: "critical",
    recommendation: "Define a strict CSP. Start with default-src 'self' and add specific sources as needed. Avoid 'unsafe-inline' and 'unsafe-eval' for scripts.",
    check: (value) => {
      if (!value) return { pass: false, detail: "Header missing — site is vulnerable to XSS" };
      const hasDefault = value.includes("default-src");
      const hasUnsafe = value.includes("unsafe-inline") && value.includes("script-src") && value.match(/script-src[^;]*unsafe-inline/);
      const hasEval = value.includes("unsafe-eval");
      if (hasUnsafe || hasEval) return { pass: true, detail: "CSP present but uses unsafe directives", partial: true };
      if (!hasDefault) return { pass: true, detail: "CSP present but missing default-src fallback", partial: true };
      return { pass: true, detail: "Strong Content-Security-Policy configured" };
    }
  },
  {
    name: "X-Frame-Options",
    key: "x-frame-options",
    description: "Prevents clickjacking attacks by controlling whether the page can be embedded in iframes.",
    nginx: 'add_header X-Frame-Options "SAMEORIGIN" always;',
    severity: "high",
    recommendation: "Set to DENY or SAMEORIGIN. DENY is more restrictive and prevents all framing.",
    check: (value) => {
      if (!value) return { pass: false, detail: "Header missing — vulnerable to clickjacking" };
      const upper = value.toUpperCase();
      if (upper === "DENY" || upper === "SAMEORIGIN") return { pass: true, detail: `Set to ${upper}` };
      return { pass: false, detail: `Invalid value: ${value}` };
    }
  },
  {
    name: "X-Content-Type-Options",
    key: "x-content-type-options",
    description: "Prevents MIME-type sniffing which can lead to security vulnerabilities.",
    nginx: 'add_header X-Content-Type-Options "nosniff" always;',
    severity: "high",
    recommendation: "Always set to 'nosniff' to prevent browsers from MIME-sniffing.",
    check: (value) => {
      if (!value) return { pass: false, detail: "Header missing" };
      if (value.toLowerCase() === "nosniff") return { pass: true, detail: "Correctly set to nosniff" };
      return { pass: false, detail: `Unexpected value: ${value}` };
    }
  },
  {
    name: "Referrer-Policy",
    key: "referrer-policy",
    description: "Controls how much referrer information is included with requests.",
    nginx: 'add_header Referrer-Policy "strict-origin-when-cross-origin" always;',
    severity: "medium",
    recommendation: "Use 'strict-origin-when-cross-origin' or 'no-referrer' for best privacy.",
    check: (value) => {
      if (!value) return { pass: false, detail: "Header missing" };
      const good = ["no-referrer", "strict-origin", "strict-origin-when-cross-origin", "same-origin"];
      if (good.includes(value.toLowerCase())) return { pass: true, detail: `Set to ${value}` };
      return { pass: true, detail: `Set to ${value} — consider stricter policy`, partial: true };
    }
  },
  {
    name: "Permissions-Policy",
    key: "permissions-policy",
    description: "Controls which browser features and APIs can be used (replaces Feature-Policy).",
    nginx: 'add_header Permissions-Policy "geolocation=(), microphone=(), camera=()" always;',
    severity: "medium",
    recommendation: "Disable unnecessary browser features like geolocation, camera, and microphone.",
    check: (value) => {
      if (!value) return { pass: false, detail: "Header missing" };
      return { pass: true, detail: "Permissions-Policy is configured" };
    }
  },
  {
    name: "X-XSS-Protection",
    key: "x-xss-protection",
    description: "Legacy XSS filter. Modern browsers rely on CSP, but it still provides a safety net.",
    nginx: 'add_header X-XSS-Protection "0" always;',
    severity: "low",
    recommendation: "Set to '0' and rely on a strong Content-Security-Policy. The old browser XSS filter can create security edge cases.",
    check: (value) => {
      if (!value) return { pass: false, detail: "Header missing" };
      if (value === "0" || value === "1; mode=block") return { pass: true, detail: `Set to ${value}` };
      return { pass: true, detail: `Set to ${value}`, partial: true };
    }
  },
  {
    name: "Cross-Origin-Opener-Policy",
    key: "cross-origin-opener-policy",
    description: "Isolates the browsing context from cross-origin windows, reducing cross-window data leaks and improving process isolation.",
    nginx: 'add_header Cross-Origin-Opener-Policy "same-origin" always;',
    severity: "low",
    recommendation: "Use same-origin for apps that do not need cross-origin window opener access.",
    check: (value) => {
      if (!value) return { pass: false, detail: "Header missing" };
      if (value.toLowerCase() === "same-origin") return { pass: true, detail: "Correctly set to same-origin" };
      return { pass: true, detail: `Set to ${value}`, partial: true };
    }
  },
  {
    name: "Server",
    key: "server",
    description: "Exposing server version information helps attackers identify known vulnerabilities.",
    nginx: "server_tokens off;",
    severity: "medium",
    recommendation: "Hide server version by setting 'server_tokens off;' in your nginx.conf.",
    check: (value) => {
      if (!value) return { pass: true, detail: "Server header not exposed" };
      if (value.toLowerCase().includes("nginx") && value.match(/[\d.]+/)) {
        return { pass: false, detail: `Version exposed: ${value} — disable with server_tokens off` };
      }
      if (value.toLowerCase().includes("nginx")) return { pass: true, detail: "Server identified as Nginx but version hidden", partial: true };
      return { pass: true, detail: `Server: ${value}` };
    }
  }
];

export function calculateScore(results) {
  const weights = { critical: 25, high: 15, medium: 10, low: 5 };
  let totalWeight = 0;
  let earnedWeight = 0;

  results.forEach((r) => {
    const w = weights[r.severity] || 10;
    totalWeight += w;
    if (r.result.pass && !r.result.partial) earnedWeight += w;
    else if (r.result.pass && r.result.partial) earnedWeight += w * 0.6;
  });

  return totalWeight > 0 ? Math.round((earnedWeight / totalWeight) * 100) : 0;
}

export function getGrade(score) {
  if (score >= 90) return { grade: "A+", color: "text-green-400" };
  if (score >= 80) return { grade: "A", color: "text-green-400" };
  if (score >= 70) return { grade: "B", color: "text-yellow-400" };
  if (score >= 60) return { grade: "C", color: "text-orange-400" };
  if (score >= 40) return { grade: "D", color: "text-red-400" };
  return { grade: "F", color: "text-red-500" };
}

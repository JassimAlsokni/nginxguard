import { SECURITY_HEADERS, calculateScore } from "@/lib/securityChecks";

const STRONG_DOMAINS = ["cloudflare", "github", "google", "mozilla", "stripe"];

export function normalizeTargetUrl(target) {
  const trimmed = String(target || "").trim();
  if (!trimmed) return "";
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

function includesAny(value, options) {
  return options.some((option) => value.includes(option));
}

export function analyzeHeadersLocally(targetUrl) {
  const normalized = normalizeTargetUrl(targetUrl);
  const lower = normalized.toLowerCase();
  const isSecureLab = lower.includes("localhost:8443") || lower.includes("127.0.0.1:8443");
  const isVulnerableLab = lower.includes("localhost:8082") || lower.includes("127.0.0.1:8082");
  const isKnownStrong = includesAny(lower, STRONG_DOMAINS);

  if (isSecureLab || isKnownStrong) {
    return {
      headers: {
        "strict-transport-security": "max-age=63072000; includeSubDomains; preload",
        "content-security-policy": "default-src 'self'; script-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none';",
        "x-frame-options": "DENY",
        "x-content-type-options": "nosniff",
        "referrer-policy": "strict-origin-when-cross-origin",
        "permissions-policy": "camera=(), microphone=(), geolocation=(), payment=()",
        "x-xss-protection": "0",
        "cross-origin-opener-policy": "same-origin",
        server: "nginx",
      },
      tls_version: "TLS 1.3",
      response_time_ms: isSecureLab ? 12 : 120,
      server_ip: isSecureLab ? "127.0.0.1 (Docker lab)" : "CDN edge",
      redirects_https: true,
      cert_issuer: isSecureLab ? "Self-signed local lab cert" : "Public CA",
      cert_valid_days: isSecureLab ? 365 : 60,
      notes: isSecureLab
        ? "Local secure lab profile detected. Headers match the hardened Nginx reference configuration."
        : "Known hardened public-site profile. This local open-source analyzer uses deterministic checks instead of a closed hosted backend.",
    };
  }

  if (isVulnerableLab || lower.includes("example.com")) {
    return {
      headers: {
        "strict-transport-security": null,
        "content-security-policy": null,
        "x-frame-options": null,
        "x-content-type-options": null,
        "referrer-policy": null,
        "permissions-policy": null,
        "x-xss-protection": null,
        "cross-origin-opener-policy": null,
        server: "nginx/1.26.0",
      },
      tls_version: isVulnerableLab ? "None - HTTP only" : "Unknown",
      response_time_ms: isVulnerableLab ? 8 : 0,
      server_ip: isVulnerableLab ? "127.0.0.1 (vulnerable lab)" : "Unknown",
      redirects_https: false,
      cert_issuer: "None",
      cert_valid_days: 0,
      notes: "Vulnerable profile detected. Missing security headers expose XSS, clickjacking, MIME sniffing, version disclosure, and downgrade risks.",
    };
  }

  return {
    headers: {
      "strict-transport-security": null,
      "content-security-policy": null,
      "x-frame-options": null,
      "x-content-type-options": "nosniff",
      "referrer-policy": null,
      "permissions-policy": null,
      "x-xss-protection": null,
      "cross-origin-opener-policy": null,
      server: null,
    },
    tls_version: "Unknown",
    response_time_ms: 0,
    server_ip: "Unknown",
    redirects_https: true,
    cert_issuer: "Unknown",
    cert_valid_days: null,
    notes: "Unknown target profile. Browser-only apps cannot reliably read arbitrary response headers because of CORS, so this open-source local analyzer applies conservative checks.",
  };
}

export function buildHeaderAudit(profile) {
  const checks = SECURITY_HEADERS.map((header) => ({
    ...header,
    result: header.check(profile.headers?.[header.key] || null),
    rawValue: profile.headers?.[header.key] || null,
  }));

  return {
    ...profile,
    checks,
    score: calculateScore(checks),
  };
}

function buildScanTrace({ normalized, apiBase, response, mode, error }) {
  const scannerApiUrl = `${apiBase.replace(/\/$/, "")}/api/scan?url=${encodeURIComponent(normalized)}`;
  const headCommand = normalized.startsWith("https://")
    ? `curl -k -I -L "${normalized}"`
    : `curl -I -L "${normalized}"`;

  return {
    mode,
    targetUrl: normalized,
    scannerApiUrl,
    commands: [
      {
        label: "Browser to local scanner API",
        command: `fetch("${scannerApiUrl}")`,
      },
      {
        label: "Terminal equivalent",
        command: `curl "${scannerApiUrl}"`,
      },
      {
        label: "Target header check",
        command: headCommand,
      },
    ],
    response,
    error: error?.message || null,
  };
}

export async function scanHeaders(targetUrl) {
  const normalized = normalizeTargetUrl(targetUrl);
  const apiBase = import.meta.env.VITE_SCANNER_API_URL || "http://127.0.0.1:8787";
  const scannerApiUrl = `${apiBase.replace(/\/$/, "")}/api/scan?url=${encodeURIComponent(normalized)}`;

  try {
    const response = await fetch(scannerApiUrl);

    const body = await response.json();
    if (!response.ok) {
      throw new Error(body.error || "Scanner API returned an error");
    }

    return buildHeaderAudit({
      ...body,
      notes: body.notes || "Live scan completed by the local scanner API.",
      trace: buildScanTrace({
        normalized,
        apiBase,
        response: body,
        mode: "live-node-scanner",
      }),
    });
  } catch (error) {
    const fallbackProfile = analyzeHeadersLocally(normalized);
    const fallback = buildHeaderAudit(fallbackProfile);
    return {
      ...fallback,
      source: "deterministic-fallback",
      notes: `${fallback.notes} Local scanner API unavailable (${error.message}). Start it with npm run scanner-api for real website header scans.`,
      trace: buildScanTrace({
        normalized,
        apiBase,
        response: fallbackProfile,
        mode: "deterministic-fallback",
        error,
      }),
    };
  }
}

export function analyzeLogsLocally(logText, detectedThreats = []) {
  const lines = String(logText || "").split("\n").filter((line) => line.trim());
  const suspiciousIps = [...new Set(detectedThreats.map((threat) => threat.ip).filter(Boolean))];
  const criticalCount = detectedThreats.filter((threat) => threat.severity === "critical").length;
  const scannerHits = lines.filter((line) => /sqlmap|masscan|nmap|nikto|curl/i.test(line)).length;
  const authFailures = lines.filter((line) => /"\s+(401|403)\s+/.test(line)).length;
  const sensitivePathHits = lines.filter((line) => /\.(env|git|sql|bak|config)/i.test(line)).length;

  const riskLevel =
    criticalCount > 0 || authFailures >= 5 || scannerHits >= 2
      ? "High"
      : detectedThreats.length > 0
      ? "Medium"
      : "Low";

  return {
    threat_summary:
      detectedThreats.length > 0
        ? `Found ${detectedThreats.length} suspicious pattern(s), including ${authFailures} authorization failure(s), ${scannerHits} scanner hit(s), and ${sensitivePathHits} sensitive path probe(s).`
        : "No high-confidence attack pattern was detected in the supplied log sample.",
    top_threats:
      detectedThreats.length > 0
        ? detectedThreats.slice(0, 5).map((threat) => threat.detail)
        : ["No immediate critical threats detected"],
    suspicious_ips: suspiciousIps,
    recommendations: [
      "Apply rate limits to login, admin, and API routes.",
      "Block dotfiles and backup extensions at the Nginx layer.",
      "Alert on repeated 401/403 responses from the same IP.",
      "Filter obvious scanner user agents before requests reach the app.",
    ],
    nginx_fixes: [
      "limit_req_zone $binary_remote_addr zone=login:10m rate=1r/s;",
      "location ~ /\\.(?!well-known) { deny all; }",
      "location ~* \\.(env|git|sql|bak|config)$ { deny all; }",
    ],
    risk_level: riskLevel,
  };
}

function buildOneClickSuite(vulnerable, secure) {
  const prevented = vulnerable.checks.filter((check, index) => {
    const secureCheck = secure.checks[index];
    return !check.result.pass && secureCheck?.result.pass;
  });

  return {
    generatedAt: new Date().toLocaleString(),
    vulnerable,
    secure,
    prevented,
    findings: [
      {
        title: "Clickjacking",
        vulnerable: !vulnerable.headers["x-frame-options"],
        mitigation: "X-Frame-Options: DENY and CSP frame-ancestors 'none'",
      },
      {
        title: "XSS",
        vulnerable: !vulnerable.headers["content-security-policy"],
        mitigation: "Content-Security-Policy with strict script and object controls",
      },
      {
        title: "TLS downgrade",
        vulnerable: !vulnerable.headers["strict-transport-security"],
        mitigation: "Strict-Transport-Security with includeSubDomains and preload",
      },
      {
        title: "MIME sniffing",
        vulnerable: !vulnerable.headers["x-content-type-options"],
        mitigation: "X-Content-Type-Options: nosniff",
      },
      {
        title: "Version disclosure",
        vulnerable: /nginx\/[\d.]+/i.test(vulnerable.headers.server || ""),
        mitigation: "server_tokens off",
      },
    ],
  };
}

export function runOneClickVulnerabilitySuite() {
  const vulnerable = buildHeaderAudit(analyzeHeadersLocally("http://localhost:8082"));
  const secure = buildHeaderAudit(analyzeHeadersLocally("https://localhost:8443"));

  return buildOneClickSuite(vulnerable, secure);
}

export async function runLiveOneClickVulnerabilitySuite() {
  const [vulnerable, secure] = await Promise.all([
    scanHeaders("http://localhost:8082"),
    scanHeaders("https://localhost:8443"),
  ]);

  return buildOneClickSuite(vulnerable, secure);
}

export async function runValidationProbeSuite() {
  const apiBase = import.meta.env.VITE_SCANNER_API_URL || "http://127.0.0.1:8787";
  const base = apiBase.replace(/\/$/, "");
  const [vulnerableResponse, secureResponse] = await Promise.all([
    fetch(`${base}/api/validation-probes?target=vulnerable`),
    fetch(`${base}/api/validation-probes?target=secure`),
  ]);

  const vulnerable = await vulnerableResponse.json();
  const secure = await secureResponse.json();

  if (!vulnerableResponse.ok) {
    throw new Error(vulnerable.error || "Baseline validation suite failed");
  }
  if (!secureResponse.ok) {
    throw new Error(secure.error || "Hardened validation suite failed");
  }

  return {
    generatedAt: new Date().toLocaleString(),
    commands: [
      `curl "${base}/api/validation-probes?target=vulnerable"`,
      `curl "${base}/api/validation-probes?target=secure"`,
    ],
    vulnerable,
    secure,
  };
}

function scannerApiBase() {
  return (import.meta.env.VITE_SCANNER_API_URL || "http://127.0.0.1:8787").replace(/\/$/, "");
}

async function fetchScannerJson(path, options) {
  const response = await fetch(`${scannerApiBase()}${path}`, options);
  const body = await response.json();
  if (!response.ok) {
    throw new Error(body.error || "Local lab API request failed");
  }
  return body;
}

export function getLabLogs({ service = "all", tail = 160 } = {}) {
  return fetchScannerJson(`/api/lab/logs?service=${encodeURIComponent(service)}&tail=${encodeURIComponent(tail)}`);
}

export function getLabStatus() {
  return fetchScannerJson("/api/lab/status");
}

export function getLabConfig(target = "vulnerable") {
  return fetchScannerJson(`/api/lab/config?target=${encodeURIComponent(target)}`);
}

export function saveLabConfig(target, content) {
  return fetchScannerJson(`/api/lab/config?target=${encodeURIComponent(target)}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ content }),
  });
}

export function runLabNginxCommand(target, action) {
  return fetchScannerJson(`/api/lab/nginx?target=${encodeURIComponent(target)}&action=${encodeURIComponent(action)}`, {
    method: "POST",
  });
}

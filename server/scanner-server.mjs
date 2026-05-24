import http from "node:http";
import https from "node:https";
import { execFile } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import { URL } from "node:url";

const PORT = Number(process.env.SCANNER_PORT || 8787);
const MAX_REDIRECTS = 5;
const TIMEOUT_MS = 12000;
const LAB_COMPOSE_FILE = path.resolve("nginx-lab/docker-compose.yml");
const LAB_CONFIG_TARGETS = {
  vulnerable: {
    service: "vulnerable",
    file: path.resolve("nginx-lab/vulnerable/conf.d/default.conf"),
  },
  secure: {
    service: "nginx",
    file: path.resolve("nginx-lab/nginx/conf.d/default.conf"),
  },
};
const LAB_TARGETS = {
  vulnerable: "http://localhost:8082",
  secure: "https://localhost:8443",
};

function json(res, status, body) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
      "content-type": "application/json; charset=utf-8",
      "content-length": Buffer.byteLength(payload),
      "access-control-allow-origin": "*",
      "access-control-allow-methods": "GET, POST, OPTIONS",
      "access-control-allow-headers": "content-type",
    });
  res.end(payload);
}

function runCommand(command, args, timeout = 15000) {
  return new Promise((resolve) => {
    execFile(command, args, { timeout, windowsHide: true }, (error, stdout, stderr) => {
      resolve({
        ok: !error,
        command: [command, ...args].join(" "),
        stdout: stdout || "",
        stderr: stderr || "",
        exitCode: typeof error?.code === "number" ? error.code : error ? 1 : 0,
        error: error?.message || null,
      });
    });
  });
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > 200_000) {
        req.destroy(new Error("Request body too large"));
      }
    });
    req.on("end", () => resolve(body));
    req.on("error", reject);
  });
}

function parseLogLine(line) {
  const match = line.match(/^([^|]+)\s+\|\s+(.+)$/);
  const service = match ? match[1].trim() : "unknown";
  const message = match ? match[2] : line;
  const status = message.match(/"\s(\d{3})\s/)?.[1] || null;
  const method = message.match(/"([A-Z]+)\s/)?.[1] || null;
  const pathMatch = message.match(/"[A-Z]+\s([^"\s]+)\sHTTP\//);

  return {
    source: "docker",
    service,
    message,
    status: status ? Number(status) : null,
    method,
    path: pathMatch?.[1] || null,
    raw: line,
  };
}

function parseNginxAccessLine(line, service) {
  const match = line.match(/^(\S+)\s+\S+\s+\S+\s+\[([^\]]+)\]\s+"([A-Z]+)\s+([^"\s]+)\s+HTTP\/[^"]+"\s+(\d{3})\s+(\d+|-)\s+"([^"]*)"\s+"([^"]*)"/);
  return {
    source: "file",
    service,
    message: line,
    ip: match?.[1] || null,
    time: match?.[2] || null,
    method: match?.[3] || null,
    path: match?.[4] || null,
    status: match?.[5] ? Number(match[5]) : null,
    bytes: match?.[6] || null,
    referrer: match?.[7] || null,
    user_agent: match?.[8] || null,
    raw: line,
  };
}

async function readTailLines(file, tail) {
  try {
    const content = await fs.readFile(file, "utf8");
    return content.split(/\r?\n/).filter(Boolean).slice(-tail);
  } catch {
    return [];
  }
}

function getConfigTarget(name) {
  const target = LAB_CONFIG_TARGETS[name || "vulnerable"];
  if (!target) {
    throw new Error("Config target must be 'vulnerable' or 'secure'");
  }
  return target;
}

function normalizeTarget(raw) {
  const value = String(raw || "").trim();
  if (!value) {
    throw new Error("Missing url parameter");
  }

  const withProtocol = /^https?:\/\//i.test(value) ? value : `https://${value}`;
  const parsed = new URL(withProtocol);

  if (!["http:", "https:"].includes(parsed.protocol)) {
    throw new Error("Only http and https URLs are supported");
  }

  return parsed;
}

function issuerName(cert) {
  if (!cert || typeof cert !== "object") return "Unknown";
  return cert.issuer?.O || cert.issuer?.CN || cert.issuerCertificate?.issuer?.O || "Unknown";
}

function certDaysRemaining(cert) {
  if (!cert?.valid_to) return null;
  const end = new Date(cert.valid_to).getTime();
  if (!Number.isFinite(end)) return null;
  return Math.max(0, Math.round((end - Date.now()) / 86400000));
}

function requestHeaders(target, method = "HEAD") {
  const isHttps = target.protocol === "https:";
  const client = isHttps ? https : http;
  const started = Date.now();

  return new Promise((resolve, reject) => {
    const req = client.request(
      {
        protocol: target.protocol,
        hostname: target.hostname,
        port: target.port || (isHttps ? 443 : 80),
        path: `${target.pathname}${target.search}`,
        method,
        rejectUnauthorized: false,
        timeout: TIMEOUT_MS,
        headers: {
          "user-agent": "NginxGuard-OpenSource-Scanner/1.0",
          accept: "*/*",
        },
      },
      (response) => {
        const socket = response.socket;
        const peerCert = isHttps && socket?.getPeerCertificate
          ? socket.getPeerCertificate()
          : null;

        response.resume();
        response.on("end", () => {
          resolve({
            statusCode: response.statusCode,
            headers: response.headers,
            location: response.headers.location,
            elapsedMs: Date.now() - started,
            remoteAddress: socket?.remoteAddress || "Unknown",
            tlsProtocol: isHttps && socket?.getProtocol ? socket.getProtocol() : null,
            certIssuer: issuerName(peerCert),
            certDays: certDaysRemaining(peerCert),
          });
        });
      },
    );

    req.on("timeout", () => {
      req.destroy(new Error(`Timed out after ${TIMEOUT_MS}ms`));
    });
    req.on("error", reject);
    req.end();
  });
}

function requestProbe(target, probe) {
  const isHttps = target.protocol === "https:";
  const client = isHttps ? https : http;
  const started = Date.now();
  const method = probe.method || "GET";
  const body = probe.body || "";

  return new Promise((resolve) => {
    const req = client.request(
      {
        protocol: target.protocol,
        hostname: target.hostname,
        port: target.port || (isHttps ? 443 : 80),
        path: probe.path,
        method,
        rejectUnauthorized: false,
        timeout: Math.min(TIMEOUT_MS, 5000),
        headers: {
          "user-agent": probe.userAgent || "NginxGuard-Validation-Probe/1.0",
          accept: "*/*",
          "x-lab-probe-id": probe.id,
          ...(body ? {
            "content-type": "application/x-www-form-urlencoded",
            "content-length": Buffer.byteLength(body),
          } : {}),
          ...(probe.headers || {}),
        },
      },
      (response) => {
        response.resume();
        response.on("end", () => {
          resolve({
            id: probe.id,
            name: probe.name,
            category: probe.category,
            method,
            path: probe.path,
            command: buildProbeCommand(target, probe),
            status_code: response.statusCode,
            elapsed_ms: Date.now() - started,
            signal: probe.signal,
            expected_vulnerable: probe.expectedVulnerable,
            expected_secure: probe.expectedSecure,
            blocked: [400, 403, 404, 405, 429, 503].includes(response.statusCode),
          });
        });
      },
    );

    req.on("timeout", () => {
      req.destroy(new Error("Timed out"));
    });
    req.on("error", (error) => {
      resolve({
        id: probe.id,
        name: probe.name,
        category: probe.category,
        method,
        path: probe.path,
        command: buildProbeCommand(target, probe),
        status_code: 0,
        elapsed_ms: Date.now() - started,
        signal: probe.signal,
        error: error.message,
        blocked: true,
      });
    });

    if (body) req.write(body);
    req.end();
  });
}

function buildProbeCommand(target, probe) {
  const base = `${target.protocol}//${target.host}${probe.path}`;
  const insecure = target.protocol === "https:" ? "-k " : "";
  if (probe.method === "HEAD") {
    return `curl ${insecure}-I "${base}"`.trim();
  }
  const method = probe.method && probe.method !== "GET" ? `-X ${probe.method} ` : "";
  const data = probe.body ? ` --data "${probe.body}"` : "";
  const ua = probe.userAgent ? ` -A "${probe.userAgent}"` : "";
  return `curl ${insecure}${method}"${base}"${ua}${data}`.trim();
}

const VALIDATION_PROBES = [
  {
    id: "recon-root",
    name: "Header fingerprinting",
    category: "Recon",
    method: "HEAD",
    path: "/",
    signal: "Looks for server banner, TLS posture, missing hardening headers.",
    expectedVulnerable: "Server version and missing headers are visible.",
    expectedSecure: "Version is hidden and hardening headers are present.",
  },
  {
    id: "secret-env",
    name: "Exposed environment file probe",
    category: "Sensitive file discovery",
    path: "/.env",
    userAgent: "NginxGuard-Lab-Recon/1.0",
    signal: "Common bot probe for leaked environment variables.",
    expectedVulnerable: "Request reaches the site instead of being blocked early.",
    expectedSecure: "Nginx denies dotfile paths.",
  },
  {
    id: "git-config",
    name: "Exposed Git metadata probe",
    category: "Sensitive file discovery",
    path: "/.git/config",
    userAgent: "NginxGuard-Lab-Recon/1.0",
    signal: "Common source-code disclosure probe.",
    expectedVulnerable: "Request reaches the site instead of being blocked early.",
    expectedSecure: "Nginx denies dotfile paths.",
  },
  {
    id: "xss-reflected",
    name: "Reflected XSS marker",
    category: "Injection",
    path: "/?comment=%3Cimg%20src%3Dx%20onerror%3D%22document.body.dataset.marker%3D'inline-handler-ran'%22%3E",
    userAgent: "Mozilla/5.0 NginxGuard-XSS-Audit",
    signal: "Tests whether injected HTML/JS can reach browser rendering.",
    expectedVulnerable: "Missing CSP allows inline event handlers in the weak baseline UI.",
    expectedSecure: "CSP blocks inline script/event handler execution.",
  },
  {
    id: "sqli-marker",
    name: "SQL injection reconnaissance marker",
    category: "Injection",
    path: "/login?user=admin%27%20OR%20%271%27%3D%271&password=test",
    userAgent: "sqlmap/1.8 NginxGuard-safe-lab",
    signal: "Safe SQLi-shaped request for log and detector training.",
    expectedVulnerable: "Request is accepted by the edge without special handling.",
    expectedSecure: "Headers and rate limits reduce exploitability, app still must validate input.",
  },
  {
    id: "ssrf-metadata-marker",
    name: "SSRF cloud metadata marker",
    category: "SSRF",
    path: "/fetch?url=http%3A%2F%2F169.254.169.254%2Flatest%2Fmeta-data%2F",
    userAgent: "NginxGuard-SSRF-Audit/1.0",
    signal: "Safe marker for cloud metadata SSRF attempts. The simulator does not call metadata services.",
    expectedVulnerable: "Request reaches app path and appears in logs.",
    expectedSecure: "Edge hardening helps visibility; app must deny metadata destinations.",
  },
  {
    id: "traversal-marker",
    name: "Path traversal marker",
    category: "Access control",
    path: "/assets/%2e%2e/%2e%2e/%2e%2e/etc/passwd",
    userAgent: "NginxGuard-PathTraversal-Audit/1.0",
    signal: "Checks for path normalization and sensitive-file handling.",
    expectedVulnerable: "Request reaches app/static layer.",
    expectedSecure: "Request is blocked or normalized before sensitive access.",
  },
  {
    id: "auth-spray",
    name: "Low-volume credential spray",
    category: "Rate limit",
    method: "POST",
    path: "/login",
    body: "username=admin&password=Spring2026!",
    userAgent: "NginxGuard-Login-Burst-Validation/1.0",
    signal: "Capped local-only login burst to prove rate-limit behavior.",
    expectedVulnerable: "Unlimited attempts reach the site.",
    expectedSecure: "Burst may trigger 429 once rate limit is exceeded.",
  },
];

async function runValidationSuite(targetName) {
  if (!["vulnerable", "secure"].includes(targetName)) {
    throw new Error("Validation suite target must be 'vulnerable' or 'secure'");
  }

  const target = new URL(LAB_TARGETS[targetName]);
  const started = Date.now();
  const results = [];

  for (const probe of VALIDATION_PROBES) {
    if (probe.id === "auth-spray") {
      const burst = await Promise.all(
        Array.from({ length: 24 }, (_, index) => requestProbe(target, {
          ...probe,
          id: `${probe.id}-${index + 1}`,
          name: `${probe.name} #${index + 1}`,
        })),
      );
      results.push(...burst);
    } else {
      results.push(await requestProbe(target, probe));
    }
  }

  const statusCounts = results.reduce((acc, item) => {
    const key = String(item.status_code);
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});
  const blockedCount = results.filter((item) => item.blocked).length;

  return {
    target: targetName,
    target_url: LAB_TARGETS[targetName],
    generated_at: new Date().toISOString(),
    elapsed_ms: Date.now() - started,
    safety_scope: "Local lab only. Targets are hardcoded to localhost ports 8082 and 8443.",
    sources: [
      "OWASP Top 10 2025 categories",
      "OWASP Juice Shop style local training application",
      "OWASP Core Rule Set style detection categories",
    ],
    summary: {
      total_requests: results.length,
      blocked_or_rejected: blockedCount,
      status_counts: statusCounts,
      categories: [...new Set(results.map((item) => item.category))],
    },
    results,
  };
}

async function labLogs(url) {
  const service = url.searchParams.get("service") || "all";
  const tail = Math.min(Number(url.searchParams.get("tail") || 160), 600);
  const services = service === "all" ? [] : [service];
  const allowed = new Set(["nginx", "vulnerable", "app", "certgen", "all"]);

  if (!allowed.has(service)) {
    throw new Error("Service must be nginx, vulnerable, app, certgen, or all");
  }

  const args = ["compose", "-f", LAB_COMPOSE_FILE, "logs", "--no-color", "--tail", String(tail), ...services];
  const result = await runCommand("docker", args, 20000);
  const lines = result.stdout.split(/\r?\n/).filter(Boolean);
  const fileEntries = [];

  const fileServices = service === "all"
    ? [
      ["secure-file", path.resolve("nginx-lab/logs/secure/access.log")],
      ["secure-file-error", path.resolve("nginx-lab/logs/secure/error.log")],
      ["vulnerable-file", path.resolve("nginx-lab/logs/vulnerable/access.log")],
      ["vulnerable-file-error", path.resolve("nginx-lab/logs/vulnerable/error.log")],
    ]
    : service === "nginx"
      ? [
        ["secure-file", path.resolve("nginx-lab/logs/secure/access.log")],
        ["secure-file-error", path.resolve("nginx-lab/logs/secure/error.log")],
      ]
      : service === "vulnerable"
        ? [
          ["vulnerable-file", path.resolve("nginx-lab/logs/vulnerable/access.log")],
          ["vulnerable-file-error", path.resolve("nginx-lab/logs/vulnerable/error.log")],
        ]
        : [];

  for (const [fileService, file] of fileServices) {
    const fileLines = await readTailLines(file, tail);
    for (const line of fileLines) {
      fileEntries.push(
        fileService.endsWith("-error")
          ? {
            source: "file",
            service: fileService,
            message: line,
            status: null,
            method: null,
            path: null,
            raw: line,
          }
          : parseNginxAccessLine(line, fileService),
      );
    }
  }

  return {
    generated_at: new Date().toISOString(),
    service,
    command: result.command,
    ok: result.ok,
    raw: [result.stdout, ...fileEntries.map((entry) => entry.raw)].filter(Boolean).join("\n"),
    stderr: result.stderr,
    entries: [...lines.map(parseLogLine), ...fileEntries],
  };
}

async function labStatus() {
  const result = await runCommand("docker", ["compose", "-f", LAB_COMPOSE_FILE, "ps"], 15000);
  return {
    generated_at: new Date().toISOString(),
    command: result.command,
    ok: result.ok,
    raw: result.stdout,
    stderr: result.stderr,
  };
}

async function labConfig(url) {
  const targetName = url.searchParams.get("target") || "vulnerable";
  const target = getConfigTarget(targetName);
  const content = await fs.readFile(target.file, "utf8");

  return {
    generated_at: new Date().toISOString(),
    target: targetName,
    service: target.service,
    path: target.file,
    content,
    commands: {
      test: `docker compose -f nginx-lab/docker-compose.yml exec -T ${target.service} nginx -t`,
      reload: `docker compose -f nginx-lab/docker-compose.yml restart ${target.service}`,
      logs: `docker compose -f nginx-lab/docker-compose.yml logs -f ${target.service}`,
    },
  };
}

async function saveLabConfig(req, url) {
  const targetName = url.searchParams.get("target") || "vulnerable";
  const target = getConfigTarget(targetName);
  const body = JSON.parse(await readBody(req) || "{}");
  const content = String(body.content || "");

  if (!content.trim()) {
    throw new Error("Config content is empty");
  }
  if (!content.includes("server")) {
    throw new Error("Config must contain at least one server block");
  }

  const backupPath = `${target.file}.${Date.now()}.bak`;
  const previous = await fs.readFile(target.file, "utf8");
  await fs.writeFile(backupPath, previous, "utf8");
  await fs.writeFile(target.file, content, "utf8");

  return {
    ok: true,
    generated_at: new Date().toISOString(),
    target: targetName,
    service: target.service,
    path: target.file,
    backup_path: backupPath,
    next_commands: [
      `docker compose -f nginx-lab/docker-compose.yml exec -T ${target.service} nginx -t`,
      `docker compose -f nginx-lab/docker-compose.yml restart ${target.service}`,
    ],
  };
}

async function labNginxCommand(req, url) {
  const targetName = url.searchParams.get("target") || "vulnerable";
  const action = url.searchParams.get("action") || "test";
  const target = getConfigTarget(targetName);

  if (action === "test") {
    return runCommand("docker", ["compose", "-f", LAB_COMPOSE_FILE, "exec", "-T", target.service, "nginx", "-t"], 20000);
  }
  if (action === "reload") {
    return runCommand("docker", ["compose", "-f", LAB_COMPOSE_FILE, "restart", target.service], 30000);
  }
  if (action === "dump") {
    return runCommand("docker", ["compose", "-f", LAB_COMPOSE_FILE, "exec", "-T", target.service, "nginx", "-T"], 20000);
  }

  throw new Error("Action must be test, reload, or dump");
}

async function fetchWithRedirects(initialUrl) {
  let current = initialUrl;
  let redirectedToHttps = false;
  const redirects = [];

  for (let depth = 0; depth <= MAX_REDIRECTS; depth += 1) {
    let result;
    try {
      result = await requestHeaders(current, "HEAD");
    } catch (error) {
      if (String(error.message || "").includes("Parse Error")) throw error;
      result = await requestHeaders(current, "GET");
    }

    const isRedirect = [301, 302, 303, 307, 308].includes(result.statusCode);
    if (!isRedirect || !result.location || depth === MAX_REDIRECTS) {
      return {
        finalUrl: current,
        result,
        redirects,
        redirectedToHttps,
      };
    }

    const next = new URL(result.location, current);
    if (current.protocol === "http:" && next.protocol === "https:") {
      redirectedToHttps = true;
    }

    redirects.push({
      statusCode: result.statusCode,
      from: current.toString(),
      to: next.toString(),
    });
    current = next;
  }

  throw new Error("Too many redirects");
}

async function scan(rawUrl) {
  const initialUrl = normalizeTarget(rawUrl);
  const { finalUrl, result, redirects, redirectedToHttps } = await fetchWithRedirects(initialUrl);
  const headers = Object.fromEntries(
    Object.entries(result.headers || {}).map(([key, value]) => [
      key.toLowerCase(),
      Array.isArray(value) ? value.join(", ") : value,
    ]),
  );

  return {
    scanned_url: initialUrl.toString(),
    final_url: finalUrl.toString(),
    status_code: result.statusCode,
    headers,
    tls_version: result.tlsProtocol || (finalUrl.protocol === "http:" ? "None - HTTP" : "Unknown"),
    response_time_ms: result.elapsedMs,
    server_ip: result.remoteAddress,
    redirects_https: finalUrl.protocol === "https:" || redirectedToHttps,
    cert_issuer: result.certIssuer,
    cert_valid_days: result.certDays,
    redirects,
    source: "live-node-scanner",
    notes: `Live scan completed locally. Final URL: ${finalUrl.toString()}`,
  };
}

const server = http.createServer(async (req, res) => {
  if (req.method === "OPTIONS") {
    res.writeHead(204, {
      "access-control-allow-origin": "*",
      "access-control-allow-methods": "GET, POST, OPTIONS",
      "access-control-allow-headers": "content-type",
    });
    res.end();
    return;
  }

  const url = new URL(req.url, `http://${req.headers.host}`);

  if (url.pathname === "/health") {
    json(res, 200, { ok: true });
    return;
  }

  if (url.pathname === "/api/lab/logs") {
    try {
      json(res, 200, await labLogs(url));
    } catch (error) {
      json(res, 400, { error: error.message || "Failed to read lab logs" });
    }
    return;
  }

  if (url.pathname === "/api/lab/status") {
    try {
      json(res, 200, await labStatus());
    } catch (error) {
      json(res, 400, { error: error.message || "Failed to read lab status" });
    }
    return;
  }

  if (url.pathname === "/api/lab/config" && req.method === "GET") {
    try {
      json(res, 200, await labConfig(url));
    } catch (error) {
      json(res, 400, { error: error.message || "Failed to read config" });
    }
    return;
  }

  if (url.pathname === "/api/lab/config" && req.method === "POST") {
    try {
      json(res, 200, await saveLabConfig(req, url));
    } catch (error) {
      json(res, 400, { error: error.message || "Failed to save config" });
    }
    return;
  }

  if (url.pathname === "/api/lab/nginx" && req.method === "POST") {
    try {
      json(res, 200, await labNginxCommand(req, url));
    } catch (error) {
      json(res, 400, { error: error.message || "Failed to run Nginx command" });
    }
    return;
  }

  if (url.pathname === "/api/validation-probes") {
    try {
      const target = url.searchParams.get("target") || "vulnerable";
      const result = await runValidationSuite(target);
      json(res, 200, result);
    } catch (error) {
      json(res, 400, {
        error: error.message || "Validation suite failed",
      });
    }
    return;
  }

  if (url.pathname !== "/api/scan") {
    json(res, 404, { error: "Not found" });
    return;
  }

  try {
    const result = await scan(url.searchParams.get("url"));
    json(res, 200, result);
  } catch (error) {
    json(res, 400, {
      error: error.message || "Scan failed",
    });
  }
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`NginxGuard scanner API listening on http://127.0.0.1:${PORT}`);
});

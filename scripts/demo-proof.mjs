import { spawn } from "node:child_process";

const curl = process.platform === "win32" ? "curl.exe" : "curl";
const compose = ["compose", "-f", "nginx-lab/docker-compose.yml"];

function run(command, args, { allowFail = false } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd: process.cwd(),
      shell: false,
      windowsHide: true,
    });

    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => {
      stdout += chunk.toString();
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
    });
    child.on("error", reject);
    child.on("close", (code) => {
      if (code !== 0 && !allowFail) {
        reject(new Error(`${command} ${args.join(" ")} failed\n${stderr || stdout}`));
        return;
      }
      resolve({ code, stdout, stderr });
    });
  });
}

function title(text) {
  console.log(`\n=== ${text} ===`);
}

function printImportantHeaders(raw) {
  const keep = [
    /^HTTP\//i,
    /^Server:/i,
    /^Strict-Transport-Security:/i,
    /^Content-Security-Policy:/i,
    /^X-Frame-Options:/i,
    /^X-Content-Type-Options:/i,
    /^Referrer-Policy:/i,
    /^Permissions-Policy:/i,
    /^Access-Control-Allow-Origin:/i,
    /^Cross-Origin-Opener-Policy:/i,
  ];
  raw
    .split(/\r?\n/)
    .filter((line) => keep.some((pattern) => pattern.test(line)))
    .forEach((line) => console.log(line));
}

async function before() {
  title("BEFORE: Weak baseline Nginx target");
  console.log("Command: curl -I http://localhost:8082");
  const result = await run(curl, ["-sS", "-I", "http://localhost:8082"]);
  printImportantHeaders(result.stdout);
  console.log("\nWhat to say: version is exposed, CORS is wildcard, and required security headers are missing.");
}

async function after() {
  title("AFTER: Hardened Nginx reverse proxy");
  console.log("Command: curl -k -I https://localhost:8443");
  const result = await run(curl, ["-sS", "-k", "-I", "https://localhost:8443"]);
  printImportantHeaders(result.stdout);
  console.log("\nWhat to say: version is hidden and the required headers are present.");
}

async function tls() {
  title("TLS 1.3 proof");
  console.log("Command: curl -k -I --tlsv1.3 --tls-max 1.3 https://localhost:8443");
  const tls13 = await run(curl, ["-sS", "-k", "-I", "--tlsv1.3", "--tls-max", "1.3", "https://localhost:8443"]);
  printImportantHeaders(tls13.stdout);

  console.log("\nCommand: curl -k -I --tlsv1.2 --tls-max 1.2 https://localhost:8443");
  const tls12 = await run(curl, ["-sS", "-k", "-I", "--tlsv1.2", "--tls-max", "1.2", "https://localhost:8443"], { allowFail: true });
  if (tls12.code === 0) {
    console.log("FAIL: TLS 1.2 connected. Check ssl_protocols.");
  } else {
    const message = (tls12.stderr || tls12.stdout).split(/\r?\n/).find((line) => line.includes("curl:")) || "TLS 1.2 connection failed";
    console.log(`PASS: TLS 1.2 was rejected (${message})`);
  }
}

async function config() {
  title("Active Nginx config proof");
  console.log("Command: docker compose ... exec -T nginx nginx -T");
  const result = await run("docker", [...compose, "exec", "-T", "nginx", "nginx", "-T"], { allowFail: true });
  const text = `${result.stdout}\n${result.stderr}`;
  const patterns = [
    "server_tokens off;",
    "ssl_protocols TLSv1.3;",
    "add_header Strict-Transport-Security",
    "add_header Content-Security-Policy",
    "add_header X-Frame-Options",
    "proxy_pass http://app:3000;",
  ];
  patterns.forEach((pattern) => {
    const line = text.split(/\r?\n/).find((entry) => entry.includes(pattern));
    console.log(line ? line.trim() : `MISSING: ${pattern}`);
  });
}

async function logs() {
  title("Docker log proof");
  await run(curl, ["-sS", "-k", "-I", "https://localhost:8443"]);
  await run(curl, ["-sS", "-I", "http://localhost:8082"]);

  console.log("\nSecure target:");
  const secure = await run("docker", [...compose, "logs", "--tail=6", "nginx"]);
  console.log(secure.stdout.trim() || "No secure logs found.");

  console.log("\nWeak baseline target:");
  const vulnerable = await run("docker", [...compose, "logs", "--tail=6", "vulnerable"]);
  console.log(vulnerable.stdout.trim() || "No weak baseline logs found.");
}

async function status() {
  title("Docker containers");
  const result = await run("docker", [...compose, "ps"]);
  console.log(result.stdout.trim());
}

const actions = { before, after, tls, config, logs, status };
const action = process.argv[2] || "all";

try {
  if (action === "all") {
    await status();
    await before();
    await after();
    await tls();
    await config();
    await logs();
  } else if (actions[action]) {
    await actions[action]();
  } else {
    console.error(`Unknown demo action: ${action}`);
    console.error(`Use one of: all, ${Object.keys(actions).join(", ")}`);
    process.exit(1);
  }
} catch (error) {
  console.error(error.message);
  process.exit(1);
}

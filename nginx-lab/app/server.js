const http = require("http");

const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>NginxGuard Hardened Target</title>
    <style>
      :root {
        color-scheme: dark;
        --bg: #07111f;
        --panel: #0c1728;
        --panel-2: #101f35;
        --line: #26364d;
        --text: #e7eef8;
        --muted: #9fb0c7;
        --good: #4ade80;
        --warn: #fbbf24;
        --info: #38bdf8;
      }
      * { box-sizing: border-box; }
      body {
        margin: 0;
        min-height: 100vh;
        font-family: Inter, Arial, sans-serif;
        background: var(--bg);
        color: var(--text);
      }
      main {
        width: min(1120px, calc(100% - 32px));
        margin: 0 auto;
        padding: 40px 0;
      }
      header {
        display: grid;
        gap: 20px;
        grid-template-columns: 1.4fr 0.6fr;
        align-items: stretch;
        margin-bottom: 20px;
      }
      section, .hero, .status {
        border: 1px solid var(--line);
        border-radius: 10px;
        background: var(--panel);
      }
      .hero, .status, section { padding: 24px; }
      .eyebrow {
        display: inline-flex;
        margin-bottom: 12px;
        border: 1px solid rgba(74, 222, 128, 0.3);
        border-radius: 6px;
        padding: 6px 10px;
        color: var(--good);
        background: rgba(74, 222, 128, 0.08);
        font-size: 12px;
        font-weight: 700;
        letter-spacing: 0.08em;
        text-transform: uppercase;
      }
      h1, h2, h3, p { margin-top: 0; }
      h1 { margin-bottom: 12px; font-size: clamp(30px, 5vw, 52px); line-height: 1; }
      h2 { margin-bottom: 14px; font-size: 22px; }
      h3 { margin-bottom: 8px; font-size: 15px; }
      p { color: var(--muted); line-height: 1.6; }
      code {
        display: block;
        overflow-x: auto;
        border: 1px solid var(--line);
        border-radius: 7px;
        padding: 10px 12px;
        background: #050b14;
        color: var(--good);
        font-family: Consolas, Monaco, monospace;
        font-size: 13px;
        white-space: nowrap;
      }
      .grid {
        display: grid;
        gap: 16px;
        grid-template-columns: repeat(3, minmax(0, 1fr));
      }
      .two {
        display: grid;
        gap: 16px;
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
      .card {
        border: 1px solid var(--line);
        border-radius: 8px;
        padding: 16px;
        background: var(--panel-2);
      }
      .badge {
        display: inline-flex;
        border: 1px solid rgba(56, 189, 248, 0.3);
        border-radius: 999px;
        padding: 4px 8px;
        color: var(--info);
        background: rgba(56, 189, 248, 0.08);
        font-size: 12px;
        font-weight: 700;
      }
      .status {
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        gap: 18px;
      }
      .score {
        color: var(--good);
        font-size: 44px;
        font-weight: 800;
      }
      .stack { display: grid; gap: 16px; }
      a { color: var(--info); }
      @media (max-width: 860px) {
        header, .grid, .two { grid-template-columns: 1fr; }
        main { padding: 24px 0; }
      }
    </style>
  </head>
  <body>
    <main>
      <header>
        <div class="hero">
          <span class="eyebrow">Hardened HTTPS target</span>
          <h1>NginxGuard secure lab target</h1>
          <p>
            This page is intentionally simple, but it is the page your hardened Nginx reverse proxy protects.
            Use it to prove HTTPS redirect, TLS, security headers, sensitive-file blocking, and rate limiting.
          </p>
        </div>
        <div class="status">
          <div>
            <span class="badge">Port 8443</span>
            <p style="margin-top: 12px;">Served by Node behind hardened Nginx.</p>
          </div>
          <div>
            <div class="score">Secure</div>
            <p>Compare against the vulnerable target on port 8082.</p>
          </div>
        </div>
      </header>

      <section class="stack">
        <h2>Useful Lab Links</h2>
        <div class="grid">
          <div class="card">
            <h3>Vulnerable target</h3>
            <p>Weak HTTP site used for before-state testing.</p>
            <code>http://localhost:8082</code>
          </div>
          <div class="card">
            <h3>Secure target</h3>
            <p>This hardened HTTPS target with security headers.</p>
            <code>https://localhost:8443</code>
          </div>
          <div class="card">
            <h3>Scanner UI</h3>
            <p>Open the React app to run visual checks.</p>
            <code>http://localhost:5173/real-test</code>
          </div>
        </div>
      </section>

      <section class="stack" style="margin-top: 16px;">
        <h2>Commands To Show Students</h2>
        <div class="two">
          <div class="card">
            <h3>Show secure headers</h3>
            <code>curl.exe -k -I https://localhost:8443</code>
          </div>
          <div class="card">
            <h3>Compare vulnerable headers</h3>
            <code>curl.exe -I http://localhost:8082</code>
          </div>
          <div class="card">
            <h3>Check config syntax</h3>
            <code>npm run lab:test:secure</code>
          </div>
          <div class="card">
            <h3>Watch live logs</h3>
            <code>http://localhost:5173/live-lab-logs</code>
          </div>
        </div>
      </section>

      <section class="stack" style="margin-top: 16px;">
        <h2>What This Page Proves</h2>
        <div class="grid">
          <div class="card">
            <h3>Headers</h3>
            <p>HSTS, CSP, X-Frame-Options, nosniff, Referrer-Policy, Permissions-Policy, and COOP are added by Nginx.</p>
          </div>
          <div class="card">
            <h3>Proxy</h3>
            <p>The browser reaches Nginx first. Nginx forwards safe traffic to this Node backend.</p>
          </div>
          <div class="card">
            <h3>Blocking</h3>
            <p>Nginx blocks hidden files and sensitive extensions before they reach the app.</p>
          </div>
        </div>
      </section>
    </main>
  </body>
</html>`;

const server = http.createServer((req, res) => {
  res.writeHead(200, {
    "content-type": "text/html; charset=utf-8",
  });
  res.end(html);
});

server.listen(3000, () => {
  console.log("Lab backend listening on http://0.0.0.0:3000");
});

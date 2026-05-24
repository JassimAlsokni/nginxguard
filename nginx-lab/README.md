# NginxGuard Local Lab

This folder contains the Docker lab used by NginxGuard. It is designed for student presentations about secure Nginx implementation.

## Run

```bash
cd nginx-lab
docker compose up --build
```

From the project root you can also run:

```bash
npm run lab
```

Then open:

- HTTPS app: https://localhost:8443
- Weak baseline HTTP app: http://localhost:8082
- Secure redirect endpoint: http://localhost:8080
- Backend directly inside Docker network: `app:3000`

The lab auto-generates a self-signed certificate in `certs/` the first time it starts.

## Why There Are Two Websites

The two targets are intentional:

```text
8082 = weak baseline target
8443 = hardened target
```

The weak baseline target is used to show missing headers, exposed Nginx version, wildcard CORS, and weak edge behavior. The hardened target is used to show the corrected Nginx configuration. This lets students compare before/after behavior with the same tools.

The NginxGuard UI adds:

```text
/validation-probes      visual validation probes
/live-lab-logs          human-readable logs and raw JSON
/lab-config-editor      form-based Nginx config editing
/command-tests          validated command reference
```

## Verify Headers

```bash
curl -k -I https://localhost:8443
```

Expected headers include HSTS, CSP, X-Frame-Options, X-Content-Type-Options, Referrer-Policy, and Permissions-Policy.

Verify the weak baseline target:

```bash
curl -I http://localhost:8082
```

Expected: missing security headers, wildcard CORS, and exposed Nginx version tokens.

## Logs And Nginx Commands

```bash
docker compose logs -f nginx
docker compose logs -f vulnerable
docker compose exec -T nginx nginx -t
docker compose exec -T vulnerable nginx -t
docker compose exec -T nginx nginx -T
docker compose restart nginx vulnerable
```

The project mounts logs into:

```text
nginx-lab/logs/secure
nginx-lab/logs/vulnerable
```

## Stop

```bash
docker compose down
```

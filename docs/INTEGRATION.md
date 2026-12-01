# Careers module integration

## Primary: CloudFront path behavior (same domain)

Serve this Next.js app under the host site’s origin so URLs stay on `https://www.exlathena.com/careers/*`.

1. Deploy the Next app (Node/standalone or container) behind an origin, e.g. `careers-origin.example.com`.
2. In the **existing** CloudFront distribution for `www.exlathena.com`, add path behaviors:
   - `/careers*` → careers origin (Next)
   - `/api/uploads*` , `/api/applications*` , `/api/push*` → careers origin (or a dedicated API origin)
   - Cache policy: respect origin `Cache-Control` for HTML; jobs JSON from the public S3 bucket uses **60s TTL + invalidation on publish**
3. Set environment:
   ```bash
   CHROME_MODE=embedded
   NEXT_PUBLIC_CHROME_MODE=embedded
   NEXT_PUBLIC_SITE_ORIGIN=https://www.exlathena.com
   NEXT_PUBLIC_CAREERS_BASE=/careers
   ```
4. Embedded mode **does not** render header/footer — the host site supplies them. Only the careers main content is returned.

Public jobs JSON can be a separate CF behavior:

- `/jobs/*` or `/careers-data/*` → `exl-careers-public-{env}` via **OAC** (bucket remains private).

## Fallback: reverse-proxy subpath without CF path remap

If CloudFront path behaviors are blocked temporarily, put a reverse proxy (nginx/ALB) on the host edge:

```nginx
location /careers/ {
  proxy_pass https://careers-origin.example.com/careers/;
  proxy_set_header Host $host;
  proxy_set_header X-Forwarded-Proto $scheme;
}
location /api/ {
  # only careers API prefixes — tighten as needed
  proxy_pass https://careers-origin.example.com;
}
```

Keep `CHROME_MODE=embedded` so chrome is not double-rendered.

Do **not** use a cross-origin iframe as the primary integration (cookie, push permission, and a11y issues). Iframe is a last-resort preview only.

## Standalone mode

For local development and visual QA against `design/ref/`:

```bash
CHROME_MODE=standalone
pnpm dev
```

Opens with EXL-faithful header/footer using the official lockup logo and design tokens.

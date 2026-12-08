# Company webhook contract

ExlAthena Careers delivers demo requests and job applications to the company backend using an **outbox** pattern.

## Configuration

| Env | Purpose |
| --- | --- |
| `COMPANY_WEBHOOK_URL` | HTTPS endpoint that accepts `POST` JSON |
| `COMPANY_WEBHOOK_SECRET` | Shared HMAC secret |
| `CRON_SECRET` | Bearer token for `/api/cron/outbox` retries |

## Request

- Method: `POST`
- Content-Type: `application/json`
- Headers:
  - `X-ExlAthena-Signature: sha256=<hex>` — HMAC-SHA256 of the **raw request body** using `COMPANY_WEBHOOK_SECRET`
  - `X-Idempotency-Key: <id>` — stable submission id
  - `X-Timestamp: <ISO-8601>`

### Payload

```json
{
  "type": "demo_request" | "job_application",
  "id": "demo_… or application id",
  "submittedAt": "2026-04-08T12:00:00.000Z",
  "source": "careers-site",
  "data": {}
}
```

**demo_request `data`:** `name`, `email`, `company`, `interest`, `message`

**job_application `data`:** candidate fields, `jobId`, `jobSlug`, `jobTitle`, optional `resumeUrl` (presigned GET, ~7 days), and other non-secret application metadata.

## Expected response

Return **2xx** within ~8s. Any non-2xx or timeout keeps the item in `outbox/pending` for cron retry (exponential backoff). After 8 failures the item moves to `outbox/dead` (manual retry in `/admin`).

Treat deliveries as **idempotent** on `id` / `X-Idempotency-Key`.

## Verify signature (Node)

```js
import { createHmac, timingSafeEqual } from "node:crypto";

export function verify(rawBody, header, secret) {
  const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
  const got = String(header || "").replace(/^sha256=/, "");
  const a = Buffer.from(expected, "hex");
  const b = Buffer.from(got, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}
```

## Verify signature (Python)

```python
import hmac, hashlib

def verify(raw_body: bytes, header: str, secret: str) -> bool:
    expected = hmac.new(secret.encode(), raw_body, hashlib.sha256).hexdigest()
    got = (header or "").removeprefix("sha256=")
    return hmac.compare_digest(expected, got)
```

## Local mock

```bash
node scripts/mock-company-webhook.mjs
# listens on http://127.0.0.1:9090/webhook (matches .env.local)
```

# EXLAthena Careers

Careers module for [ExlAthena](https://www.exlathena.com/) — supply chain & manufacturing decision intelligence. Naukri-style search/apply, **S3 JSON only** (no database), Web Push. Jobs are scoped to ExlAthena roles (MY / IN).

## Phase status

| Phase | Status |
|-------|--------|
| 0 Design extract | Done — `design/` |
| 1 Stack & setup | Done |
| 2 Pages + job search | Done |
| 3 Multi-step apply | Done |
| 4 S3 storage + APIs | Done |
| 5 Web Push | Done |
| 6 Security / privacy / a11y | Done |
| 7 Tests + docs | Done |

## Quick start

```bash
pnpm install
cp .env.example .env.local
pnpm tokens:generate
pnpm dev
```

Open [http://localhost:3000/careers](http://localhost:3000/careers).

### Scripts

| Script | Purpose |
|--------|---------|
| `pnpm dev` / `build` / `start` | Next.js |
| `pnpm lint` / `typecheck` / `test` | Unit gates (Vitest) |
| `pnpm test:e2e` | Playwright (smoke, apply flow, visual) |
| `pnpm tokens:generate` | Rebuild `styles/tokens.css` from `design/design-tokens.json` |
| `pnpm extract:design` | Re-run Playwright design extraction |
| `pnpm job:publish\|close\|list` | Publish jobs JSON to S3/local + rebuild index |
| `pnpm apps:export --job <id> --format csv` | Recruiter CSV + 1h file links |

## Environment variables

See [`.env.example`](.env.example). Key groups:

| Group | Vars |
|-------|------|
| Chrome | `CHROME_MODE` / `NEXT_PUBLIC_CHROME_MODE` = `standalone` \| `embedded` |
| Site | `NEXT_PUBLIC_SITE_ORIGIN`, `NEXT_PUBLIC_CAREERS_BASE` |
| Storage | `CAREERS_STORAGE_MODE=local\|s3`, `CAREERS_PUBLIC_BUCKET`, `CAREERS_PRIVATE_BUCKET`, `CAREERS_CLOUDFRONT_DISTRIBUTION_ID`, `AWS_REGION` |
| Apps | `APPLICATION_TOKEN_HMAC_SECRET`, `APPLICATION_RETENTION_MONTHS`, `CAREERS_FROM_EMAIL`, `NOTIFY_EMAIL`, `RESEND_API_KEY` (candidate thank-you + company “View candidate detail” emails) |
| Push | `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `PUSH_DISPATCH_SECRET`, `STATUS_UPDATE_SECRET` |
| Security | `CSRF_SECRET`, `CSRF_ALLOWED_ORIGINS`, `FORCE_CSRF`, `TURNSTILE_SECRET_KEY`, `NEXT_PUBLIC_TURNSTILE_SITE_KEY` |

Generate VAPID keys: `npx web-push generate-vapid-keys`.

## Publishing a job

Jobs live as JSON under `jobs/` (Git is source of truth).

```bash
# Validate, write public copies, rebuild index, invalidate CDN, notify push topics
pnpm job:publish jobs/senior-data-scientist-new-york.json
pnpm job:list
pnpm job:close senior-data-scientist-new-york
```

In `s3` mode the public bucket ObjectCreated event also triggers the push-sender Lambda.

## CDK deploy

```bash
cd infra
# Requires AWS creds; CloudFront WAF needs us-east-1
pnpm exec cdk synth -c env=dev
pnpm exec cdk deploy ExlCareers-dev -c env=dev

# Optional GuardDuty Malware Protection on uploads/tmp/
pnpm exec cdk deploy ExlCareers-dev -c env=dev -c enableMalwareProtection=true
```

Stack outputs: public/private buckets, CloudFront distribution, VAPID secret ARN, push sender, Web ACL (us-east-1).

After deploy, put real VAPID keys into Secrets Manager (`exl-careers/vapid/{env}`) and set Next env from outputs.

## CloudFront integration

Primary path: host-domain behaviors for `/careers*` + careers `/api/*` → this app; optional `/jobs/*` → public S3 via OAC (60s cache). Details: [`docs/INTEGRATION.md`](docs/INTEGRATION.md).

Use `CHROME_MODE=embedded` on the host domain so Drupal supplies header/footer.

Athena reporting over applications JSON: [`docs/ATHENA.md`](docs/ATHENA.md).

## Rollback

1. **App**: redeploy the previous Next.js artifact / container image; CloudFront path behaviors stay put.
2. **Jobs content**: `git revert` the job JSON commit, then `pnpm job:publish <file>` (or restore prior `jobs/index.json` + invalidate CDN).
3. **Infra**: `cdk deploy` a prior synth, or retain buckets (`RemovalPolicy.RETAIN`) and point the app at previous bucket names / distribution ID from outputs.
4. **Push**: rotate or clear VAPID secret; expired endpoints are cleaned on 404/410.

## Tests

```bash
pnpm test          # Vitest — schemas, storage, push, security, brand tokens
pnpm test:e2e      # Playwright — smoke, apply+dup+push UI, visual vs design/ref
```

Visual regression compares the careers hero to `design/ref/{viewport}__hero.png` at 1440 / 1024 / 768 / 390. Diffs write to `e2e/visual-output/`. Tune threshold with `VISUAL_MAX_DIFF` (default `0.35`). Brand orange `#FB4E0B` and Yantramanav are hard asserts.

## Design fidelity

- Tokens: `design/design-tokens.json` → `styles/tokens.css`
- Notes: `design/DESIGN-NOTES.md`
- Reference screenshots: `design/ref/`
- Cursor rules: `.cursor/rules/exl-careers.mdc`
- Brand orange: `#FB4E0B` · Font: Yantramanav (self-hosted) · Logo: `public/brand/exl-gb-lockup-logo.png`

## Conventions

- TypeScript strict, CSS Modules, **no Tailwind**, classes prefixed `exlc-`
- Shared Zod schemas in `lib/schemas/`
- No database — immutable JSON objects in S3; never read-modify-write shared JSON
- No PII in logs; AI-screening opt-out honored; DOB/gender/religion/photo not collected

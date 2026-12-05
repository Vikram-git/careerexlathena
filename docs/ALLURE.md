# Allure test reports (EXLAthena Careers)

Allure is integrated with the **test runners** for this React/Next app — not into the candidate-facing UI.

## What is set up

| Runner | Package | Output |
|--------|---------|--------|
| Vitest (unit) | `allure-vitest` | `allure-results/` |
| Playwright (e2e) | `allure-playwright` | `allure-results/` |

## Quick start (unit tests)

```bash
# Run Vitest and write Allure raw results
pnpm test

# Build HTML report
pnpm allure:generate

# Open report in the browser
pnpm allure:open
```

One-shot:

```bash
pnpm test:allure && pnpm allure:open
```

Or serve results without a permanent report folder:

```bash
pnpm test
pnpm allure:serve
```

## E2E

```bash
pnpm test:e2e
pnpm allure:generate
pnpm allure:open
```

Vitest and Playwright both write into the same `allure-results/` directory. Run one suite at a time before generating, or clean results between runs if you want a single-suite report:

```bash
rm -rf allure-results
pnpm test
pnpm allure:generate
```

## CI suggestion

1. `pnpm test` (and optionally `pnpm test:e2e`)
2. Upload `allure-results/` as a CI artifact, **or**
3. `pnpm allure:generate` and upload `allure-report/` as a static artifact

Do **not** ship `allure-report` inside the public careers site.

## Show your manager

Open the generated HTML report and share:

- Overview (passed / failed / broken)
- Suites matching `lib/**/*.test.ts` and `e2e/*`
- That reporting is tied to the React app’s **test pipeline**, not product pages

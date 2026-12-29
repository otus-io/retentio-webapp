---
name: ci-workflows
description: CI/CD workflow conventions for GitHub Actions in retentio-webapp. Use when reading or editing .github/workflows files or reasoning about CI checks.
---

# CI/CD Workflow Conventions

## Workflows

| File | Trigger | Purpose |
|------|---------|---------|
| `build-test-deploy-webapp.yml` | Push/PR to `main`, manual dispatch | `pnpm lint:ci`, `pnpm test`, `pnpm build`, Playwright e2e; deploy to Canada and China after CI on push to `main` or manual run (`deploy` input) |
| `pr-review.yml` | PR opened/sync | PR description auto-fill and code review by GPT, or by Claude when GPT does not finish; needs `GPT_API_KEY` and `ANTHROPIC_API_KEY` |

## CI requirements

- Node version from `.nvmrc`; pnpm 9; frozen lockfile
- Must pass lint, unit tests, production build, and e2e (Chromium)
- E2E needs `E2E_USERNAME` / `E2E_PASSWORD` secrets in CI
- Optional `E2E_USERNAME_2` / `E2E_PASSWORD_2` secrets enable the two-user shared-deck e2e tests

## Rules

- Do not skip CI without team agreement
- New features should include unit tests; auth/navigation changes should consider e2e coverage

# Deployment Architecture

## Deployment Strategy

**Frontend Deployment:**
- **Platform:** Chrome Web Store (extension) + GitHub Pages (landing page)
- **Build Command:** `npm run build:extension`
- **Output Directory:** `apps/extension/dist/`
- **CDN/Edge:** Chrome Web Store distribution network

**Backend Deployment:**
- **Platform:** Vercel Edge Functions
- **Build Command:** `npm run build:api`
- **Deployment Method:** Git-based continuous deployment

## CI/CD Pipeline
```yaml
# .github/workflows/ci.yml
name: CI/CD Pipeline
on:
  push:
    branches: [main, develop]
  pull_request:
    branches: [main]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '18'
          cache: 'npm'

      - run: npm ci
      - run: npm run build:shared
      - run: npm run type-check
      - run: npm run test
      - run: npm run build

  deploy-api:
    needs: test
    runs-on: ubuntu-latest
    if: github.ref == 'refs/heads/main'
    steps:
      - uses: actions/checkout@v4
      - uses: vercel/action@v1
        with:
          vercel-token: ${{ secrets.VERCEL_TOKEN }}
          vercel-org-id: ${{ secrets.VERCEL_ORG_ID }}
          vercel-project-id: ${{ secrets.VERCEL_PROJECT_ID }}

  deploy-extension:
    needs: test
    runs-on: ubuntu-latest
    if: github.ref == 'refs/heads/main'
    steps:
      - uses: actions/checkout@v4
      - run: npm ci && npm run build:extension
      - uses: chrome-extension-upload-action@v1
        with:
          app-id: ${{ secrets.CHROME_EXTENSION_ID }}
          client-id: ${{ secrets.CHROME_CLIENT_ID }}
          client-secret: ${{ secrets.CHROME_CLIENT_SECRET }}
          refresh-token: ${{ secrets.CHROME_REFRESH_TOKEN }}
          file-path: apps/extension/dist/truthtab-extension.zip
```

## Environments

| Environment | Frontend URL | Backend URL | Purpose |
|-------------|--------------|-------------|----------|
| Development | localhost:5173 | localhost:3000 | Local development |
| Staging | staging-extension-build | truthtab-staging.vercel.app | Pre-production testing |
| Production | Chrome Web Store | truthtab-api.vercel.app | Live environment |

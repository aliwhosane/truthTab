# Tech Stack

This is the DEFINITIVE technology selection for the entire TruthTab project. All development must use these exact versions and technologies.

## Technology Stack Table

| Category | Technology | Version | Purpose | Rationale |
|----------|------------|---------|---------|-----------|
| Frontend Language | TypeScript | 5.3+ | Type-safe Chrome extension development | Prevents runtime errors, improves maintainability, enables shared types |
| Frontend Framework | Vanilla TypeScript + Web APIs | Latest | Chrome extension UI and content scripts | Minimal bundle size, native browser performance, no framework overhead |
| UI Component Library | Custom Components + Tailwind CSS | Tailwind 3.4+ | Floating card interface styling | Lightweight, utility-first, excellent for custom overlay components |
| State Management | Native Extension APIs + Custom Events | Latest | Extension state coordination | Chrome extension optimized, no external dependencies needed |
| Backend Language | TypeScript | 5.3+ | Vercel Edge Functions | Type safety across frontend/backend, shared interfaces |
| Backend Framework | Vercel Edge Runtime | Latest | Serverless function execution | Global edge distribution, optimal cold start performance |
| API Style | REST APIs with TypeScript | Latest | HTTP endpoints for fact verification | Simple, reliable, excellent TypeScript support |
| Database | None (Stateless) | N/A | No persistent storage | Privacy-first design, reduced complexity |
| Cache | None | N/A | Real-time verification only | Fresh results for each fact-check, no stale data |
| File Storage | None | N/A | No file storage needed | Stateless architecture |
| Authentication | None (Public APIs) | N/A | No user authentication | Privacy-focused, no user accounts |
| Frontend Testing | Vitest + @testing-library | Vitest 1.0+ | Extension component testing | Fast, TypeScript native, Chrome extension compatible |
| Backend Testing | Vitest | Vitest 1.0+ | Edge function testing | Consistent testing across frontend/backend |
| E2E Testing | Playwright | 1.40+ | Chrome extension end-to-end testing | Excellent Chrome extension support, reliable automation |
| Build Tool | Turborepo | 1.10+ | Monorepo build orchestration | Optimized TypeScript builds, intelligent caching |
| Bundler | Vite | 5.0+ | Extension and API bundling | Fast TypeScript compilation, excellent Chrome extension support |
| IaC Tool | Vercel CLI | Latest | Deployment automation | Zero-config deployments, TypeScript-aware |
| CI/CD | GitHub Actions + Vercel | Latest | Automated testing and deployment | Seamless integration, preview deployments |
| Monitoring | Vercel Analytics | Latest | Performance and usage tracking | Built-in, privacy-compliant analytics |
| Logging | Vercel Logs + Console API | Latest | Error tracking and debugging | Edge function logging, Chrome extension console |
| CSS Framework | Tailwind CSS | 3.4+ | Utility-first styling | Minimal bundle impact, excellent for overlay UI |

# Unified Project Structure

```
truthtab/
├── .github/                    # CI/CD workflows
│   └── workflows/
│       ├── ci.yml             # TypeScript build, test, lint
│       ├── extension-build.yml # Chrome extension packaging
│       └── deploy.yml         # Vercel deployment
├── apps/                       # Application packages
│   ├── extension/             # Chrome Extension application
│   │   ├── src/
│   │   │   ├── components/    # UI components (FloatingCard, etc.)
│   │   │   │   ├── FloatingCard/
│   │   │   │   │   ├── index.ts
│   │   │   │   │   ├── CardHeader.ts
│   │   │   │   │   ├── VerificationResults.ts
│   │   │   │   │   └── styles.css
│   │   │   │   ├── LoadingSpinner/
│   │   │   │   └── ErrorDisplay/
│   │   │   ├── content-scripts/ # Page injection logic
│   │   │   │   ├── text-selection.ts
│   │   │   │   ├── context-menu.ts
│   │   │   │   └── dom-utils.ts
│   │   │   ├── background/    # Service worker
│   │   │   │   ├── service-worker.ts
│   │   │   │   ├── api-client.ts
│   │   │   │   └── message-handler.ts
│   │   │   ├── popup/         # Extension popup (optional)
│   │   │   ├── shared/        # Extension-specific utilities
│   │   │   └── styles/        # Global extension styles
│   │   ├── public/            # Static assets (icons, manifest)
│   │   │   ├── manifest.json  # Chrome Extension Manifest V3
│   │   │   ├── icon-16.png
│   │   │   ├── icon-48.png
│   │   │   └── icon-128.png
│   │   ├── tests/             # Extension tests
│   │   │   ├── unit/
│   │   │   ├── integration/
│   │   │   └── e2e/
│   │   ├── vite.config.ts     # Vite bundler config
│   │   ├── tailwind.config.js # Tailwind CSS config
│   │   └── package.json
│   └── api/                   # Vercel Edge Functions
│       ├── src/
│       │   ├── handlers/      # HTTP request handlers
│       │   │   ├── fact-check.ts
│       │   │   ├── health.ts
│       │   │   └── claims.ts
│       │   ├── services/      # Business logic services
│       │   │   ├── ClaimProcessor.ts
│       │   │   ├── ConsensusEngine.ts
│       │   │   ├── BiasEvaluator.ts
│       │   │   └── BreakingNewsDetector.ts
│       │   ├── clients/       # External API clients
│       │   │   ├── GeminiClient.ts
│       │   │   ├── SearchClient.ts
│       │   │   └── BiasClient.ts
│       │   ├── utils/         # Backend utilities
│       │   │   ├── errors.ts
│       │   │   ├── validation.ts
│       │   │   ├── rate-limiting.ts
│       │   │   └── logging.ts
│       │   └── middleware/    # Request middleware
│       │       ├── cors.ts
│       │       └── monitoring.ts
│       ├── tests/             # Backend tests
│       │   ├── unit/
│       │   ├── integration/
│       │   └── api/
│       ├── vercel.json        # Vercel deployment config
│       └── package.json
├── packages/                   # Shared packages
│   ├── shared/                # Shared types/utilities
│   │   ├── src/
│   │   │   ├── types/         # TypeScript interfaces
│   │   │   │   ├── api.ts     # API request/response types
│   │   │   │   ├── fact-check.ts # Fact-checking data models
│   │   │   │   ├── sources.ts # Source and bias types
│   │   │   │   └── index.ts   # Type exports
│   │   │   ├── constants/     # Shared constants
│   │   │   │   ├── api-endpoints.ts
│   │   │   │   ├── bias-labels.ts
│   │   │   │   └── error-codes.ts
│   │   │   └── utils/         # Shared utilities
│   │   │       ├── validation.ts
│   │   │       ├── formatting.ts
│   │   │       └── url-helpers.ts
│   │   ├── tsconfig.json
│   │   └── package.json
│   ├── ui/                    # Shared UI components (future)
│   │   ├── src/
│   │   └── package.json
│   └── config/                # Shared configuration
│       ├── eslint/
│       │   └── index.js       # ESLint configuration
│       ├── typescript/
│       │   ├── base.json      # Base TypeScript config
│       │   ├── extension.json # Extension-specific config
│       │   └── api.json       # API-specific config
│       └── jest/
│           └── jest.config.js # Jest testing configuration
├── scripts/                    # Build/deploy scripts
│   ├── build-extension.sh     # Chrome extension packaging
│   ├── deploy-staging.sh      # Staging deployment
│   ├── deploy-production.sh   # Production deployment
│   └── setup-dev.sh          # Development environment setup
├── docs/                       # Documentation
│   ├── prd.md                 # Product Requirements Document
│   ├── brief.md               # Project Brief
│   ├── architecture.md        # This document
│   ├── api-reference.md       # API documentation
│   ├── development-guide.md   # Developer setup guide
│   └── deployment-guide.md    # Deployment instructions
├── .env.example                # Environment template
├── .env.local.example         # Local development template
├── .gitignore                 # Git ignore patterns
├── package.json               # Root package.json with workspaces
├── turbo.json                 # Turborepo configuration
├── tsconfig.json              # Root TypeScript configuration
├── README.md                  # Project overview and setup
└── LICENSE                    # MIT License
```

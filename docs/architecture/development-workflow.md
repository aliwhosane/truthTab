# Development Workflow

## Local Development Setup

### Prerequisites
```bash
# Required software
node --version  # v18.0.0 or higher
npm --version   # v9.0.0 or higher
git --version   # Latest stable

# Install Turborepo globally
npm install -g turbo@latest

# Chrome browser for extension testing
google-chrome --version
```

### Initial Setup
```bash
# Clone repository
git clone https://github.com/your-org/truthtab.git
cd truthtab

# Install dependencies for all packages
npm install

# Build shared packages first
npm run build:shared

# Copy environment templates
cp .env.example .env.local
cp apps/api/.env.example apps/api/.env
```

### Development Commands
```bash
# Start all services in development mode
npm run dev

# Start extension only (with hot reload)
npm run dev:extension

# Start API only (with hot reload)
npm run dev:api

# Run tests across all packages
npm run test

# Run type checking
npm run type-check

# Build for production
npm run build
```

## Environment Configuration

### Required Environment Variables

```bash
# API (.env)
GOOGLE_GEMINI_API_KEY=your_gemini_api_key_here
GOOGLE_SEARCH_API_KEY=your_search_api_key_here
GOOGLE_SEARCH_ENGINE_ID=your_custom_search_engine_id
VERCEL_ENV=development
NODE_ENV=development

# Extension (.env.local)
VITE_API_BASE_URL=http://localhost:3000
VITE_ENVIRONMENT=development

# Shared
TURBO_TEAM=truthtab-team
TURBO_TOKEN=your_turbo_token_if_using_remote_cache
```

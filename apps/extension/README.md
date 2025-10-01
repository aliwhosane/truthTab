# TruthTab Chrome Extension

AI-powered fact-checking Chrome extension built with TypeScript and Vite.

## Development Setup

### Prerequisites

- Node.js 18+
- npm or yarn

### Installation

```bash
# Install dependencies
npm install

# Build the extension
npm run build

# Development mode (with file watching)
npm run dev
```

### Loading the Extension in Chrome

1. Build the extension: `npm run build`
2. Open Chrome and navigate to `chrome://extensions/`
3. Enable "Developer mode" (toggle in top-right corner)
4. Click "Load unpacked" and select the `dist/` folder
5. The TruthTab extension should now appear in your extensions list

### Development Workflow

1. Make changes to source files in `src/`
2. Run `npm run dev` for automatic rebuilds
3. Reload the extension in Chrome:
   - Go to `chrome://extensions/`
   - Click the refresh icon on the TruthTab extension
   - Refresh any open tabs to reload content scripts

### Project Structure

```
src/
├── popup/              # Extension popup interface
│   ├── popup.html      # Popup HTML
│   ├── popup.css       # Popup styles
│   └── popup.ts        # Popup TypeScript logic
├── content/            # Content scripts
│   └── content-script.ts
├── background/         # Background service worker
│   └── background.ts
└── shared/             # Shared utilities and types
    ├── types.ts        # TypeScript type definitions
    └── logger.ts       # Logging utility
```

### Build Commands

- `npm run dev` - Development build with file watching
- `npm run build` - Production build
- `npm run lint` - Run ESLint
- `npm run type-check` - Run TypeScript type checking
- `npm run test` - Run unit tests

### Testing

```bash
# Run all tests
npm run test

# Run tests in watch mode
npm run test --watch

# Run tests with coverage
npm run test --coverage
```

### Architecture

This extension follows Chrome Extension Manifest V3 specifications:

- **Service Worker**: Background script for API coordination
- **Content Scripts**: Injected into web pages for content analysis
- **Popup**: Extension interface accessible via toolbar icon
- **Shared Types**: TypeScript interfaces shared across components

### Technology Stack

- TypeScript 5.3+ with strict mode
- Vite 5.0+ for building and bundling
- Chrome Extension Manifest V3
- Vitest for testing
- ESLint + Prettier for code quality
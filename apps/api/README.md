# TruthTab API

Serverless backend API for TruthTab fact-checking extension using Vercel Edge Functions.

## Architecture

This API provides Google AI integration for fact-checking services:

- **Google Gemini 2.5 Pro**: AI-powered claim detection and verification
- **Google Custom Search**: Multi-source evidence gathering and consensus analysis
- **Vercel Edge Functions**: Globally distributed serverless execution
- **TypeScript**: Type-safe API development with strict mode

## API Endpoints

### Health Check
- `GET /api/health` - System health and API connectivity status

### Fact Checking (Future Stories)
- `POST /api/fact-check` - Main fact verification endpoint
- `POST /api/claims` - Claim detection endpoint

## Setup

### Prerequisites

1. **Google Gemini API Key**
   - Visit [Google AI Studio](https://makersuite.google.com/app/apikey)
   - Create a new API key for Gemini access

2. **Google Custom Search API**
   - Enable Custom Search API in [Google Cloud Console](https://console.cloud.google.com/)
   - Create API key and Custom Search Engine ID
   - Configure search engine for news and authoritative sources

### Environment Variables

Copy `.env.example` to `.env.local` and configure:

```bash
cp .env.example .env.local
```

Required variables:
- `GOOGLE_GEMINI_API_KEY` - Google Gemini 2.5 Pro API key
- `GOOGLE_SEARCH_API_KEY` - Google Custom Search API key
- `GOOGLE_SEARCH_ENGINE_ID` - Custom Search Engine ID

### Installation

```bash
# Install dependencies
npm install

# Type checking
npm run type-check

# Run tests
npm test

# Start development server
npm run dev
```

## Development

### Testing

```bash
# Run all tests
npm test

# Watch mode
npm run test:watch

# Coverage report
npm run test:coverage
```

### Deployment

Deploy to Vercel:

```bash
# Deploy to preview
vercel

# Deploy to production
vercel --prod
```

Set environment variables in Vercel dashboard under Settings > Environment Variables.

## API Rate Limits

### Google Gemini API
- **Free Tier**: 1,500 requests/minute, 1M tokens/minute
- **Quota Management**: Automatic rate limiting and quota tracking
- **Error Handling**: Exponential backoff for rate limit exceeded

### Google Custom Search API
- **Free Tier**: 100 queries/day
- **Paid Tier**: 10,000 queries/day
- **Consensus Search**: Limited to 5 queries per fact-check to manage quota

## Error Handling

The API implements comprehensive error handling:

- **Rate Limiting**: Automatic quota management with retry logic
- **Circuit Breaker**: Prevents cascade failures from external APIs
- **Graceful Degradation**: Fallback responses when services are unavailable
- **Structured Logging**: Request tracking and performance monitoring

## Security

- **API Key Validation**: Environment variable format validation
- **Input Sanitization**: Request validation and text sanitization
- **HTTPS Only**: All external API communications use HTTPS
- **Error Masking**: Internal errors don't expose sensitive data

## Monitoring

Health check endpoint provides:
- API connectivity status
- Quota usage statistics
- Performance metrics
- Environment validation

## Project Structure

```
apps/api/
├── src/
│   ├── handlers/          # HTTP request handlers
│   │   └── health.ts      # Health check endpoint
│   ├── clients/           # External API clients
│   │   ├── GeminiClient.ts
│   │   └── SearchClient.ts
│   ├── utils/             # Shared utilities
│   │   ├── errors.ts      # Error handling
│   │   ├── logging.ts     # Structured logging
│   │   ├── rate-limiting.ts
│   │   └── validation.ts
│   └── middleware/        # Request middleware
├── tests/                 # Test suites
├── api/                   # Vercel API routes
└── vercel.json           # Deployment configuration
```

## Next Steps

Future stories will implement:
- Claim detection service integration
- Fact verification endpoints
- Source bias assessment
- Consensus analysis algorithms
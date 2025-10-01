# Backend Architecture

The backend employs Vercel Edge Functions to provide globally distributed, serverless fact verification services with TypeScript throughout the entire stack.

## Service Architecture

### Function Organization
```
apps/api/src/
├── handlers/              # HTTP request handlers
│   ├── fact-check.ts     # Main fact verification endpoint
│   ├── health.ts         # System health checks
│   └── claims.ts         # Claim detection endpoint
├── services/             # Business logic services
│   ├── ClaimProcessor.ts # Gemini integration for claim detection
│   ├── ConsensusEngine.ts # Multi-query verification logic
│   ├── BiasEvaluator.ts  # Source bias assessment
│   └── BreakingNewsDetector.ts # Rapid update detection
├── clients/              # External API clients
│   ├── GeminiClient.ts   # Google Gemini API wrapper
│   ├── SearchClient.ts   # Google Search API wrapper
│   └── BiasClient.ts     # Media bias frameworks client
├── utils/                # Shared utilities
│   ├── errors.ts         # Error handling utilities
│   ├── validation.ts     # Request validation
│   ├── rate-limiting.ts  # API quota management
│   └── logging.ts        # Structured logging
└── middleware/           # Request processing middleware
    ├── cors.ts           # Cross-origin handling
    ├── auth.ts           # API key validation (future)
    └── monitoring.ts     # Performance tracking
```

### Function Template
```typescript
// Vercel Edge Function handler example
import { NextRequest, NextResponse } from 'next/server';
import { FactCheckRequest, FactCheckResponse } from '@truthtab/shared';
import { ClaimProcessor } from '../services/ClaimProcessor';
import { ConsensusEngine } from '../services/ConsensusEngine';
import { validateRequest } from '../utils/validation';
import { handleError } from '../utils/errors';

export async function POST(request: NextRequest): Promise<NextResponse> {
  const startTime = Date.now();

  try {
    // Validate request
    const body = await request.json();
    const factCheckRequest = validateRequest(body) as FactCheckRequest;

    // Process claims
    const claimProcessor = new ClaimProcessor();
    const claims = await claimProcessor.detectClaims(factCheckRequest.selectedText);

    if (claims.length === 0) {
      return NextResponse.json({
        requestId: factCheckRequest.requestId,
        summary: "No verifiable claims detected in selected text",
        verificationStatus: "insufficient_data",
        disclaimers: ["Selected text contains opinions or non-factual content"]
      } as FactCheckResponse);
    }

    // Verify claims through consensus
    const consensusEngine = new ConsensusEngine();
    const verificationResults = await consensusEngine.verifyClaimsConsensus(claims);

    // Build response
    const response: FactCheckResponse = {
      requestId: factCheckRequest.requestId,
      originalClaim: factCheckRequest.selectedText,
      verificationStatus: verificationResults.status,
      confidenceLevel: verificationResults.confidence,
      supportingSources: verificationResults.supportingSources,
      contradictingSources: verificationResults.contradictingSources,
      summary: verificationResults.summary,
      disclaimers: verificationResults.disclaimers,
      processingTimeMs: Date.now() - startTime,
      timestamp: new Date()
    };

    return NextResponse.json(response);

  } catch (error) {
    return handleError(error, factCheckRequest?.requestId);
  }
}

export const config = {
  runtime: 'edge',
  regions: ['iad1', 'sfo1'] // US East and West for optimal performance
};
```

## Authentication and Authorization

### Auth Flow
```mermaid
sequenceDiagram
    participant Extension
    participant VercelFunction
    participant RateLimiter

    Extension->>VercelFunction: API Request (no auth for MVP)
    VercelFunction->>RateLimiter: Check request frequency

    alt Rate limit OK
        RateLimiter-->>VercelFunction: Allow request
        VercelFunction->>VercelFunction: Process fact-check
        VercelFunction-->>Extension: Return results
    else Rate limit exceeded
        RateLimiter-->>VercelFunction: Block request
        VercelFunction-->>Extension: 429 Rate Limit Error
    end
```

### Middleware/Guards
```typescript
// Rate limiting middleware for MVP
export class RateLimiter {
  private static requests: Map<string, number[]> = new Map();
  private static readonly WINDOW_MS = 60000; // 1 minute
  private static readonly MAX_REQUESTS = 10; // 10 requests per minute per IP

  public static async checkRateLimit(request: NextRequest): Promise<boolean> {
    const clientIP = this.getClientIP(request);
    const now = Date.now();

    if (!this.requests.has(clientIP)) {
      this.requests.set(clientIP, []);
    }

    const userRequests = this.requests.get(clientIP)!;

    // Clean old requests outside window
    const validRequests = userRequests.filter(time => now - time < this.WINDOW_MS);

    if (validRequests.length >= this.MAX_REQUESTS) {
      return false; // Rate limited
    }

    validRequests.push(now);
    this.requests.set(clientIP, validRequests);
    return true; // Request allowed
  }

  private static getClientIP(request: NextRequest): string {
    return request.headers.get('x-forwarded-for')?.split(',')[0] ||
           request.headers.get('x-real-ip') ||
           'unknown';
  }
}

// CORS middleware
export function corsMiddleware(request: NextRequest): NextResponse | null {
  const origin = request.headers.get('origin');
  const allowedOrigins = ['chrome-extension://*']; // Allow all extension origins

  if (request.method === 'OPTIONS') {
    return new NextResponse(null, {
      status: 200,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
        'Access-Control-Max-Age': '86400',
      },
    });
  }

  return null; // Continue to handler
}
```

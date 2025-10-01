# Testing Strategy

## Testing Pyramid
```
    E2E Tests (Playwright)
   /                    \
  Integration Tests (Vitest)
 /                        \
Frontend Unit  API Unit Tests
Tests (Vitest)  (Vitest)
```

## Test Organization

### Frontend Tests
```
apps/extension/tests/
├── unit/                 # Component and utility tests
│   ├── components/
│   ├── services/
│   └── utils/
├── integration/          # Extension API integration
│   ├── content-script/
│   ├── background/
│   └── popup/
└── e2e/                 # End-to-end scenarios
    ├── fact-checking/
    ├── ui-interactions/
    └── cross-site/
```

### Backend Tests
```
apps/api/tests/
├── unit/                # Service and utility tests
│   ├── services/
│   ├── clients/
│   └── utils/
├── integration/         # API endpoint tests
│   ├── fact-check/
│   ├── health/
│   └── claims/
└── api/                # External API integration
    ├── gemini/
    ├── search/
    └── bias/
```

## Test Examples

### Frontend Component Test
```typescript
import { describe, it, expect } from 'vitest';
import { FloatingCard } from '../src/components/FloatingCard';

describe('FloatingCard', () => {
  it('should display verification results correctly', () => {
    const mockResponse = {
      verificationStatus: 'verified',
      confidenceLevel: 0.9,
      summary: 'Claim verified by multiple sources'
    };

    const card = new FloatingCard();
    card.show(mockResponse, { x: 100, y: 100 });

    expect(card.isVisible()).toBe(true);
    expect(card.getDisplayedStatus()).toBe('verified');
  });
});
```

### Backend API Test
```typescript
import { describe, it, expect } from 'vitest';
import { POST } from '../src/handlers/fact-check';

describe('/api/fact-check', () => {
  it('should return verification results for valid claim', async () => {
    const request = new Request('http://localhost/api/fact-check', {
      method: 'POST',
      body: JSON.stringify({
        selectedText: 'The sky is blue',
        sourceUrl: 'https://example.com',
        requestId: '123'
      })
    });

    const response = await POST(request);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.verificationStatus).toBeDefined();
    expect(data.processingTimeMs).toBeLessThan(5000);
  });
});
```

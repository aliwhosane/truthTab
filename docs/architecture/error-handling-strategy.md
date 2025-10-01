# Error Handling Strategy

## Error Flow
```mermaid
sequenceDiagram
    participant Extension
    participant API
    participant ExternalAPI

    Extension->>API: Fact check request
    API->>ExternalAPI: Gemini API call
    ExternalAPI-->>API: Error response
    API->>API: Handle & format error
    API-->>Extension: Structured error
    Extension->>Extension: Display user-friendly message
```

## Error Response Format
```typescript
interface ApiError {
  error: {
    code: string;
    message: string;
    details?: Record<string, any>;
    timestamp: string;
    requestId: string;
  };
}
```

## Frontend Error Handling
```typescript
export class ErrorHandler {
  public static handleAPIError(error: ApiError): void {
    const userMessage = this.getUserFriendlyMessage(error.error.code);
    FloatingCard.showError(userMessage);
    console.error('TruthTab Error:', error);
  }

  private static getUserFriendlyMessage(code: string): string {
    const messages = {
      'QUOTA_EXCEEDED': 'Service temporarily busy. Please try again in a moment.',
      'INVALID_TEXT': 'Please select text that contains factual claims.',
      'SERVICE_UNAVAILABLE': 'Fact-checking service is temporarily unavailable.'
    };
    return messages[code] || 'An unexpected error occurred.';
  }
}
```

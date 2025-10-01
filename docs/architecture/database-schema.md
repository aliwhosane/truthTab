# Database Schema

**No Persistent Database Required**

TruthTab employs a **stateless architecture** with no persistent data storage, aligning with the privacy-first mission and MVP simplicity requirements defined in the PRD.

**Rationale for Stateless Design:**

1. **Privacy Compliance:** No user data, search history, or personal information is stored, eliminating privacy concerns and regulatory compliance requirements

2. **Operational Simplicity:** Removes database management, backup, scaling, and security complexities for the solo developer/small team

3. **Cost Efficiency:** Eliminates database hosting costs, supporting the mission-driven budget constraints for the 100-user MVP

4. **Real-time Focus:** Each fact-check provides fresh verification results without relying on potentially stale cached data

5. **Stateless Scaling:** Vercel Edge Functions can scale independently without database connection limits or state synchronization

**Data Handling Approach:**

```typescript
// All data flows through request/response cycles without persistence

interface RequestLifecycle {
  // 1. User Request
  input: FactCheckRequest;

  // 2. Processing (in-memory only)
  claims: DetectedClaim[];
  queries: VerificationQuery[];
  sources: VerifiedSource[];

  // 3. Response
  output: FactCheckResponse;

  // 4. Disposal (automatic garbage collection)
  // No persistent storage
}

// Temporary data structures exist only during request processing
class FactCheckSession {
  private requestId: string;
  private processingData: Map<string, any> = new Map();

  constructor(requestId: string) {
    this.requestId = requestId;
    // Session automatically destroyed after response
  }
}
```

**Alternative Considerations Evaluated:**

- **Browser Storage (localStorage/sessionStorage):** Rejected to maintain privacy and avoid cross-site data concerns
- **Temporary Caching:** Rejected to ensure real-time verification results and eliminate stale data risks
- **User Preferences Storage:** Deferred to post-MVP to maintain current simplicity
- **Analytics Database:** Using Vercel Analytics instead of custom database for usage tracking

**Memory Management:**

- All data structures use TypeScript's automatic garbage collection
- Request processing limited to 3-5 second windows to prevent memory accumulation
- Vercel Edge Functions automatically clean up after request completion
- No shared state between requests ensures clean memory isolation

**Backup and Recovery:**

Not applicable - stateless architecture requires no backup or recovery procedures. System restoration simply involves redeploying the Vercel functions and Chrome extension.

**Performance Implications:**

- **Advantages:** Zero database latency, no connection pooling issues, infinite horizontal scaling
- **Trade-offs:** Each request requires fresh API calls to external services (Google Gemini, Search)
- **Mitigation:** Vercel Edge Network global distribution minimizes external API latency

This stateless approach perfectly aligns with TruthTab's mission of providing trustworthy, real-time fact verification without compromising user privacy or operational complexity.

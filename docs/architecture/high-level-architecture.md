# High Level Architecture

## Technical Summary

TruthTab employs a **serverless microservices architecture** within a TypeScript monorepo, combining a Chrome extension frontend with Vercel serverless functions for API coordination. The Chrome extension serves as both the user interface (floating card) and orchestration layer, triggering Vercel Edge Functions that handle Google Gemini 2.5 Pro integration, consensus verification logic, and source bias evaluation. The system operates entirely stateless with no persistent user data storage, ensuring privacy while supporting the 100-user MVP scope through Vercel's generous free tier and automatic scaling. This architecture achieves sub-3-second fact verification by leveraging Google's proven APIs while maintaining excellent developer experience through TypeScript's type safety across the entire stack.

## Platform and Infrastructure Choice

**Selected Option: Vercel + Google APIs with TypeScript**

**Platform:** Vercel
**Key Services:** Vercel Edge Functions, Vercel Analytics, GitHub integration for CI/CD
**External APIs:** Google Gemini 2.5 Pro, Google Custom Search API
**Deployment Host and Regions:** Global Edge Network (automatic), optimized for sub-3-second response times

**Benefits of this choice:**
- **Seamless TypeScript support** across frontend and backend with shared types
- **Excellent Chrome extension development workflow** with hot reloading and debugging
- **Zero-config deployments** from GitHub with automatic preview deployments
- **Edge Functions** provide low-latency globally distributed API endpoints
- **Generous free tier** aligns perfectly with mission-driven 100-user MVP scope
- **Built-in analytics** for monitoring API performance and usage patterns

## Repository Structure

**Structure:** Monorepo with TypeScript
**Monorepo Tool:** Turborepo (Vercel's monorepo solution)
**Package Organization:**
- `apps/extension` - Chrome extension with TypeScript
- `apps/api` - Vercel serverless functions with TypeScript
- `packages/shared` - Shared TypeScript types and utilities
- `packages/ui` - Shared UI components (if needed)

This approach provides excellent TypeScript IntelliSense, type checking across packages, and optimal build performance with Turborepo's caching.

## High Level Architecture Diagram

```mermaid
graph TB
    User[User Browser] --> Extension[Chrome Extension - TypeScript]
    Extension --> FloatingCard[Floating Card UI]
    Extension --> ContentScript[Content Scripts]
    Extension --> BackgroundScript[Background Script]

    BackgroundScript --> VercelAPI[Vercel Edge Functions]
    VercelAPI --> ClaimProcessor[Claim Processing Function]
    VercelAPI --> ConsensusEngine[Consensus Verification Function]
    VercelAPI --> BiasEvaluator[Source Bias Function]

    ClaimProcessor --> GeminiAPI[Google Gemini 2.5 Pro API]
    ConsensusEngine --> SearchAPI[Google Custom Search API]
    BiasEvaluator --> BiasDB[Media Bias Frameworks]

    Extension --> ChromeStore[Chrome Web Store]
    VercelAPI --> VercelEdge[Vercel Edge Network]

    SharedTypes[packages/shared] -.-> Extension
    SharedTypes -.-> VercelAPI
```

## Architectural Patterns

- **Serverless Microservices:** Individual Vercel Edge Functions for claim processing, consensus logic, and bias evaluation - _Rationale:_ Provides global low-latency distribution and automatic scaling with TypeScript support
- **Type-Safe API Communication:** Shared TypeScript interfaces between extension and serverless functions - _Rationale:_ Eliminates runtime type errors and improves developer productivity
- **Edge-First Architecture:** Leverage Vercel's Edge Network for sub-3-second global response times - _Rationale:_ Optimizes for PRD performance requirements regardless of user location
- **Floating Overlay Pattern:** Non-intrusive UI overlay that doesn't modify original page DOM - _Rationale:_ Ensures website compatibility and user experience preservation
- **Stateless Design:** No persistent storage with TypeScript-enforced data contracts - _Rationale:_ Privacy compliance and simplified architecture with compile-time safety
- **Circuit Breaker Pattern:** TypeScript-typed error handling for graceful API degradation - _Rationale:_ Maintains extension functionality with predictable error states

# TruthTab Fullstack Architecture Document

## Introduction

This document outlines the complete fullstack architecture for **TruthTab**, including backend systems, frontend implementation, and their integration. It serves as the single source of truth for AI-driven development, ensuring consistency across the entire technology stack.

This unified approach combines what would traditionally be separate backend and frontend architecture documents, streamlining the development process for modern fullstack applications where these concerns are increasingly intertwined.

### Starter Template or Existing Project

Based on the PRD analysis, TruthTab is a **greenfield Chrome extension project** with serverless backend architecture. The PRD specifies:

- **Chrome Extension** (Manifest V3) as the primary frontend
- **Serverless microservices** for backend API coordination
- **Monorepo** structure for unified development
- **Google API integrations** (Gemini 2.5 Pro + Custom Search)
- **100-user MVP scope** with cost-conscious architecture

**Recommended Starter Templates:**
1. **Chrome Extension + Serverless Starter** - Custom template combining extension boilerplate with serverless functions
2. **Turborepo + Chrome Extension** - Monorepo template with extension and API packages
3. **Custom Setup** - Build from scratch using proven patterns for Chrome extensions with serverless backends

**Decision:** Custom setup recommended due to specialized Chrome extension requirements and specific serverless architecture needs outlined in PRD.

### Change Log

| Date | Version | Description | Author |
|------|---------|-------------|--------|
| 2025-09-28 | 1.0 | Initial architecture creation based on PRD | Architect Winston |

## High Level Architecture

### Technical Summary

TruthTab employs a **serverless microservices architecture** within a TypeScript monorepo, combining a Chrome extension frontend with Vercel serverless functions for API coordination. The Chrome extension serves as both the user interface (floating card) and orchestration layer, triggering Vercel Edge Functions that handle Google Gemini 2.5 Pro integration, consensus verification logic, and source bias evaluation. The system operates entirely stateless with no persistent user data storage, ensuring privacy while supporting the 100-user MVP scope through Vercel's generous free tier and automatic scaling. This architecture achieves sub-3-second fact verification by leveraging Google's proven APIs while maintaining excellent developer experience through TypeScript's type safety across the entire stack.

### Platform and Infrastructure Choice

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

### Repository Structure

**Structure:** Monorepo with TypeScript
**Monorepo Tool:** Turborepo (Vercel's monorepo solution)
**Package Organization:**
- `apps/extension` - Chrome extension with TypeScript
- `apps/api` - Vercel serverless functions with TypeScript
- `packages/shared` - Shared TypeScript types and utilities
- `packages/ui` - Shared UI components (if needed)

This approach provides excellent TypeScript IntelliSense, type checking across packages, and optimal build performance with Turborepo's caching.

### High Level Architecture Diagram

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

### Architectural Patterns

- **Serverless Microservices:** Individual Vercel Edge Functions for claim processing, consensus logic, and bias evaluation - _Rationale:_ Provides global low-latency distribution and automatic scaling with TypeScript support
- **Type-Safe API Communication:** Shared TypeScript interfaces between extension and serverless functions - _Rationale:_ Eliminates runtime type errors and improves developer productivity
- **Edge-First Architecture:** Leverage Vercel's Edge Network for sub-3-second global response times - _Rationale:_ Optimizes for PRD performance requirements regardless of user location
- **Floating Overlay Pattern:** Non-intrusive UI overlay that doesn't modify original page DOM - _Rationale:_ Ensures website compatibility and user experience preservation
- **Stateless Design:** No persistent storage with TypeScript-enforced data contracts - _Rationale:_ Privacy compliance and simplified architecture with compile-time safety
- **Circuit Breaker Pattern:** TypeScript-typed error handling for graceful API degradation - _Rationale:_ Maintains extension functionality with predictable error states

## Tech Stack

This is the DEFINITIVE technology selection for the entire TruthTab project. All development must use these exact versions and technologies.

### Technology Stack Table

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

## Data Models

Based on the PRD requirements, TruthTab operates with a stateless architecture focusing on real-time data processing. The core data models represent the fact-checking workflow without persistent storage.

### FactCheckRequest

**Purpose:** Represents user-initiated fact-checking requests containing the selected text and context information for verification processing.

**Key Attributes:**
- `selectedText: string` - User-selected text for fact verification
- `sourceUrl: string` - URL of the webpage where text was selected
- `timestamp: Date` - When the fact-check was initiated
- `requestId: string` - Unique identifier for tracking the request

#### TypeScript Interface
```typescript
interface FactCheckRequest {
  selectedText: string;
  sourceUrl: string;
  timestamp: Date;
  requestId: string;
  pageContext?: {
    title: string;
    publishedDate?: Date;
    domain: string;
  };
}
```

#### Relationships
- Triggers creation of `DetectedClaim[]` through claim processing
- Results in `FactCheckResponse` after verification

### DetectedClaim

**Purpose:** Represents individual factual claims extracted from user-selected text using Gemini 2.5 Pro, distinguishing verifiable statements from opinions.

**Key Attributes:**
- `claimText: string` - The specific factual claim identified
- `confidence: number` - AI confidence in claim detection (0-1)
- `claimType: ClaimType` - Classification of the claim category
- `extractionReason: string` - Why this was identified as a verifiable claim

#### TypeScript Interface
```typescript
enum ClaimType {
  FACTUAL = 'factual',
  STATISTICAL = 'statistical',
  HISTORICAL = 'historical',
  SCIENTIFIC = 'scientific',
  GEOGRAPHICAL = 'geographical'
}

interface DetectedClaim {
  claimText: string;
  confidence: number;
  claimType: ClaimType;
  extractionReason: string;
  originalText: string; // Context from selected text
}
```

#### Relationships
- Derived from `FactCheckRequest.selectedText`
- Used to generate multiple `VerificationQuery[]`

### VerificationQuery

**Purpose:** Represents individual search queries generated for each detected claim to perform consensus verification across multiple sources.

**Key Attributes:**
- `queryText: string` - Formatted search query for Google Custom Search
- `queryStrategy: string` - Approach used to formulate the query
- `searchResults: SearchResult[]` - Results returned from search API
- `queryIndex: number` - Order in the consensus verification process

#### TypeScript Interface
```typescript
interface VerificationQuery {
  queryText: string;
  queryStrategy: 'direct' | 'rephrased' | 'keyword' | 'contextual';
  searchResults: SearchResult[];
  queryIndex: number;
  executedAt: Date;
}

interface SearchResult {
  title: string;
  url: string;
  snippet: string;
  domain: string;
  publishedDate?: Date;
  relevanceScore: number;
}
```

#### Relationships
- Generated from `DetectedClaim` (3-5 queries per claim)
- Feeds into `ConsensusAnalysis` for verification

### SourceBiasInfo

**Purpose:** Contains bias evaluation and credibility assessment for sources used in fact verification, providing transparency about source political leaning.

**Key Attributes:**
- `domain: string` - Source domain for bias evaluation
- `biasLabel: BiasLabel` - Descriptive bias classification
- `credibilityScore: number` - Overall source reliability (0-1)
- `framework: string` - Bias evaluation framework used

#### TypeScript Interface
```typescript
enum BiasLabel {
  LEFT_LEANING = 'Left-Leaning',
  CENTER = 'Center',
  RIGHT_LEANING = 'Right-Leaning',
  MIXED = 'Mixed',
  UNKNOWN = 'Unknown Bias'
}

interface SourceBiasInfo {
  domain: string;
  biasLabel: BiasLabel;
  credibilityScore: number;
  framework: 'AllSides' | 'AdFontes' | 'Manual';
  lastUpdated: Date;
}
```

#### Relationships
- Associated with `SearchResult.domain` for each verification source
- Included in `FactCheckResponse` for user transparency

### FactCheckResponse

**Purpose:** Complete verification result returned to the Chrome extension, containing consensus analysis, source information, and bias indicators for user display.

**Key Attributes:**
- `requestId: string` - Links to original request
- `verificationStatus: VerificationStatus` - Overall consensus result
- `confidenceLevel: number` - Consensus confidence (0-1)
- `supportingSources: VerifiedSource[]` - Sources supporting the claim
- `contradictingSources: VerifiedSource[]` - Sources contradicting the claim

#### TypeScript Interface
```typescript
enum VerificationStatus {
  VERIFIED = 'verified',
  DISPUTED = 'disputed',
  UNCERTAIN = 'uncertain',
  INSUFFICIENT_DATA = 'insufficient_data'
}

interface VerifiedSource {
  title: string;
  url: string;
  snippet: string;
  biasInfo: SourceBiasInfo;
  relevanceScore: number;
  supportLevel: 'strong' | 'moderate' | 'weak';
}

interface FactCheckResponse {
  requestId: string;
  originalClaim: string;
  verificationStatus: VerificationStatus;
  confidenceLevel: number;
  supportingSources: VerifiedSource[];
  contradictingSources: VerifiedSource[];
  summary: string;
  disclaimers: string[];
  processingTimeMs: number;
  timestamp: Date;
}
```

#### Relationships
- Final result of processing `FactCheckRequest`
- Aggregates data from `VerificationQuery[]` and `SourceBiasInfo[]`
- Consumed by Chrome extension floating card UI

## API Specification

Based on the REST API style selected in the tech stack, here's the comprehensive OpenAPI 3.0 specification for TruthTab's Vercel Edge Functions.

### REST API Specification

```yaml
openapi: 3.0.0
info:
  title: TruthTab Fact Verification API
  version: 1.0.0
  description: REST API for real-time fact-checking using AI-powered verification and consensus analysis
servers:
  - url: https://truthtab-api.vercel.app
    description: Production Vercel Edge Functions
  - url: https://truthtab-preview.vercel.app
    description: Preview deployment for testing

paths:
  /api/health:
    get:
      summary: Health check endpoint
      description: Verify API availability and external service connectivity
      responses:
        '200':
          description: API is healthy
          content:
            application/json:
              schema:
                type: object
                properties:
                  status:
                    type: string
                    example: "healthy"
                  timestamp:
                    type: string
                    format: date-time
                  services:
                    type: object
                    properties:
                      gemini:
                        type: string
                        example: "available"
                      search:
                        type: string
                        example: "available"

  /api/fact-check:
    post:
      summary: Verify selected text claims
      description: Process user-selected text, detect claims, perform consensus verification
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/FactCheckRequest'
      responses:
        '200':
          description: Successful fact verification
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/FactCheckResponse'
        '400':
          description: Invalid request
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/ApiError'
        '429':
          description: Rate limit exceeded
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/ApiError'
        '500':
          description: Internal server error
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/ApiError'

  /api/claims/detect:
    post:
      summary: Extract factual claims from text
      description: Use Gemini 2.5 Pro to identify verifiable claims within selected text
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              properties:
                selectedText:
                  type: string
                  minLength: 10
                  maxLength: 1000
                sourceUrl:
                  type: string
                  format: uri
      responses:
        '200':
          description: Claims successfully detected
          content:
            application/json:
              schema:
                type: object
                properties:
                  claims:
                    type: array
                    items:
                      $ref: '#/components/schemas/DetectedClaim'

  /api/verification/consensus:
    post:
      summary: Perform consensus verification
      description: Execute multiple search queries and analyze consensus for claim verification
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              properties:
                claim:
                  $ref: '#/components/schemas/DetectedClaim'
                requestId:
                  type: string
      responses:
        '200':
          description: Consensus analysis completed
          content:
            application/json:
              schema:
                type: object
                properties:
                  verificationStatus:
                    $ref: '#/components/schemas/VerificationStatus'
                  confidenceLevel:
                    type: number
                    minimum: 0
                    maximum: 1
                  sources:
                    type: array
                    items:
                      $ref: '#/components/schemas/VerifiedSource'

components:
  schemas:
    FactCheckRequest:
      type: object
      required:
        - selectedText
        - sourceUrl
        - requestId
      properties:
        selectedText:
          type: string
          minLength: 10
          maxLength: 1000
          description: User-selected text for verification
        sourceUrl:
          type: string
          format: uri
          description: URL where text was selected
        requestId:
          type: string
          format: uuid
          description: Unique request identifier
        timestamp:
          type: string
          format: date-time
        pageContext:
          type: object
          properties:
            title:
              type: string
            publishedDate:
              type: string
              format: date-time
            domain:
              type: string

    FactCheckResponse:
      type: object
      properties:
        requestId:
          type: string
          format: uuid
        originalClaim:
          type: string
        verificationStatus:
          $ref: '#/components/schemas/VerificationStatus'
        confidenceLevel:
          type: number
          minimum: 0
          maximum: 1
        supportingSources:
          type: array
          items:
            $ref: '#/components/schemas/VerifiedSource'
        contradictingSources:
          type: array
          items:
            $ref: '#/components/schemas/VerifiedSource'
        summary:
          type: string
          description: One-sentence verification summary
        disclaimers:
          type: array
          items:
            type: string
          description: Warnings like "Rapidly Updating Story"
        processingTimeMs:
          type: number
          description: Total processing time in milliseconds
        timestamp:
          type: string
          format: date-time

    DetectedClaim:
      type: object
      properties:
        claimText:
          type: string
        confidence:
          type: number
          minimum: 0
          maximum: 1
        claimType:
          type: string
          enum: [factual, statistical, historical, scientific, geographical]
        extractionReason:
          type: string
        originalText:
          type: string

    VerifiedSource:
      type: object
      properties:
        title:
          type: string
        url:
          type: string
          format: uri
        snippet:
          type: string
        biasInfo:
          $ref: '#/components/schemas/SourceBiasInfo'
        relevanceScore:
          type: number
          minimum: 0
          maximum: 1
        supportLevel:
          type: string
          enum: [strong, moderate, weak]

    SourceBiasInfo:
      type: object
      properties:
        domain:
          type: string
        biasLabel:
          type: string
          enum: [Left-Leaning, Center, Right-Leaning, Mixed, Unknown Bias]
        credibilityScore:
          type: number
          minimum: 0
          maximum: 1
        framework:
          type: string
          enum: [AllSides, AdFontes, Manual]
        lastUpdated:
          type: string
          format: date-time

    VerificationStatus:
      type: string
      enum: [verified, disputed, uncertain, insufficient_data]

    ApiError:
      type: object
      properties:
        error:
          type: object
          properties:
            code:
              type: string
            message:
              type: string
            details:
              type: object
            timestamp:
              type: string
              format: date-time
            requestId:
              type: string

  securitySchemes:
    ApiKeyAuth:
      type: apiKey
      in: header
      name: X-API-Key
      description: Optional API key for rate limiting (not required for MVP)

security: []  # No authentication required for MVP
```

## Components

Based on the architectural patterns, tech stack, and data models, TruthTab consists of several logical components spanning the Chrome extension frontend and Vercel serverless backend.

### Chrome Extension Host

**Responsibility:** Manages the Chrome extension lifecycle, user interactions, and coordinates between content scripts, background scripts, and the floating card interface.

**Key Interfaces:**
- Chrome Extension APIs (tabs, contextMenus, storage, runtime)
- DOM manipulation for text selection detection
- HTTP client for Vercel API communication

**Dependencies:** Chrome Runtime, Vercel API endpoints, Shared TypeScript types

**Technology Stack:** TypeScript, Chrome Extension Manifest V3, Vite bundler for optimized builds

### Floating Card UI Component

**Responsibility:** Renders the draggable verification interface that displays fact-check results, source information, and bias indicators without disrupting the original webpage.

**Key Interfaces:**
- Custom drag-and-drop positioning system
- Responsive card layout with collapsible sections
- Real-time loading states and error handling
- Accessibility support for keyboard navigation

**Dependencies:** Chrome Extension Host, Shared TypeScript interfaces, Tailwind CSS

**Technology Stack:** Vanilla TypeScript with Web Components, Tailwind CSS for styling, native browser APIs for positioning

### Content Script Manager

**Responsibility:** Injects into web pages to detect text selections, provide context menu integration, and facilitate communication between page content and the extension.

**Key Interfaces:**
- Text selection event listeners
- Right-click context menu triggers
- Page metadata extraction (title, URL, publication date)
- Cross-frame communication handling

**Dependencies:** Chrome Extension Host, DOM APIs, Page content analysis

**Technology Stack:** TypeScript content scripts, Chrome Extension Content Script APIs, DOM manipulation

### Claim Processing Service

**Responsibility:** Integrates with Google Gemini 2.5 Pro to analyze user-selected text, extract factual claims, and classify them by type and verification potential.

**Key Interfaces:**
- Google Gemini 2.5 Pro API integration
- Natural language processing for claim extraction
- Claim classification and confidence scoring
- Text preprocessing and optimization

**Dependencies:** Google Gemini API, Shared TypeScript types, Vercel Edge Runtime

**Technology Stack:** Vercel Edge Functions, TypeScript, Google AI SDK, structured prompt engineering

### Consensus Verification Engine

**Responsibility:** Executes multiple search queries per detected claim, analyzes results from diverse sources, and determines verification consensus based on source agreement and credibility.

**Key Interfaces:**
- Google Custom Search API integration
- Multi-query generation and execution
- Source relevance scoring and ranking
- Consensus algorithm for verification determination

**Dependencies:** Google Custom Search API, Source Bias Evaluator, Shared TypeScript types

**Technology Stack:** Vercel Edge Functions, TypeScript, Google Search API SDK, custom consensus algorithms

### Source Bias Evaluator

**Responsibility:** Assesses political bias and credibility of sources used in fact verification by integrating with established media bias frameworks and maintaining source reputation data.

**Key Interfaces:**
- AllSides Media Bias Chart integration
- Ad Fontes Media Bias Chart integration
- Domain-based bias lookup and caching
- Credibility scoring based on multiple factors

**Dependencies:** External bias databases, Domain reputation services, Shared TypeScript types

**Technology Stack:** Vercel Edge Functions, TypeScript, HTTP clients for bias framework APIs, domain analysis utilities

### API Gateway Controller

**Responsibility:** Coordinates requests between Chrome extension and serverless functions, handles error management, rate limiting, and request/response transformation.

**Key Interfaces:**
- REST API endpoint routing
- Request validation and sanitization
- Error handling and user-friendly error messages
- Performance monitoring and logging

**Dependencies:** All backend services, Shared TypeScript types, Vercel Edge Runtime

**Technology Stack:** Vercel Edge Functions, TypeScript, HTTP request handling, structured logging

### Component Diagrams

```mermaid
graph TB
    subgraph "Chrome Extension Frontend"
        ExtHost[Chrome Extension Host]
        FloatingCard[Floating Card UI]
        ContentScript[Content Script Manager]

        ExtHost --> FloatingCard
        ExtHost --> ContentScript
        ContentScript --> ExtHost
    end

    subgraph "Vercel Backend Services"
        APIGateway[API Gateway Controller]
        ClaimProcessor[Claim Processing Service]
        ConsensusEngine[Consensus Verification Engine]
        BiasEvaluator[Source Bias Evaluator]

        APIGateway --> ClaimProcessor
        APIGateway --> ConsensusEngine
        APIGateway --> BiasEvaluator
        ConsensusEngine --> BiasEvaluator
    end

    subgraph "External APIs"
        GeminiAPI[Google Gemini 2.5 Pro]
        SearchAPI[Google Custom Search]
        BiasFrameworks[Media Bias Frameworks]

        ClaimProcessor --> GeminiAPI
        ConsensusEngine --> SearchAPI
        BiasEvaluator --> BiasFrameworks
    end

    subgraph "Shared Types"
        SharedTypes[TypeScript Interfaces]

        ExtHost -.-> SharedTypes
        APIGateway -.-> SharedTypes
    end

    ExtHost <--> APIGateway
```

## External APIs

TruthTab integrates with several external APIs to deliver AI-powered fact verification and source bias evaluation capabilities.

### Google Gemini 2.5 Pro API

- **Purpose:** Natural language processing for claim detection and text analysis within user-selected content
- **Documentation:** https://ai.google.dev/gemini-api/docs
- **Base URL(s):** https://generativelanguage.googleapis.com/v1beta/
- **Authentication:** API Key authentication via X-API-Key header
- **Rate Limits:** 1,500 requests per minute, 1 million tokens per minute (free tier)

**Key Endpoints Used:**
- `POST /models/gemini-2.5-pro:generateContent` - Analyze text and extract factual claims
- `POST /models/gemini-2.5-pro:generateContent` - Classify claim types and assess verifiability

**Integration Notes:**
- Structured prompts designed for consistent claim extraction
- Response parsing to extract claims with confidence scores
- Error handling for quota exceeded and content policy violations
- Optimized token usage to stay within free tier limits for 100-user MVP

### Google Custom Search API

- **Purpose:** Execute multiple verification queries to gather diverse source perspectives for consensus analysis
- **Documentation:** https://developers.google.com/custom-search/v1/introduction
- **Base URL(s):** https://www.googleapis.com/customsearch/v1
- **Authentication:** API Key authentication via key parameter
- **Rate Limits:** 100 queries per day (free tier), 10,000 queries per day (paid tier)

**Key Endpoints Used:**
- `GET /customsearch/v1?q={query}&key={apiKey}&cx={searchEngineId}` - Execute fact verification searches

**Integration Notes:**
- Custom Search Engine configured for news and authoritative sources
- 3-5 queries per claim using different query formulations
- Result filtering for relevance and publication date
- Pagination handling for comprehensive source coverage
- Rate limiting management to prevent quota exhaustion

### AllSides Media Bias API

- **Purpose:** Source bias evaluation using established political bias classifications
- **Documentation:** https://www.allsides.com/media-bias (Note: API access may require custom integration)
- **Base URL(s):** Custom implementation or web scraping fallback
- **Authentication:** None (public bias chart data)
- **Rate Limits:** Self-imposed reasonable request frequency

**Key Endpoints Used:**
- `GET /bias-rating/{domain}` - Retrieve bias classification for news domain

**Integration Notes:**
- Fallback to manual bias mapping for common news domains
- Domain-based lookup for political leaning classification
- Integration with Ad Fontes Media as secondary source
- Caching of bias evaluations to reduce external requests

### Ad Fontes Media Bias Chart API

- **Purpose:** Secondary source for media bias evaluation and credibility scoring
- **Documentation:** https://adfontesmedia.com/interactive-media-bias-chart/
- **Base URL(s):** Custom integration or data export
- **Authentication:** Potential licensing agreement for API access
- **Rate Limits:** To be determined based on licensing terms

**Key Endpoints Used:**
- `GET /media-bias/{outlet}` - Retrieve bias and reliability scores

**Integration Notes:**
- Provides numerical bias and reliability scores
- Cross-reference with AllSides for consistency
- Manual data mapping for MVP, potential API integration for scale
- Focus on major news outlets covered by both frameworks

### Breaking News Detection Service

- **Purpose:** Identify rapidly updating stories to display appropriate disclaimers
- **Documentation:** Custom implementation using publication timestamps and topic analysis
- **Base URL(s):** Internal logic within Vercel functions
- **Authentication:** N/A
- **Rate Limits:** N/A

**Key Endpoints Used:**
- Internal logic only - no external API

**Integration Notes:**
- Analyze article publication dates and update frequency
- Topic modeling to identify developing news stories
- Heuristics for detecting breaking news vs. evergreen content
- Integration with Google Search results to assess story velocity

## Core Workflows

The following sequence diagrams illustrate the key system workflows that demonstrate component interactions and the complete fact-checking process from user interaction to result display.

### User-Initiated Fact Verification Workflow

```mermaid
sequenceDiagram
    participant User
    participant ContentScript
    participant ExtensionHost
    participant FloatingCard
    participant APIGateway
    participant ClaimProcessor
    participant ConsensusEngine
    participant BiasEvaluator
    participant GeminiAPI
    participant SearchAPI

    User->>ContentScript: Select text and right-click
    ContentScript->>ExtensionHost: Text selection event with context
    ExtensionHost->>FloatingCard: Show loading card near selection

    ExtensionHost->>APIGateway: POST /api/fact-check with FactCheckRequest
    APIGateway->>ClaimProcessor: Extract claims from selected text
    ClaimProcessor->>GeminiAPI: Analyze text for factual claims
    GeminiAPI-->>ClaimProcessor: Return detected claims with confidence
    ClaimProcessor-->>APIGateway: Claims array with classifications

    APIGateway->>ConsensusEngine: Verify each detected claim
    loop For each claim (parallel processing)
        ConsensusEngine->>SearchAPI: Execute 3-5 verification queries
        SearchAPI-->>ConsensusEngine: Search results for each query
        ConsensusEngine->>BiasEvaluator: Evaluate source bias for each result
        BiasEvaluator-->>ConsensusEngine: Bias labels and credibility scores
    end

    ConsensusEngine->>ConsensusEngine: Analyze consensus across sources
    ConsensusEngine-->>APIGateway: Verification results with confidence

    APIGateway-->>ExtensionHost: Complete FactCheckResponse
    ExtensionHost->>FloatingCard: Display verification results
    FloatingCard->>User: Show interactive results with sources

    User->>FloatingCard: Click source link
    FloatingCard->>User: Open source in new tab
```

### Error Handling and Fallback Workflow

```mermaid
sequenceDiagram
    participant ExtensionHost
    participant APIGateway
    participant ClaimProcessor
    participant GeminiAPI
    participant FloatingCard

    ExtensionHost->>APIGateway: POST /api/fact-check
    APIGateway->>ClaimProcessor: Process claim detection
    ClaimProcessor->>GeminiAPI: API request

    alt Gemini API Quota Exceeded
        GeminiAPI-->>ClaimProcessor: 429 Rate Limit Error
        ClaimProcessor-->>APIGateway: Fallback to simple text analysis
        APIGateway-->>ExtensionHost: Limited analysis with disclaimer
        ExtensionHost->>FloatingCard: Show results with "Limited Analysis" warning

    else Gemini API Unavailable
        GeminiAPI-->>ClaimProcessor: 500 Server Error
        ClaimProcessor-->>APIGateway: Error with retry suggestion
        APIGateway-->>ExtensionHost: Structured error response
        ExtensionHost->>FloatingCard: Show "Service Temporarily Unavailable"

    else Invalid/Unverifiable Content
        GeminiAPI-->>ClaimProcessor: No factual claims detected
        ClaimProcessor-->>APIGateway: Empty claims array
        APIGateway-->>ExtensionHost: Response with guidance message
        ExtensionHost->>FloatingCard: Show "No verifiable claims found"
    end
```

### Breaking News Detection Workflow

```mermaid
sequenceDiagram
    participant APIGateway
    participant ConsensusEngine
    participant SearchAPI
    participant FloatingCard

    APIGateway->>ConsensusEngine: Verify claim from recent article
    ConsensusEngine->>ConsensusEngine: Check article publication date

    alt Article < 6 hours old
        ConsensusEngine->>SearchAPI: Search for related recent coverage
        SearchAPI-->>ConsensusEngine: Recent articles on same topic
        ConsensusEngine->>ConsensusEngine: Analyze update frequency and conflicting reports

        alt High update velocity detected
            ConsensusEngine->>ConsensusEngine: Add breaking news disclaimer
            ConsensusEngine-->>APIGateway: Results with "Rapidly Updating Story" warning
            APIGateway-->>FloatingCard: Display with prominent disclaimer
        else Normal coverage pattern
            ConsensusEngine-->>APIGateway: Standard verification results
            APIGateway-->>FloatingCard: Display without disclaimer
        end
    else Established article
        ConsensusEngine-->>APIGateway: Standard verification process
        APIGateway-->>FloatingCard: Display standard results
    end
```

### Multi-Query Consensus Analysis Workflow

```mermaid
sequenceDiagram
    participant ConsensusEngine
    participant SearchAPI
    participant BiasEvaluator

    ConsensusEngine->>ConsensusEngine: Generate 3-5 query variations

    loop For each query variant
        ConsensusEngine->>SearchAPI: Execute search query
        SearchAPI-->>ConsensusEngine: Ranked search results

        loop For each search result
            ConsensusEngine->>BiasEvaluator: Evaluate source domain
            BiasEvaluator-->>ConsensusEngine: Bias label and credibility score
        end
    end

    ConsensusEngine->>ConsensusEngine: Aggregate results by consensus patterns
    ConsensusEngine->>ConsensusEngine: Weight by source credibility and bias diversity
    ConsensusEngine->>ConsensusEngine: Determine verification status and confidence

    alt Strong consensus (80%+ agreement)
        ConsensusEngine->>ConsensusEngine: Mark as "Verified" with high confidence
    else Moderate consensus (60-79% agreement)
        ConsensusEngine->>ConsensusEngine: Mark as "Likely" with medium confidence
    else Weak/conflicting consensus (<60% agreement)
        ConsensusEngine->>ConsensusEngine: Mark as "Uncertain" with disclaimers
    else Insufficient reliable sources
        ConsensusEngine->>ConsensusEngine: Mark as "Insufficient Data"
    end
```

## Database Schema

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

## Frontend Architecture

The Chrome extension frontend uses vanilla TypeScript with modern web APIs to create a lightweight, performant fact-checking interface that operates seamlessly across websites.

### Component Architecture

#### Component Organization
```
apps/extension/src/
├── components/           # Reusable UI components
│   ├── FloatingCard/    # Main verification display
│   │   ├── index.ts
│   │   ├── CardHeader.ts
│   │   ├── VerificationResults.ts
│   │   ├── SourcesList.ts
│   │   └── styles.css
│   ├── LoadingSpinner/  # Progress indicators
│   └── ErrorDisplay/    # Error state components
├── content-scripts/     # Page injection logic
│   ├── text-selection.ts
│   ├── context-menu.ts
│   └── dom-utils.ts
├── background/          # Extension background script
│   ├── service-worker.ts
│   ├── api-client.ts
│   └── message-handler.ts
├── popup/              # Extension popup UI (optional)
├── shared/             # Shared utilities
│   ├── types.ts        # Extension-specific types
│   ├── constants.ts
│   └── utils.ts
└── styles/             # Global styles
    ├── globals.css
    └── tailwind.css
```

#### Component Template
```typescript
// FloatingCard component example
export class FloatingCard {
  private element: HTMLElement;
  private isVisible: boolean = false;
  private position: { x: number; y: number } = { x: 0, y: 0 };

  constructor() {
    this.element = this.createCardElement();
    this.attachEventListeners();
    this.injectStyles();
  }

  public show(data: FactCheckResponse, position: { x: number; y: number }): void {
    this.updateContent(data);
    this.setPosition(position);
    this.element.style.display = 'block';
    this.isVisible = true;
  }

  public hide(): void {
    this.element.style.display = 'none';
    this.isVisible = false;
  }

  private createCardElement(): HTMLElement {
    const card = document.createElement('div');
    card.className = 'truthtab-floating-card';
    card.innerHTML = this.getCardTemplate();
    document.body.appendChild(card);
    return card;
  }

  private makeDraggable(): void {
    // Implement drag functionality using native browser APIs
  }
}
```

### State Management Architecture

#### State Structure
```typescript
// Extension state managed through Chrome APIs and custom events
interface ExtensionState {
  isActive: boolean;
  currentRequest: FactCheckRequest | null;
  userSettings: UserSettings;
  apiStatus: 'idle' | 'loading' | 'error';
}

class StateManager {
  private state: ExtensionState;
  private listeners: Map<string, Function[]> = new Map();

  public setState(updates: Partial<ExtensionState>): void {
    this.state = { ...this.state, ...updates };
    this.notifyListeners();
    // Persist settings to chrome.storage.sync
  }

  public subscribe(event: string, callback: Function): void {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, []);
    }
    this.listeners.get(event)!.push(callback);
  }
}
```

#### State Management Patterns
- **Chrome Storage API** for user preferences persistence
- **Custom Events** for component communication
- **Message Passing** between content scripts and background script
- **Reactive Updates** using observer pattern for UI synchronization

### Routing Architecture

#### Route Organization
```
Extension Routes (Single Page Context):
├── content-script-injection    # Injected into web pages
├── background-service         # Extension background context
├── popup-interface           # Optional extension popup
└── options-page             # Settings page (future)
```

#### Protected Route Pattern
```typescript
// Extension context routing using Chrome APIs
class ExtensionRouter {
  public static initializeContentScript(): void {
    if (this.isValidContext()) {
      const textSelector = new TextSelector();
      const cardManager = new FloatingCardManager();
      const apiClient = new APIClient();

      // Initialize fact-checking functionality
    }
  }

  private static isValidContext(): boolean {
    // Check if current page supports fact-checking
    return document.body &&
           !this.isRestrictedSite() &&
           this.hasTextContent();
  }
}
```

### Frontend Services Layer

#### API Client Setup
```typescript
// Centralized API communication
export class APIClient {
  private baseURL: string = 'https://truthtab-api.vercel.app';

  public async factCheck(request: FactCheckRequest): Promise<FactCheckResponse> {
    try {
      const response = await fetch(`${this.baseURL}/api/fact-check`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(request),
      });

      if (!response.ok) {
        throw new APIError(response.status, await response.text());
      }

      return await response.json() as FactCheckResponse;
    } catch (error) {
      this.handleAPIError(error);
      throw error;
    }
  }

  private handleAPIError(error: Error): void {
    // Structured error logging for debugging
    console.error('TruthTab API Error:', error);
    // Report to Vercel Analytics if needed
  }
}
```

#### Service Example
```typescript
// Text selection service
export class TextSelectionService {
  private selectedText: string = '';
  private selectionContext: SelectionContext | null = null;

  public initializeSelection(): void {
    document.addEventListener('mouseup', this.handleTextSelection.bind(this));
    document.addEventListener('contextmenu', this.handleContextMenu.bind(this));
  }

  private handleTextSelection(event: MouseEvent): void {
    const selection = window.getSelection();
    if (selection && selection.toString().length > 10) {
      this.selectedText = selection.toString();
      this.selectionContext = this.extractContext(selection);
      this.showSelectionIndicator(event);
    }
  }

  private extractContext(selection: Selection): SelectionContext {
    return {
      pageURL: window.location.href,
      pageTitle: document.title,
      surroundingText: this.getSurroundingText(selection),
      publishedDate: this.extractPublishedDate(),
    };
  }
}
```

## Backend Architecture

The backend employs Vercel Edge Functions to provide globally distributed, serverless fact verification services with TypeScript throughout the entire stack.

### Service Architecture

#### Function Organization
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

#### Function Template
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

### Authentication and Authorization

#### Auth Flow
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

#### Middleware/Guards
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

## Unified Project Structure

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

## Development Workflow

### Local Development Setup

#### Prerequisites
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

#### Initial Setup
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

#### Development Commands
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

### Environment Configuration

#### Required Environment Variables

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

## Deployment Architecture

### Deployment Strategy

**Frontend Deployment:**
- **Platform:** Chrome Web Store (extension) + GitHub Pages (landing page)
- **Build Command:** `npm run build:extension`
- **Output Directory:** `apps/extension/dist/`
- **CDN/Edge:** Chrome Web Store distribution network

**Backend Deployment:**
- **Platform:** Vercel Edge Functions
- **Build Command:** `npm run build:api`
- **Deployment Method:** Git-based continuous deployment

### CI/CD Pipeline
```yaml
# .github/workflows/ci.yml
name: CI/CD Pipeline
on:
  push:
    branches: [main, develop]
  pull_request:
    branches: [main]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '18'
          cache: 'npm'

      - run: npm ci
      - run: npm run build:shared
      - run: npm run type-check
      - run: npm run test
      - run: npm run build

  deploy-api:
    needs: test
    runs-on: ubuntu-latest
    if: github.ref == 'refs/heads/main'
    steps:
      - uses: actions/checkout@v4
      - uses: vercel/action@v1
        with:
          vercel-token: ${{ secrets.VERCEL_TOKEN }}
          vercel-org-id: ${{ secrets.VERCEL_ORG_ID }}
          vercel-project-id: ${{ secrets.VERCEL_PROJECT_ID }}

  deploy-extension:
    needs: test
    runs-on: ubuntu-latest
    if: github.ref == 'refs/heads/main'
    steps:
      - uses: actions/checkout@v4
      - run: npm ci && npm run build:extension
      - uses: chrome-extension-upload-action@v1
        with:
          app-id: ${{ secrets.CHROME_EXTENSION_ID }}
          client-id: ${{ secrets.CHROME_CLIENT_ID }}
          client-secret: ${{ secrets.CHROME_CLIENT_SECRET }}
          refresh-token: ${{ secrets.CHROME_REFRESH_TOKEN }}
          file-path: apps/extension/dist/truthtab-extension.zip
```

### Environments

| Environment | Frontend URL | Backend URL | Purpose |
|-------------|--------------|-------------|----------|
| Development | localhost:5173 | localhost:3000 | Local development |
| Staging | staging-extension-build | truthtab-staging.vercel.app | Pre-production testing |
| Production | Chrome Web Store | truthtab-api.vercel.app | Live environment |

## Security and Performance

### Security Requirements

**Frontend Security:**
- CSP Headers: `default-src 'self'; connect-src https://truthtab-api.vercel.app`
- XSS Prevention: TypeScript strict mode, input sanitization, DOM purification
- Secure Storage: Chrome extension storage APIs, no localStorage for sensitive data

**Backend Security:**
- Input Validation: Zod schemas for all API endpoints
- Rate Limiting: 10 requests per minute per IP address
- CORS Policy: Restricted to chrome-extension:// origins

**Authentication Security:**
- Token Storage: No user authentication required for MVP
- Session Management: Stateless architecture, no sessions
- Password Policy: Not applicable (no user accounts)

### Performance Optimization

**Frontend Performance:**
- Bundle Size Target: <500KB total extension size
- Loading Strategy: Lazy loading of floating card components
- Caching Strategy: Chrome extension storage for user preferences only

**Backend Performance:**
- Response Time Target: <3 seconds for fact verification
- Database Optimization: Not applicable (stateless)
- Caching Strategy: No caching (real-time verification focus)

## Testing Strategy

### Testing Pyramid
```
    E2E Tests (Playwright)
   /                    \
  Integration Tests (Vitest)
 /                        \
Frontend Unit  API Unit Tests
Tests (Vitest)  (Vitest)
```

### Test Organization

#### Frontend Tests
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

#### Backend Tests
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

### Test Examples

#### Frontend Component Test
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

#### Backend API Test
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

## Coding Standards

### Critical Fullstack Rules
- **Type Sharing:** Always define types in packages/shared and import from there
- **API Calls:** Never make direct HTTP calls - use the APIClient service layer
- **Environment Variables:** Access only through config objects, never process.env directly
- **Error Handling:** All API routes must use the standard error handler
- **State Updates:** Use Chrome extension APIs for state management, avoid global variables

### Naming Conventions

| Element | Frontend | Backend | Example |
|---------|----------|---------|---------|
| Components | PascalCase | - | `FloatingCard.ts` |
| Services | PascalCase | PascalCase | `APIClient.ts`, `ClaimProcessor.ts` |
| API Routes | - | kebab-case | `/api/fact-check` |
| Types | PascalCase | PascalCase | `FactCheckRequest` |

## Error Handling Strategy

### Error Flow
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

### Error Response Format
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

### Frontend Error Handling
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

## Monitoring and Observability

### Monitoring Stack
- **Frontend Monitoring:** Chrome extension error tracking via console.error
- **Backend Monitoring:** Vercel Analytics and Functions logs
- **Error Tracking:** Structured logging with request IDs
- **Performance Monitoring:** Response time tracking in API functions

### Key Metrics
**Frontend Metrics:**
- Extension installation rate
- Fact-check request frequency
- User interaction patterns
- Error rates by browser/OS

**Backend Metrics:**
- API response times
- External API quota usage
- Error rates by endpoint
- Geographic request distribution

## Checklist Results Report

*[This section will be populated after running the architect checklist to validate architecture completeness and quality]*
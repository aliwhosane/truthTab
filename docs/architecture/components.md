# Components

Based on the architectural patterns, tech stack, and data models, TruthTab consists of several logical components spanning the Chrome extension frontend and Vercel serverless backend.

## Chrome Extension Host

**Responsibility:** Manages the Chrome extension lifecycle, user interactions, and coordinates between content scripts, background scripts, and the floating card interface.

**Key Interfaces:**
- Chrome Extension APIs (tabs, contextMenus, storage, runtime)
- DOM manipulation for text selection detection
- HTTP client for Vercel API communication

**Dependencies:** Chrome Runtime, Vercel API endpoints, Shared TypeScript types

**Technology Stack:** TypeScript, Chrome Extension Manifest V3, Vite bundler for optimized builds

## Floating Card UI Component

**Responsibility:** Renders the draggable verification interface that displays fact-check results, source information, and bias indicators without disrupting the original webpage.

**Key Interfaces:**
- Custom drag-and-drop positioning system
- Responsive card layout with collapsible sections
- Real-time loading states and error handling
- Accessibility support for keyboard navigation

**Dependencies:** Chrome Extension Host, Shared TypeScript interfaces, Tailwind CSS

**Technology Stack:** Vanilla TypeScript with Web Components, Tailwind CSS for styling, native browser APIs for positioning

## Content Script Manager

**Responsibility:** Injects into web pages to detect text selections, provide context menu integration, and facilitate communication between page content and the extension.

**Key Interfaces:**
- Text selection event listeners
- Right-click context menu triggers
- Page metadata extraction (title, URL, publication date)
- Cross-frame communication handling

**Dependencies:** Chrome Extension Host, DOM APIs, Page content analysis

**Technology Stack:** TypeScript content scripts, Chrome Extension Content Script APIs, DOM manipulation

## Claim Processing Service

**Responsibility:** Integrates with Google Gemini 2.5 Pro to analyze user-selected text, extract factual claims, and classify them by type and verification potential.

**Key Interfaces:**
- Google Gemini 2.5 Pro API integration
- Natural language processing for claim extraction
- Claim classification and confidence scoring
- Text preprocessing and optimization

**Dependencies:** Google Gemini API, Shared TypeScript types, Vercel Edge Runtime

**Technology Stack:** Vercel Edge Functions, TypeScript, Google AI SDK, structured prompt engineering

## Consensus Verification Engine

**Responsibility:** Executes multiple search queries per detected claim, analyzes results from diverse sources, and determines verification consensus based on source agreement and credibility.

**Key Interfaces:**
- Google Custom Search API integration
- Multi-query generation and execution
- Source relevance scoring and ranking
- Consensus algorithm for verification determination

**Dependencies:** Google Custom Search API, Source Bias Evaluator, Shared TypeScript types

**Technology Stack:** Vercel Edge Functions, TypeScript, Google Search API SDK, custom consensus algorithms

## Source Bias Evaluator

**Responsibility:** Assesses political bias and credibility of sources used in fact verification by integrating with established media bias frameworks and maintaining source reputation data.

**Key Interfaces:**
- AllSides Media Bias Chart integration
- Ad Fontes Media Bias Chart integration
- Domain-based bias lookup and caching
- Credibility scoring based on multiple factors

**Dependencies:** External bias databases, Domain reputation services, Shared TypeScript types

**Technology Stack:** Vercel Edge Functions, TypeScript, HTTP clients for bias framework APIs, domain analysis utilities

## API Gateway Controller

**Responsibility:** Coordinates requests between Chrome extension and serverless functions, handles error management, rate limiting, and request/response transformation.

**Key Interfaces:**
- REST API endpoint routing
- Request validation and sanitization
- Error handling and user-friendly error messages
- Performance monitoring and logging

**Dependencies:** All backend services, Shared TypeScript types, Vercel Edge Runtime

**Technology Stack:** Vercel Edge Functions, TypeScript, HTTP request handling, structured logging

## Component Diagrams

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

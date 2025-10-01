# Core Workflows

The following sequence diagrams illustrate the key system workflows that demonstrate component interactions and the complete fact-checking process from user interaction to result display.

## User-Initiated Fact Verification Workflow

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

## Error Handling and Fallback Workflow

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

## Breaking News Detection Workflow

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

## Multi-Query Consensus Analysis Workflow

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

# Data Models

Based on the PRD requirements, TruthTab operates with a stateless architecture focusing on real-time data processing. The core data models represent the fact-checking workflow without persistent storage.

## FactCheckRequest

**Purpose:** Represents user-initiated fact-checking requests containing the selected text and context information for verification processing.

**Key Attributes:**
- `selectedText: string` - User-selected text for fact verification
- `sourceUrl: string` - URL of the webpage where text was selected
- `timestamp: Date` - When the fact-check was initiated
- `requestId: string` - Unique identifier for tracking the request

### TypeScript Interface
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

### Relationships
- Triggers creation of `DetectedClaim[]` through claim processing
- Results in `FactCheckResponse` after verification

## DetectedClaim

**Purpose:** Represents individual factual claims extracted from user-selected text using Gemini 2.5 Pro, distinguishing verifiable statements from opinions.

**Key Attributes:**
- `claimText: string` - The specific factual claim identified
- `confidence: number` - AI confidence in claim detection (0-1)
- `claimType: ClaimType` - Classification of the claim category
- `extractionReason: string` - Why this was identified as a verifiable claim

### TypeScript Interface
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

### Relationships
- Derived from `FactCheckRequest.selectedText`
- Used to generate multiple `VerificationQuery[]`

## VerificationQuery

**Purpose:** Represents individual search queries generated for each detected claim to perform consensus verification across multiple sources.

**Key Attributes:**
- `queryText: string` - Formatted search query for Google Custom Search
- `queryStrategy: string` - Approach used to formulate the query
- `searchResults: SearchResult[]` - Results returned from search API
- `queryIndex: number` - Order in the consensus verification process

### TypeScript Interface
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

### Relationships
- Generated from `DetectedClaim` (3-5 queries per claim)
- Feeds into `ConsensusAnalysis` for verification

## SourceBiasInfo

**Purpose:** Contains bias evaluation and credibility assessment for sources used in fact verification, providing transparency about source political leaning.

**Key Attributes:**
- `domain: string` - Source domain for bias evaluation
- `biasLabel: BiasLabel` - Descriptive bias classification
- `credibilityScore: number` - Overall source reliability (0-1)
- `framework: string` - Bias evaluation framework used

### TypeScript Interface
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

### Relationships
- Associated with `SearchResult.domain` for each verification source
- Included in `FactCheckResponse` for user transparency

## FactCheckResponse

**Purpose:** Complete verification result returned to the Chrome extension, containing consensus analysis, source information, and bias indicators for user display.

**Key Attributes:**
- `requestId: string` - Links to original request
- `verificationStatus: VerificationStatus` - Overall consensus result
- `confidenceLevel: number` - Consensus confidence (0-1)
- `supportingSources: VerifiedSource[]` - Sources supporting the claim
- `contradictingSources: VerifiedSource[]` - Sources contradicting the claim

### TypeScript Interface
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

### Relationships
- Final result of processing `FactCheckRequest`
- Aggregates data from `VerificationQuery[]` and `SourceBiasInfo[]`
- Consumed by Chrome extension floating card UI

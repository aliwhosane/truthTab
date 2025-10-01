/**
 * Shared TypeScript types for TruthTab fact-checking system
 * Used across extension and API components
 */

export enum ClaimType {
  FACTUAL = 'factual',           // Basic factual statements
  STATISTICAL = 'statistical',   // Numbers, percentages, data
  HISTORICAL = 'historical',     // Historical events and dates
  SCIENTIFIC = 'scientific',     // Scientific facts and research
  GEOGRAPHICAL = 'geographical'  // Geographic information
}

export interface DetectedClaim {
  claimText: string;              // The specific factual claim identified
  confidence: number;             // AI confidence in claim detection (0-1)
  claimType: ClaimType;           // Classification of the claim category
  extractionReason: string;       // Why this was identified as a verifiable claim
  originalText: string;           // Context from selected text
}

export interface ClaimProcessingRequest {
  text: string;                   // Selected text to analyze
  context?: {
    sourceUrl?: string;
    title?: string;
    domain?: string;
  };
  requestId?: string;
}

export interface ClaimProcessingResponse {
  claims: DetectedClaim[];
  hasVerifiableClaims: boolean;
  processingTime: number;
  error?: ClaimProcessingError;
}

export interface ClaimProcessingError {
  type: 'quota_exceeded' | 'service_unavailable' | 'invalid_content' | 'processing_error';
  message: string;
  userMessage: string;
  retryable: boolean;
  fallbackAvailable: boolean;
}

export interface FactCheckRequest {
  text: string;
  context?: {
    sourceUrl?: string;
    title?: string;
    domain?: string;
  };
  requestId?: string;
}

export interface FactCheckResponse {
  claims: DetectedClaim[];
  hasVerifiableClaims: boolean;
  processingTime: number;
  error?: ClaimProcessingError;
}

// New types for multi-query consensus verification (Story 2.4)
export interface VerifiedClaim extends DetectedClaim {
  verification?: {
    confidence: 'high' | 'uncertain' | 'potentially_false';
    confidenceScore: number;
    supportingSources: number;
    contradictingSources: number;
    totalSources: number;
    reasoning: string;
    searchQueries: string[];
    conflictDetected: boolean;
    reliabilityScore: number;
    verificationTime: number;
    // Story 2.5: Source bias information
    sources?: VerificationSource[];
  };
}

// New types for source bias integration (Story 2.5)
export type BiasLabel = 'left-leaning' | 'center' | 'right-leaning' | 'mixed' | 'unknown';

export interface VerificationSource {
  title: string;
  url: string;
  domain: string;
  snippet: string;
  publishedDate?: string;
  bias: {
    label: BiasLabel;
    score: number; // -1 (left) to 1 (right), 0 is center
    confidence: number; // 0-1, confidence in bias assessment
  };
  credibility: {
    level: 'high' | 'medium' | 'low' | 'unknown';
    score: number; // 0-1, higher is more credible
    factors: {
      domainAuthority: number;
      sourceType: 'mainstream' | 'alternative' | 'government' | 'academic' | 'blog' | 'unknown';
      isNewsOrganization: boolean;
      hasFactCheckingPartnership: boolean;
    };
  };
  supportType: 'supporting' | 'contradicting' | 'neutral';
  relevanceScore: number;
}

export interface ConsensusFactCheckRequest {
  text: string;
  context?: {
    sourceUrl?: string;
    title?: string;
    domain?: string;
  };
  requestId?: string;
  verifyDetectedClaims?: boolean; // Whether to perform consensus verification
  timeout?: number; // Maximum verification time in milliseconds
}

export interface ConsensusFactCheckResponse {
  claims: VerifiedClaim[];
  hasVerifiableClaims: boolean;
  verificationPerformed: boolean;
  totalProcessingTime: number;
  claimDetectionTime: number;
  verificationTime: number;
  error?: ClaimProcessingError;
}
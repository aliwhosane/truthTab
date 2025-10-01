/**
 * Bias Evaluation Service for TruthTab
 * Implements Story 2.5: Source Bias Integration and Evaluation
 * Provides bias indicators and credibility assessment for news sources
 */

import { Logger, PerformanceTracker } from '../utils/logging';
import { ValidationError } from '../utils/errors';

export type BiasLabel = 'left-leaning' | 'center' | 'right-leaning' | 'mixed' | 'unknown';

export type CredibilityLevel = 'high' | 'medium' | 'low' | 'unknown';

export interface BiasEvaluation {
  domain: string;
  biasLabel: BiasLabel;
  biasScore: number; // -1 (left) to 1 (right), 0 is center
  credibilityLevel: CredibilityLevel;
  credibilityScore: number; // 0-1, higher is more credible
  factors: {
    domainAuthority: number; // 0-1 score
    publicationRecency: number; // Days since publication
    sourceType: 'mainstream' | 'alternative' | 'government' | 'academic' | 'blog' | 'unknown';
    hasFactCheckingPartnership: boolean;
    isNewsOrganization: boolean;
  };
  reasoning: string;
  confidence: number; // 0-1, confidence in the bias assessment
  lastUpdated: Date;
}

export interface BiasEvaluationRequest {
  domain: string;
  url?: string;
  publishedDate?: Date;
  title?: string;
  requestId?: string;
}

/**
 * Comprehensive media bias and credibility evaluation service
 * Based on established frameworks from AllSides, Ad Fontes Media, and MediaBiasFactCheck
 */
export class BiasEvaluationService {
  private logger: Logger;
  private biasDatabase: Map<string, BiasEvaluation>;

  constructor() {
    this.logger = new Logger('BiasEvaluationService');
    this.biasDatabase = new Map();
    this.initializeBiasDatabase();
  }

  /**
   * Evaluate bias and credibility for a given source (AC 1, 2, 4)
   */
  async evaluateSource(request: BiasEvaluationRequest): Promise<BiasEvaluation> {
    const tracker = new PerformanceTracker(this.logger, 'evaluateSource', {
      requestId: request.requestId
    });

    try {
      // Validate input
      if (!request.domain) {
        throw new ValidationError('Domain is required for bias evaluation');
      }

      const normalizedDomain = this.normalizeDomain(request.domain);

      this.logger.debug('Evaluating source bias', {
        requestId: request.requestId,
        domain: normalizedDomain,
        hasUrl: !!request.url,
        hasPublishedDate: !!request.publishedDate
      });

      // Check if we have the source in our database
      let evaluation = this.biasDatabase.get(normalizedDomain);

      if (evaluation) {
        // Update with current factors if additional info provided
        evaluation = this.updateEvaluationWithContext(evaluation, request);
        this.logger.debug('Found cached bias evaluation', {
          requestId: request.requestId,
          domain: normalizedDomain,
          biasLabel: evaluation.biasLabel,
          credibilityLevel: evaluation.credibilityLevel
        });
      } else {
        // Create new evaluation using heuristics
        evaluation = this.createHeuristicEvaluation(normalizedDomain, request);

        // Cache the evaluation
        this.biasDatabase.set(normalizedDomain, evaluation);

        this.logger.info('Created new bias evaluation', {
          requestId: request.requestId,
          domain: normalizedDomain,
          biasLabel: evaluation.biasLabel,
          credibilityLevel: evaluation.credibilityLevel,
          confidence: evaluation.confidence
        });
      }

      const processingTime = tracker.end();
      this.logger.debug('Bias evaluation completed', {
        requestId: request.requestId,
        processingTime
      });

      return evaluation;

    } catch (error) {
      const processingTime = tracker.end();

      this.logger.error('Bias evaluation failed', {
        requestId: request.requestId,
        domain: request.domain,
        error: error instanceof Error ? error.message : String(error),
        processingTime
      });

      // Return unknown evaluation as fallback
      return this.createUnknownEvaluation(request.domain, request);
    }
  }

  /**
   * Batch evaluate multiple sources for efficiency
   */
  async evaluateSourcesBatch(requests: BiasEvaluationRequest[]): Promise<BiasEvaluation[]> {
    const tracker = new PerformanceTracker(this.logger, 'evaluateSourcesBatch');

    try {
      this.logger.info('Starting batch bias evaluation', {
        sourceCount: requests.length
      });

      const evaluationPromises = requests.map(request =>
        this.evaluateSource(request).catch(error => {
          this.logger.warn('Individual source evaluation failed in batch', {
            domain: request.domain,
            error: error instanceof Error ? error.message : String(error)
          });
          return this.createUnknownEvaluation(request.domain, request);
        })
      );

      const evaluations = await Promise.all(evaluationPromises);
      const processingTime = tracker.end();

      this.logger.info('Batch bias evaluation completed', {
        sourceCount: requests.length,
        processingTime
      });

      return evaluations;

    } catch (error) {
      const processingTime = tracker.end();

      this.logger.error('Batch bias evaluation failed', {
        sourceCount: requests.length,
        error: error instanceof Error ? error.message : String(error),
        processingTime
      });

      throw error;
    }
  }

  /**
   * Initialize bias database with known sources (AC 1)
   * Based on data from AllSides, Ad Fontes Media, and MediaBiasFactCheck
   */
  private initializeBiasDatabase(): void {
    // Left-leaning sources
    const leftLeaningSources = [
      { domain: 'cnn.com', credibility: 'medium', confidence: 0.9 },
      { domain: 'msnbc.com', credibility: 'medium', confidence: 0.95 },
      { domain: 'huffpost.com', credibility: 'medium', confidence: 0.85 },
      { domain: 'washingtonpost.com', credibility: 'high', confidence: 0.9 },
      { domain: 'nytimes.com', credibility: 'high', confidence: 0.85 },
      { domain: 'theguardian.com', credibility: 'high', confidence: 0.9 },
      { domain: 'politico.com', credibility: 'high', confidence: 0.8 },
      { domain: 'slate.com', credibility: 'medium', confidence: 0.85 },
      { domain: 'vox.com', credibility: 'medium', confidence: 0.8 },
      { domain: 'motherjones.com', credibility: 'medium', confidence: 0.9 }
    ];

    // Center sources
    const centerSources = [
      { domain: 'reuters.com', credibility: 'high', confidence: 0.95 },
      { domain: 'ap.org', credibility: 'high', confidence: 0.95 },
      { domain: 'bbc.com', credibility: 'high', confidence: 0.9 },
      { domain: 'npr.org', credibility: 'high', confidence: 0.9 },
      { domain: 'pbs.org', credibility: 'high', confidence: 0.9 },
      { domain: 'bloomberg.com', credibility: 'high', confidence: 0.85 },
      { domain: 'usatoday.com', credibility: 'medium', confidence: 0.8 },
      { domain: 'csmonitor.com', credibility: 'high', confidence: 0.9 },
      { domain: 'axios.com', credibility: 'medium', confidence: 0.8 },
      { domain: 'thehill.com', credibility: 'medium', confidence: 0.75 }
    ];

    // Right-leaning sources
    const rightLeaningSources = [
      { domain: 'foxnews.com', credibility: 'medium', confidence: 0.9 },
      { domain: 'wsj.com', credibility: 'high', confidence: 0.85 },
      { domain: 'nypost.com', credibility: 'medium', confidence: 0.8 },
      { domain: 'washingtonexaminer.com', credibility: 'medium', confidence: 0.85 },
      { domain: 'nationalreview.com', credibility: 'medium', confidence: 0.9 },
      { domain: 'reason.com', credibility: 'medium', confidence: 0.8 },
      { domain: 'dailywire.com', credibility: 'medium', confidence: 0.85 },
      { domain: 'townhall.com', credibility: 'medium', confidence: 0.8 },
      { domain: 'breitbart.com', credibility: 'low', confidence: 0.9 },
      { domain: 'newsmax.com', credibility: 'low', confidence: 0.85 }
    ];

    // Government and academic sources (typically center/high credibility)
    const governmentAcademicSources = [
      { domain: 'nih.gov', credibility: 'high', confidence: 0.95 },
      { domain: 'cdc.gov', credibility: 'high', confidence: 0.95 },
      { domain: 'who.int', credibility: 'high', confidence: 0.9 },
      { domain: 'fda.gov', credibility: 'high', confidence: 0.9 },
      { domain: 'nasa.gov', credibility: 'high', confidence: 0.95 },
      { domain: 'whitehouse.gov', credibility: 'high', confidence: 0.8 },
      { domain: 'congress.gov', credibility: 'high', confidence: 0.9 }
    ];

    // Initialize left-leaning sources
    leftLeaningSources.forEach(source => {
      this.biasDatabase.set(source.domain, this.createEvaluation(
        source.domain,
        'left-leaning',
        -0.6,
        source.credibility as CredibilityLevel,
        source.confidence,
        'mainstream'
      ));
    });

    // Initialize center sources
    centerSources.forEach(source => {
      this.biasDatabase.set(source.domain, this.createEvaluation(
        source.domain,
        'center',
        0,
        source.credibility as CredibilityLevel,
        source.confidence,
        'mainstream'
      ));
    });

    // Initialize right-leaning sources
    rightLeaningSources.forEach(source => {
      this.biasDatabase.set(source.domain, this.createEvaluation(
        source.domain,
        'right-leaning',
        0.6,
        source.credibility as CredibilityLevel,
        source.confidence,
        'mainstream'
      ));
    });

    // Initialize government/academic sources
    governmentAcademicSources.forEach(source => {
      this.biasDatabase.set(source.domain, this.createEvaluation(
        source.domain,
        'center',
        0,
        source.credibility as CredibilityLevel,
        source.confidence,
        source.domain.includes('gov') ? 'government' : 'academic'
      ));
    });

    this.logger.info('Bias database initialized', {
      totalSources: this.biasDatabase.size,
      leftLeaning: leftLeaningSources.length,
      center: centerSources.length + governmentAcademicSources.length,
      rightLeaning: rightLeaningSources.length
    });
  }

  /**
   * Create bias evaluation for a source
   */
  private createEvaluation(
    domain: string,
    biasLabel: BiasLabel,
    biasScore: number,
    credibilityLevel: CredibilityLevel,
    confidence: number,
    sourceType: BiasEvaluation['factors']['sourceType']
  ): BiasEvaluation {
    const credibilityScoreMap = { high: 0.9, medium: 0.7, low: 0.3, unknown: 0.5 };

    return {
      domain,
      biasLabel,
      biasScore,
      credibilityLevel,
      credibilityScore: credibilityScoreMap[credibilityLevel],
      factors: {
        domainAuthority: this.calculateDomainAuthority(domain),
        publicationRecency: 0, // Will be updated when publication date is provided
        sourceType,
        hasFactCheckingPartnership: this.hasFactCheckingPartnership(domain),
        isNewsOrganization: this.isNewsOrganization(domain)
      },
      reasoning: this.generateReasoning(biasLabel, credibilityLevel, sourceType),
      confidence,
      lastUpdated: new Date()
    };
  }

  /**
   * Create heuristic evaluation for unknown sources (AC 4, 6)
   */
  private createHeuristicEvaluation(domain: string, request: BiasEvaluationRequest): BiasEvaluation {
    const sourceType = this.determineSourceType(domain);
    const domainAuthority = this.calculateDomainAuthority(domain);
    const isNewsOrg = this.isNewsOrganization(domain);

    // Use heuristics to determine bias and credibility
    let biasLabel: BiasLabel = 'unknown';
    let biasScore = 0;
    let credibilityLevel: CredibilityLevel = 'unknown';
    let confidence = 0.3; // Lower confidence for heuristic evaluations

    // Apply heuristics based on domain patterns
    if (sourceType === 'government' || sourceType === 'academic') {
      biasLabel = 'center';
      credibilityLevel = 'high';
      confidence = 0.8;
    } else if (isNewsOrg && domainAuthority > 0.7) {
      biasLabel = 'center';
      credibilityLevel = 'medium';
      confidence = 0.6;
    } else if (sourceType === 'blog' || sourceType === 'alternative') {
      credibilityLevel = 'low';
      confidence = 0.4;
    }

    // Determine credibility score
    const credibilityScoreMap = { high: 0.8, medium: 0.6, low: 0.3, unknown: 0.4 };
    const credibilityScore = credibilityScoreMap[credibilityLevel];

    return {
      domain,
      biasLabel,
      biasScore,
      credibilityLevel,
      credibilityScore,
      factors: {
        domainAuthority,
        publicationRecency: request.publishedDate ?
          Math.floor((Date.now() - request.publishedDate.getTime()) / (1000 * 60 * 60 * 24)) : 0,
        sourceType,
        hasFactCheckingPartnership: this.hasFactCheckingPartnership(domain),
        isNewsOrganization: isNewsOrg
      },
      reasoning: `Heuristic evaluation for ${domain}. ${this.generateReasoning(biasLabel, credibilityLevel, sourceType)}`,
      confidence,
      lastUpdated: new Date()
    };
  }

  /**
   * Create unknown evaluation as fallback (AC 4)
   */
  private createUnknownEvaluation(domain: string, request: BiasEvaluationRequest): BiasEvaluation {
    return {
      domain: this.normalizeDomain(domain),
      biasLabel: 'unknown',
      biasScore: 0,
      credibilityLevel: 'unknown',
      credibilityScore: 0.5,
      factors: {
        domainAuthority: 0.5,
        publicationRecency: request.publishedDate ?
          Math.floor((Date.now() - request.publishedDate.getTime()) / (1000 * 60 * 60 * 24)) : 0,
        sourceType: 'unknown',
        hasFactCheckingPartnership: false,
        isNewsOrganization: false
      },
      reasoning: 'Source not found in bias databases. Bias and credibility assessment unavailable.',
      confidence: 0.1,
      lastUpdated: new Date()
    };
  }

  /**
   * Update evaluation with additional context (AC 5)
   */
  private updateEvaluationWithContext(
    evaluation: BiasEvaluation,
    request: BiasEvaluationRequest
  ): BiasEvaluation {
    const updatedFactors = { ...evaluation.factors };

    // Update publication recency if date provided
    if (request.publishedDate) {
      updatedFactors.publicationRecency = Math.floor(
        (Date.now() - request.publishedDate.getTime()) / (1000 * 60 * 60 * 24)
      );
    }

    // Adjust credibility score based on publication recency
    let credibilityAdjustment = 0;
    if (updatedFactors.publicationRecency > 365) {
      credibilityAdjustment = -0.1; // Slightly lower credibility for very old articles
    } else if (updatedFactors.publicationRecency < 7) {
      credibilityAdjustment = 0.05; // Slight boost for recent articles
    }

    return {
      ...evaluation,
      factors: updatedFactors,
      credibilityScore: Math.max(0, Math.min(1, evaluation.credibilityScore + credibilityAdjustment)),
      lastUpdated: new Date()
    };
  }

  /**
   * Normalize domain for consistent lookup
   */
  private normalizeDomain(domain: string): string {
    return domain.toLowerCase()
      .replace(/^(https?:\/\/)?(www\.)?/, '') // Remove protocol and www
      .replace(/\/.*$/, ''); // Remove path
  }

  /**
   * Calculate domain authority score (AC 5)
   */
  private calculateDomainAuthority(domain: string): number {
    const normalizedDomain = this.normalizeDomain(domain);

    // High authority domains
    const highAuthority = [
      'reuters.com', 'ap.org', 'bbc.com', 'nytimes.com', 'washingtonpost.com',
      'wsj.com', 'bloomberg.com', 'npr.org', 'pbs.org', 'theguardian.com'
    ];

    // Medium authority domains
    const mediumAuthority = [
      'cnn.com', 'foxnews.com', 'usatoday.com', 'politico.com', 'thehill.com',
      'axios.com', 'vox.com', 'slate.com', 'nationalreview.com'
    ];

    if (normalizedDomain.includes('.gov') || normalizedDomain.includes('.edu')) {
      return 0.95; // Government and academic domains have high authority
    }

    if (highAuthority.some(domain => normalizedDomain.includes(domain))) {
      return 0.9;
    }

    if (mediumAuthority.some(domain => normalizedDomain.includes(domain))) {
      return 0.7;
    }

    // Heuristic based on domain characteristics
    if (normalizedDomain.includes('news') || normalizedDomain.includes('times') ||
        normalizedDomain.includes('post') || normalizedDomain.includes('herald')) {
      return 0.6;
    }

    return 0.4; // Default for unknown domains
  }

  /**
   * Determine source type (AC 6)
   */
  private determineSourceType(domain: string): BiasEvaluation['factors']['sourceType'] {
    const normalizedDomain = this.normalizeDomain(domain);

    if (normalizedDomain.includes('.gov')) return 'government';
    if (normalizedDomain.includes('.edu')) return 'academic';

    const newsKeywords = ['news', 'times', 'post', 'herald', 'tribune', 'journal', 'gazette'];
    const isNewsLike = newsKeywords.some(keyword => normalizedDomain.includes(keyword));

    const mainsteamDomains = [
      'reuters.com', 'ap.org', 'bbc.com', 'nytimes.com', 'washingtonpost.com',
      'wsj.com', 'cnn.com', 'foxnews.com', 'bloomberg.com', 'npr.org'
    ];

    if (mainsteamDomains.some(domain => normalizedDomain.includes(domain))) {
      return 'mainstream';
    }

    if (isNewsLike) return 'alternative';

    const blogKeywords = ['blog', 'wordpress', 'medium', 'substack'];
    if (blogKeywords.some(keyword => normalizedDomain.includes(keyword))) {
      return 'blog';
    }

    return 'unknown';
  }

  /**
   * Check if domain has fact-checking partnerships
   */
  private hasFactCheckingPartnership(domain: string): boolean {
    const factCheckPartners = [
      'reuters.com', 'ap.org', 'washingtonpost.com', 'usatoday.com',
      'politico.com', 'bloomberg.com', 'axios.com'
    ];

    return factCheckPartners.some(partner =>
      this.normalizeDomain(domain).includes(partner)
    );
  }

  /**
   * Check if domain is a news organization
   */
  private isNewsOrganization(domain: string): boolean {
    const normalizedDomain = this.normalizeDomain(domain);

    const newsKeywords = [
      'news', 'times', 'post', 'herald', 'tribune', 'journal', 'gazette',
      'cnn', 'bbc', 'reuters', 'bloomberg', 'npr', 'pbs'
    ];

    return newsKeywords.some(keyword => normalizedDomain.includes(keyword));
  }

  /**
   * Generate reasoning for bias assessment (AC 3)
   */
  private generateReasoning(
    biasLabel: BiasLabel,
    credibilityLevel: CredibilityLevel,
    sourceType: BiasEvaluation['factors']['sourceType']
  ): string {
    const biasExplanation = {
      'left-leaning': 'Source tends to present news with a liberal perspective',
      'center': 'Source provides balanced reporting with minimal partisan bias',
      'right-leaning': 'Source tends to present news with a conservative perspective',
      'mixed': 'Source shows varying degrees of bias depending on topic or author',
      'unknown': 'Insufficient data to determine bias orientation'
    };

    const credibilityExplanation = {
      'high': 'Source has strong journalistic standards and factual accuracy',
      'medium': 'Source generally reliable but may have some accuracy issues',
      'low': 'Source has poor factual reporting or lacks editorial standards',
      'unknown': 'Credibility assessment unavailable'
    };

    const typeContext = {
      'mainstream': 'Established news organization',
      'alternative': 'Independent or alternative media outlet',
      'government': 'Official government source',
      'academic': 'Academic or research institution',
      'blog': 'Blog or opinion platform',
      'unknown': 'Source type unclear'
    };

    return `${typeContext[sourceType]}. ${biasExplanation[biasLabel]}. ${credibilityExplanation[credibilityLevel]}.`;
  }

  /**
   * Get statistics about the bias database
   */
  getBiasStatistics(): {
    totalSources: number;
    byBias: Record<BiasLabel, number>;
    byCredibility: Record<CredibilityLevel, number>;
    bySourceType: Record<string, number>;
  } {
    const stats = {
      totalSources: this.biasDatabase.size,
      byBias: { 'left-leaning': 0, 'center': 0, 'right-leaning': 0, 'mixed': 0, 'unknown': 0 },
      byCredibility: { 'high': 0, 'medium': 0, 'low': 0, 'unknown': 0 },
      bySourceType: {}
    };

    for (const evaluation of this.biasDatabase.values()) {
      stats.byBias[evaluation.biasLabel]++;
      stats.byCredibility[evaluation.credibilityLevel]++;

      const sourceType = evaluation.factors.sourceType;
      stats.bySourceType[sourceType] = (stats.bySourceType[sourceType] || 0) + 1;
    }

    return stats;
  }

  /**
   * Health check for the bias evaluation service
   */
  async healthCheck(): Promise<{ status: 'healthy' | 'unhealthy'; details: string }> {
    try {
      const stats = this.getBiasStatistics();

      if (stats.totalSources > 0) {
        return {
          status: 'healthy',
          details: `BiasEvaluationService operational with ${stats.totalSources} sources in database`
        };
      } else {
        return {
          status: 'unhealthy',
          details: 'Bias database is empty'
        };
      }
    } catch (error) {
      return {
        status: 'unhealthy',
        details: `Health check failed: ${error instanceof Error ? error.message : 'Unknown error'}`
      };
    }
  }
}
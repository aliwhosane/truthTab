/**
 * Request validation utilities for TruthTab API
 * Provides validation for API requests and environment variables
 */

import { ValidationError } from './errors';

export interface ValidationResult {
  isValid: boolean;
  errors: string[];
}

export interface FactCheckRequest {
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

export class RequestValidator {
  /**
   * Validate fact-check request payload
   */
  static validateFactCheckRequest(body: any): FactCheckRequest {
    const errors: string[] = [];

    // Validate required fields
    if (!body.selectedText || typeof body.selectedText !== 'string') {
      errors.push('selectedText is required and must be a string');
    } else if (body.selectedText.trim().length < 10) {
      errors.push('selectedText must be at least 10 characters long');
    } else if (body.selectedText.length > 5000) {
      errors.push('selectedText must be less than 5000 characters');
    }

    if (!body.sourceUrl || typeof body.sourceUrl !== 'string') {
      errors.push('sourceUrl is required and must be a string');
    } else if (!this.isValidUrl(body.sourceUrl)) {
      errors.push('sourceUrl must be a valid URL');
    }

    if (!body.requestId || typeof body.requestId !== 'string') {
      errors.push('requestId is required and must be a string');
    }

    // Validate optional timestamp
    let timestamp: Date;
    if (body.timestamp) {
      timestamp = new Date(body.timestamp);
      if (isNaN(timestamp.getTime())) {
        errors.push('timestamp must be a valid date');
      }
    } else {
      timestamp = new Date();
    }

    // Validate optional page context
    if (body.pageContext) {
      if (typeof body.pageContext !== 'object') {
        errors.push('pageContext must be an object');
      } else {
        if (body.pageContext.title && typeof body.pageContext.title !== 'string') {
          errors.push('pageContext.title must be a string');
        }

        if (body.pageContext.domain && typeof body.pageContext.domain !== 'string') {
          errors.push('pageContext.domain must be a string');
        }

        if (body.pageContext.publishedDate) {
          const publishedDate = new Date(body.pageContext.publishedDate);
          if (isNaN(publishedDate.getTime())) {
            errors.push('pageContext.publishedDate must be a valid date');
          }
        }
      }
    }

    if (errors.length > 0) {
      throw new ValidationError(`Validation failed: ${errors.join(', ')}`, { errors });
    }

    return {
      selectedText: body.selectedText.trim(),
      sourceUrl: body.sourceUrl,
      timestamp,
      requestId: body.requestId,
      pageContext: body.pageContext ? {
        title: body.pageContext.title || '',
        domain: body.pageContext.domain || this.extractDomain(body.sourceUrl),
        publishedDate: body.pageContext.publishedDate ? new Date(body.pageContext.publishedDate) : undefined
      } : undefined
    };
  }

  /**
   * Validate URL format
   */
  private static isValidUrl(url: string): boolean {
    try {
      const urlObj = new URL(url);
      return urlObj.protocol === 'http:' || urlObj.protocol === 'https:';
    } catch {
      return false;
    }
  }

  /**
   * Extract domain from URL
   */
  private static extractDomain(url: string): string {
    try {
      return new URL(url).hostname;
    } catch {
      return '';
    }
  }

  /**
   * Validate API key format
   */
  static validateApiKey(apiKey: string, keyType: 'gemini' | 'search'): boolean {
    if (!apiKey || typeof apiKey !== 'string') {
      return false;
    }

    // Basic format validation for Google API keys
    if (keyType === 'gemini') {
      // Gemini API keys typically start with certain patterns
      return apiKey.length >= 30 && /^[A-Za-z0-9_-]+$/.test(apiKey);
    }

    if (keyType === 'search') {
      // Google Custom Search API keys
      return apiKey.length >= 30 && /^[A-Za-z0-9_-]+$/.test(apiKey);
    }

    return false;
  }

  /**
   * Validate search engine ID format
   */
  static validateSearchEngineId(engineId: string): boolean {
    if (!engineId || typeof engineId !== 'string') {
      return false;
    }

    // Google Custom Search Engine IDs have specific format
    return /^[a-f0-9]{10,50}$/.test(engineId) || /^[a-f0-9]{10,50}:[a-z0-9]+$/.test(engineId);
  }

  /**
   * Sanitize text input for API requests
   */
  static sanitizeText(text: string): string {
    return text
      .trim()
      .replace(/\s+/g, ' ') // Normalize whitespace
      .replace(/[\x00-\x1F\x7F]/g, '') // Remove control characters
      .substring(0, 5000); // Limit length
  }

  /**
   * Validate query string for search APIs
   */
  static validateSearchQuery(query: string): boolean {
    if (!query || typeof query !== 'string') {
      return false;
    }

    const trimmed = query.trim();
    return trimmed.length >= 3 && trimmed.length <= 1000;
  }
}

/**
 * Environment variable validation
 */
export class EnvironmentValidator {
  /**
   * Validate all required environment variables
   */
  static validateEnvironment(): ValidationResult {
    const errors: string[] = [];

    // Check for required environment variables
    const requiredVars = {
      GOOGLE_GEMINI_API_KEY: 'Google Gemini API key',
      GOOGLE_SEARCH_API_KEY: 'Google Search API key',
      GOOGLE_SEARCH_ENGINE_ID: 'Google Search Engine ID'
    };

    for (const [envVar, description] of Object.entries(requiredVars)) {
      const value = process.env[envVar];
      if (!value) {
        errors.push(`${description} (${envVar}) is required but not set`);
        continue;
      }

      // Validate API key formats
      if (envVar === 'GOOGLE_GEMINI_API_KEY') {
        if (!RequestValidator.validateApiKey(value, 'gemini')) {
          errors.push(`${description} has invalid format`);
        }
      }

      if (envVar === 'GOOGLE_SEARCH_API_KEY') {
        if (!RequestValidator.validateApiKey(value, 'search')) {
          errors.push(`${description} has invalid format`);
        }
      }

      if (envVar === 'GOOGLE_SEARCH_ENGINE_ID') {
        if (!RequestValidator.validateSearchEngineId(value)) {
          errors.push(`${description} has invalid format`);
        }
      }
    }

    // Validate optional environment variables
    const nodeEnv = process.env.NODE_ENV;
    if (nodeEnv && !['development', 'production', 'test'].includes(nodeEnv)) {
      errors.push('NODE_ENV must be one of: development, production, test');
    }

    const logLevel = process.env.LOG_LEVEL;
    if (logLevel && !['DEBUG', 'INFO', 'WARN', 'ERROR'].includes(logLevel.toUpperCase())) {
      errors.push('LOG_LEVEL must be one of: DEBUG, INFO, WARN, ERROR');
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  /**
   * Get validated environment configuration
   */
  static getConfig(): {
    geminiApiKey: string;
    searchApiKey: string;
    searchEngineId: string;
    nodeEnv: string;
    logLevel: string;
  } {
    const validation = this.validateEnvironment();
    if (!validation.isValid) {
      throw new ValidationError(
        `Environment validation failed: ${validation.errors.join(', ')}`,
        { errors: validation.errors }
      );
    }

    return {
      geminiApiKey: process.env.GOOGLE_GEMINI_API_KEY!,
      searchApiKey: process.env.GOOGLE_SEARCH_API_KEY!,
      searchEngineId: process.env.GOOGLE_SEARCH_ENGINE_ID!,
      nodeEnv: process.env.NODE_ENV || 'development',
      logLevel: process.env.LOG_LEVEL || 'INFO'
    };
  }
}
/**
 * Text Encoding and Internationalization Handler
 * Handles multiple character encodings, language detection, and text normalization
 */

import { Logger } from '@/shared/logger';

interface EncodingDetectionResult {
  encoding: string;
  confidence: number;
  language?: string;
  direction: 'ltr' | 'rtl';
  script?: string;
}

interface TextNormalizationOptions {
  normalizeWhitespace: boolean;
  removeInvisibleChars: boolean;
  handleRTL: boolean;
  preserveFormatting: boolean;
}

interface InternationalizationConfig {
  supportedEncodings: string[];
  fallbackEncoding: string;
  autoDetectLanguage: boolean;
  rtlLanguages: string[];
  complexScripts: string[];
}

export class TextEncodingHandler {
  private logger: Logger;
  private config: InternationalizationConfig;
  private decoder: TextDecoder | null = null;
  private encoder: TextEncoder;

  // Common character encoding patterns
  private readonly ENCODING_PATTERNS = {
    'UTF-8': [
      /[\u{1F600}-\u{1F64F}]/u, // Emoticons
      /[\u{1F300}-\u{1F5FF}]/u, // Misc Symbols
      /[\u{1F680}-\u{1F6FF}]/u, // Transport
      /[\u{2600}-\u{26FF}]/u,   // Misc symbols
    ],
    'UTF-16': [
      /[\uD800-\uDBFF][\uDC00-\uDFFF]/g, // Surrogate pairs
    ],
    'ISO-8859-1': [
      /[\u00A0-\u00FF]/g, // Latin-1 supplement
    ],
    'Windows-1252': [
      /[\u0080-\u009F]/g, // Windows-1252 specific chars
    ]
  };

  // Language detection patterns
  private readonly LANGUAGE_PATTERNS = {
    'ar': /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/g, // Arabic
    'he': /[\u0590-\u05FF]/g, // Hebrew
    'zh': /[\u4E00-\u9FFF\u3400-\u4DBF]/g, // Chinese
    'ja': /[\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FAF]/g, // Japanese
    'ko': /[\uAC00-\uD7AF\u1100-\u11FF\u3130-\u318F]/g, // Korean
    'th': /[\u0E00-\u0E7F]/g, // Thai
    'hi': /[\u0900-\u097F]/g, // Hindi/Devanagari
    'ta': /[\u0B80-\u0BFF]/g, // Tamil
    'te': /[\u0C00-\u0C7F]/g, // Telugu
    'bn': /[\u0980-\u09FF]/g, // Bengali
    'ml': /[\u0D00-\u0D7F]/g, // Malayalam
    'kn': /[\u0C80-\u0CFF]/g, // Kannada
    'gu': /[\u0A80-\u0AFF]/g, // Gujarati
    'pa': /[\u0A00-\u0A7F]/g, // Punjabi
    'or': /[\u0B00-\u0B7F]/g, // Oriya
    'as': /[\u0980-\u09FF]/g, // Assamese
    'ru': /[\u0400-\u04FF]/g, // Cyrillic
    'el': /[\u0370-\u03FF]/g, // Greek
    'hy': /[\u0530-\u058F]/g, // Armenian
    'ka': /[\u10A0-\u10FF]/g, // Georgian
    'am': /[\u1200-\u137F]/g, // Ethiopic
    'my': /[\u1000-\u109F]/g, // Myanmar
    'km': /[\u1780-\u17FF]/g, // Khmer
    'lo': /[\u0E80-\u0EFF]/g, // Lao
    'si': /[\u0D80-\u0DFF]/g, // Sinhala
    'ne': /[\u0900-\u097F]/g, // Nepali
  };

  // RTL languages
  private readonly RTL_LANGUAGES = [
    'ar', 'he', 'fa', 'ur', 'yi', 'ji', 'iw', 'ku', 'ps'
  ];

  constructor(config: Partial<InternationalizationConfig> = {}) {
    this.logger = new Logger('TextEncodingHandler');
    this.encoder = new TextEncoder();

    this.config = {
      supportedEncodings: ['UTF-8', 'UTF-16', 'ISO-8859-1', 'Windows-1252', 'GB2312', 'Shift_JIS'],
      fallbackEncoding: 'UTF-8',
      autoDetectLanguage: true,
      rtlLanguages: this.RTL_LANGUAGES,
      complexScripts: ['ar', 'he', 'th', 'hi', 'bn', 'ta', 'te', 'ml', 'kn', 'gu', 'pa', 'or', 'as', 'my', 'km', 'lo', 'si'],
      ...config
    };
  }

  /**
   * Detect text encoding from content
   */
  detectEncoding(content: string | Uint8Array): EncodingDetectionResult {
    try {
      const text = typeof content === 'string' ? content : this.decoder?.decode(content) || '';

      // Detect encoding based on character patterns
      const encoding = this.detectEncodingFromPatterns(text);

      // Detect language and script
      const language = this.config.autoDetectLanguage ? this.detectLanguage(text) : undefined;
      const direction = language && this.RTL_LANGUAGES.includes(language) ? 'rtl' : 'ltr';
      const script = this.detectScript(text);

      const confidence = this.calculateEncodingConfidence(text, encoding);

      return {
        encoding,
        confidence,
        language,
        direction,
        script
      };
    } catch (error) {
      this.logger.error('Failed to detect encoding:', error);
      return {
        encoding: this.config.fallbackEncoding,
        confidence: 0.1,
        direction: 'ltr'
      };
    }
  }

  /**
   * Normalize text content for consistent processing
   */
  normalizeText(text: string, options: Partial<TextNormalizationOptions> = {}): string {
    const opts: TextNormalizationOptions = {
      normalizeWhitespace: true,
      removeInvisibleChars: true,
      handleRTL: true,
      preserveFormatting: false,
      ...options
    };

    try {
      let normalized = text;

      // Unicode normalization
      normalized = normalized.normalize('NFC');

      // Remove invisible characters
      if (opts.removeInvisibleChars) {
        normalized = this.removeInvisibleCharacters(normalized);
      }

      // Normalize whitespace
      if (opts.normalizeWhitespace) {
        normalized = this.normalizeWhitespace(normalized);
      }

      // Handle RTL text
      if (opts.handleRTL) {
        normalized = this.handleRTLText(normalized);
      }

      // Preserve formatting if requested
      if (!opts.preserveFormatting) {
        normalized = this.removeExcessFormatting(normalized);
      }

      return normalized;
    } catch (error) {
      this.logger.error('Failed to normalize text:', error);
      return text; // Return original text on error
    }
  }

  /**
   * Convert text between encodings
   */
  convertEncoding(text: string, fromEncoding: string, toEncoding: string = 'UTF-8'): string {
    try {
      if (fromEncoding === toEncoding) {
        return text;
      }

      // Encode to bytes with source encoding
      const bytes = this.encodeText(text, fromEncoding);

      // Decode with target encoding
      return this.decodeText(bytes, toEncoding);
    } catch (error) {
      this.logger.error('Failed to convert encoding:', error);
      return text; // Return original text on error
    }
  }

  /**
   * Validate text encoding
   */
  validateEncoding(text: string, expectedEncoding: string): {
    isValid: boolean;
    issues: string[];
    suggestions: string[];
  } {
    const issues: string[] = [];
    const suggestions: string[] = [];

    try {
      // Check for encoding issues
      const hasInvalidChars = this.hasInvalidCharacters(text);
      if (hasInvalidChars) {
        issues.push('Contains invalid or replacement characters');
        suggestions.push('Try detecting encoding automatically');
      }

      // Check for mixed encodings
      const hasMixedEncodings = this.hasMixedEncodings(text);
      if (hasMixedEncodings) {
        issues.push('Text appears to contain mixed character encodings');
        suggestions.push('Normalize text encoding before processing');
      }

      // Check for RTL/LTR issues
      const hasDirectionIssues = this.hasDirectionIssues(text);
      if (hasDirectionIssues) {
        issues.push('Text direction handling may be incorrect');
        suggestions.push('Apply proper RTL/LTR text direction handling');
      }

      // Verify against expected encoding
      const detectedEncoding = this.detectEncoding(text);
      if (detectedEncoding.encoding !== expectedEncoding && detectedEncoding.confidence > 0.7) {
        issues.push(`Detected encoding (${detectedEncoding.encoding}) differs from expected (${expectedEncoding})`);
        suggestions.push(`Consider using ${detectedEncoding.encoding} encoding instead`);
      }

      return {
        isValid: issues.length === 0,
        issues,
        suggestions
      };
    } catch (error) {
      this.logger.error('Failed to validate encoding:', error);
      return {
        isValid: false,
        issues: ['Failed to validate encoding'],
        suggestions: ['Check text content and encoding settings']
      };
    }
  }

  /**
   * Get supported languages and their characteristics
   */
  getSupportedLanguages(): Array<{
    code: string;
    name: string;
    direction: 'ltr' | 'rtl';
    complexScript: boolean;
    encodings: string[];
  }> {
    return [
      { code: 'en', name: 'English', direction: 'ltr', complexScript: false, encodings: ['UTF-8', 'ISO-8859-1'] },
      { code: 'ar', name: 'Arabic', direction: 'rtl', complexScript: true, encodings: ['UTF-8', 'ISO-8859-6'] },
      { code: 'he', name: 'Hebrew', direction: 'rtl', complexScript: true, encodings: ['UTF-8', 'ISO-8859-8'] },
      { code: 'zh', name: 'Chinese', direction: 'ltr', complexScript: true, encodings: ['UTF-8', 'GB2312', 'Big5'] },
      { code: 'ja', name: 'Japanese', direction: 'ltr', complexScript: true, encodings: ['UTF-8', 'Shift_JIS', 'EUC-JP'] },
      { code: 'ko', name: 'Korean', direction: 'ltr', complexScript: true, encodings: ['UTF-8', 'EUC-KR'] },
      { code: 'th', name: 'Thai', direction: 'ltr', complexScript: true, encodings: ['UTF-8', 'TIS-620'] },
      { code: 'hi', name: 'Hindi', direction: 'ltr', complexScript: true, encodings: ['UTF-8'] },
      { code: 'ru', name: 'Russian', direction: 'ltr', complexScript: false, encodings: ['UTF-8', 'Windows-1251'] },
      { code: 'de', name: 'German', direction: 'ltr', complexScript: false, encodings: ['UTF-8', 'ISO-8859-1'] },
      { code: 'fr', name: 'French', direction: 'ltr', complexScript: false, encodings: ['UTF-8', 'ISO-8859-1'] },
      { code: 'es', name: 'Spanish', direction: 'ltr', complexScript: false, encodings: ['UTF-8', 'ISO-8859-1'] },
      { code: 'pt', name: 'Portuguese', direction: 'ltr', complexScript: false, encodings: ['UTF-8', 'ISO-8859-1'] },
      { code: 'it', name: 'Italian', direction: 'ltr', complexScript: false, encodings: ['UTF-8', 'ISO-8859-1'] }
    ];
  }

  // Private helper methods

  private detectEncodingFromPatterns(text: string): string {
    let bestEncoding = this.config.fallbackEncoding;
    let maxMatches = 0;

    for (const [encoding, patterns] of Object.entries(this.ENCODING_PATTERNS)) {
      let matches = 0;
      for (const pattern of patterns) {
        const found = text.match(pattern);
        matches += found ? found.length : 0;
      }

      if (matches > maxMatches) {
        maxMatches = matches;
        bestEncoding = encoding;
      }
    }

    return bestEncoding;
  }

  private detectLanguage(text: string): string | undefined {
    let bestLanguage: string | undefined;
    let maxMatches = 0;

    for (const [language, pattern] of Object.entries(this.LANGUAGE_PATTERNS)) {
      const matches = text.match(pattern);
      const matchCount = matches ? matches.length : 0;

      if (matchCount > maxMatches && matchCount > text.length * 0.1) {
        maxMatches = matchCount;
        bestLanguage = language;
      }
    }

    return bestLanguage;
  }

  private detectScript(text: string): string | undefined {
    // Detect writing script based on Unicode blocks
    if (/[\u0600-\u06FF]/.test(text)) return 'Arabic';
    if (/[\u0590-\u05FF]/.test(text)) return 'Hebrew';
    if (/[\u4E00-\u9FFF]/.test(text)) return 'Han';
    if (/[\u3040-\u309F\u30A0-\u30FF]/.test(text)) return 'Hiragana/Katakana';
    if (/[\uAC00-\uD7AF]/.test(text)) return 'Hangul';
    if (/[\u0400-\u04FF]/.test(text)) return 'Cyrillic';
    if (/[\u0370-\u03FF]/.test(text)) return 'Greek';
    if (/[\u0900-\u097F]/.test(text)) return 'Devanagari';
    if (/[\u0E00-\u0E7F]/.test(text)) return 'Thai';

    return 'Latin';
  }

  private calculateEncodingConfidence(text: string, encoding: string): number {
    try {
      // Check for replacement characters
      const replacementChars = (text.match(/\uFFFD/g) || []).length;
      if (replacementChars > 0) {
        return Math.max(0, 1 - (replacementChars / text.length) * 10);
      }

      // Check for valid character ranges
      let validChars = 0;
      for (const char of text) {
        const code = char.charCodeAt(0);
        if (code >= 32 && code <= 126) validChars++; // ASCII printable
        else if (code >= 160) validChars++; // Extended characters
      }

      return Math.min(1, validChars / text.length);
    } catch (error) {
      return 0.1;
    }
  }

  private removeInvisibleCharacters(text: string): string {
    // Remove zero-width characters and other invisible characters
    return text.replace(/[\u200B-\u200D\uFEFF\u00AD]/g, '');
  }

  private normalizeWhitespace(text: string): string {
    // Normalize various whitespace characters
    return text
      .replace(/[\u00A0\u1680\u2000-\u200A\u202F\u205F\u3000]/g, ' ') // Various spaces to regular space
      .replace(/\r\n/g, '\n') // Windows line endings
      .replace(/\r/g, '\n') // Mac line endings
      .replace(/[ \t]+/g, ' ') // Multiple spaces/tabs to single space
      .replace(/\n{3,}/g, '\n\n'); // Multiple newlines to double newline
  }

  private handleRTLText(text: string): string {
    // Add RTL/LTR marks for proper text direction handling
    const hasRTL = this.RTL_LANGUAGES.some(lang =>
      this.LANGUAGE_PATTERNS[lang as keyof typeof this.LANGUAGE_PATTERNS]?.test(text)
    );

    if (hasRTL) {
      // Add proper directional formatting
      return text.replace(/[\u0600-\u06FF\u0590-\u05FF]+/g, match =>
        `\u202E${match}\u202C` // RLE + text + PDF
      );
    }

    return text;
  }

  private removeExcessFormatting(text: string): string {
    // Remove excessive formatting characters while preserving structure
    return text
      .replace(/[\u00A0]+/g, ' ') // Non-breaking spaces
      .replace(/\u00AD/g, '') // Soft hyphens
      .trim();
  }

  private hasInvalidCharacters(text: string): boolean {
    return /\uFFFD/.test(text); // Replacement character
  }

  private hasMixedEncodings(text: string): boolean {
    // Check for signs of mixed encoding (simplified)
    const hasLatin = /[A-Za-z]/.test(text);
    const hasExtended = /[\u0080-\u00FF]/.test(text);
    const hasUnicode = /[\u0100-\uFFFF]/.test(text);

    return hasLatin && hasExtended && hasUnicode;
  }

  private hasDirectionIssues(text: string): boolean {
    // Check for potential RTL/LTR mixing issues
    const hasRTL = /[\u0590-\u05FF\u0600-\u06FF]/.test(text);
    const hasLTR = /[A-Za-z0-9]/.test(text);

    return hasRTL && hasLTR; // Mixed direction text
  }

  private encodeText(text: string, encoding: string): Uint8Array {
    if (encoding === 'UTF-8') {
      return this.encoder.encode(text);
    }

    // For other encodings, fall back to UTF-8
    // In a real implementation, you'd use appropriate encoding libraries
    return this.encoder.encode(text);
  }

  private decodeText(bytes: Uint8Array, encoding: string): string {
    try {
      this.decoder = new TextDecoder(encoding);
      return this.decoder.decode(bytes);
    } catch (error) {
      // Fall back to UTF-8
      this.decoder = new TextDecoder('utf-8');
      return this.decoder.decode(bytes);
    }
  }
}

// Export singleton instance
export const textEncodingHandler = new TextEncodingHandler();
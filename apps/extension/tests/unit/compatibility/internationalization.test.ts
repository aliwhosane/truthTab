/**
 * Unit tests for internationalization and text encoding support
 * Tests multilingual content, RTL languages, and character encoding handling
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { textEncodingHandler } from '@/utils/text-encoding-handler';
import { compatibilityTester } from '@/tests/compatibility/compatibility-tester';
import { CompatibilityTestSite } from '@/shared/types';

describe('Internationalization and Text Encoding', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('Text Encoding Detection', () => {
    it('should detect UTF-8 encoding correctly', () => {
      const text = 'Hello 世界 🌍 مرحبا שלום';
      const result = textEncodingHandler.detectEncoding(text);

      expect(result.encoding).toBe('UTF-8');
      expect(result.confidence).toBeGreaterThan(0.8);
    });

    it('should detect language from text', () => {
      const arabicText = 'مرحبا بك في هذا الموقع الإخباري';
      const result = textEncodingHandler.detectEncoding(arabicText);

      expect(result.language).toBe('ar');
      expect(result.direction).toBe('rtl');
    });

    it('should detect Hebrew correctly', () => {
      const hebrewText = 'שלום וברכה לכל המשפחה';
      const result = textEncodingHandler.detectEncoding(hebrewText);

      expect(result.language).toBe('he');
      expect(result.direction).toBe('rtl');
    });

    it('should detect Chinese correctly', () => {
      const chineseText = '这是一个中文新闻网站的测试文章';
      const result = textEncodingHandler.detectEncoding(chineseText);

      expect(result.language).toBe('zh');
      expect(result.direction).toBe('ltr');
    });

    it('should detect Japanese correctly', () => {
      const japaneseText = 'これは日本のニュースサイトのテスト記事です';
      const result = textEncodingHandler.detectEncoding(japaneseText);

      expect(result.language).toBe('ja');
      expect(result.direction).toBe('ltr');
    });

    it('should detect Korean correctly', () => {
      const koreanText = '이것은 한국 뉴스 사이트의 테스트 기사입니다';
      const result = textEncodingHandler.detectEncoding(koreanText);

      expect(result.language).toBe('ko');
      expect(result.direction).toBe('ltr');
    });

    it('should detect Thai correctly', () => {
      const thaiText = 'นี่คือบทความทดสอบของเว็บไซต์ข่าวไทย';
      const result = textEncodingHandler.detectEncoding(thaiText);

      expect(result.language).toBe('th');
      expect(result.direction).toBe('ltr');
    });

    it('should detect Hindi correctly', () => {
      const hindiText = 'यह एक हिंदी समाचार वेबसाइट का परीक्षण लेख है';
      const result = textEncodingHandler.detectEncoding(hindiText);

      expect(result.language).toBe('hi');
      expect(result.direction).toBe('ltr');
    });
  });

  describe('Text Normalization', () => {
    it('should normalize whitespace correctly', () => {
      const text = 'This  is\t\ta   test\n\n\nwith   extra\u00A0spaces';
      const normalized = textEncodingHandler.normalizeText(text);

      expect(normalized).not.toContain('  '); // No double spaces
      expect(normalized).not.toContain('\t\t'); // No double tabs
      expect(normalized).not.toContain('\n\n\n'); // No triple newlines
    });

    it('should remove invisible characters', () => {
      const text = 'Test\u200Bwith\uFEFFzero\u00ADwidth\u200Dchars';
      const normalized = textEncodingHandler.normalizeText(text);

      expect(normalized).toBe('Testwithzerowithchars');
    });

    it('should handle RTL text properly', () => {
      const rtlText = 'Hello مرحبا World';
      const normalized = textEncodingHandler.normalizeText(rtlText, { handleRTL: true });

      expect(normalized).toContain('مرحبا');
      expect(normalized.length).toBeGreaterThan(rtlText.length); // Should contain RTL marks
    });

    it('should preserve formatting when requested', () => {
      const formattedText = 'This\n\nis\ta\nformatted\ttext';
      const preserved = textEncodingHandler.normalizeText(formattedText, {
        preserveFormatting: true,
        normalizeWhitespace: false
      });

      expect(preserved).toContain('\n\n');
      expect(preserved).toContain('\t');
    });
  });

  describe('Encoding Validation', () => {
    it('should validate correct UTF-8 text', () => {
      const text = 'Valid UTF-8 text with émojis 🎉 and ünïcödé';
      const validation = textEncodingHandler.validateEncoding(text, 'UTF-8');

      expect(validation.isValid).toBe(true);
      expect(validation.issues).toHaveLength(0);
    });

    it('should detect invalid characters', () => {
      const textWithReplacements = 'Text with replacement char: \uFFFD';
      const validation = textEncodingHandler.validateEncoding(textWithReplacements, 'UTF-8');

      expect(validation.isValid).toBe(false);
      expect(validation.issues).toContain('Contains invalid or replacement characters');
    });

    it('should detect mixed encodings', () => {
      const mixedText = 'Normal text åæø some extended chars àáâã and unicode 世界';
      const validation = textEncodingHandler.validateEncoding(mixedText, 'ISO-8859-1');

      expect(validation.suggestions).toContain('Normalize text encoding before processing');
    });

    it('should provide encoding suggestions', () => {
      const utf8Text = 'This is clearly UTF-8 🌍';
      const validation = textEncodingHandler.validateEncoding(utf8Text, 'ISO-8859-1');

      expect(validation.suggestions.length).toBeGreaterThan(0);
    });
  });

  describe('Supported Languages', () => {
    it('should return comprehensive language list', () => {
      const languages = textEncodingHandler.getSupportedLanguages();

      expect(languages.length).toBeGreaterThan(10);
      expect(languages.find(lang => lang.code === 'ar')?.direction).toBe('rtl');
      expect(languages.find(lang => lang.code === 'he')?.direction).toBe('rtl');
      expect(languages.find(lang => lang.code === 'zh')?.complexScript).toBe(true);
      expect(languages.find(lang => lang.code === 'en')?.complexScript).toBe(false);
    });

    it('should include proper encoding information', () => {
      const languages = textEncodingHandler.getSupportedLanguages();
      const arabic = languages.find(lang => lang.code === 'ar');

      expect(arabic).toBeDefined();
      expect(arabic?.encodings).toContain('UTF-8');
      expect(arabic?.complexScript).toBe(true);
    });
  });

  describe('Arabic Language Testing', () => {
    it('should handle Arabic news sites', async () => {
      const arabicSite: CompatibilityTestSite = {
        domain: 'aljazeera.com',
        url: 'https://www.aljazeera.com/news/2024/1/15/test-article',
        name: 'Al Jazeera Arabic',
        type: 'news',
        expectedSelectors: ['.article-body', '.wysiwyg'],
        spa: false,
        csp: 'moderate',
        paywall: false,
        encoding: 'utf-8',
        language: 'ar'
      };

      const result = await compatibilityTester.testSite(arabicSite);
      expect(result).toBeDefined();
      expect(result.site.language).toBe('ar');
    });

    it('should handle Arabic text selection', () => {
      const arabicText = 'هذا نص عربي للاختبار والتحقق من دعم اللغة العربية';
      const detection = textEncodingHandler.detectEncoding(arabicText);

      expect(detection.language).toBe('ar');
      expect(detection.direction).toBe('rtl');
    });
  });

  describe('Hebrew Language Testing', () => {
    it('should handle Hebrew news sites', async () => {
      const hebrewSite: CompatibilityTestSite = {
        domain: 'haaretz.co.il',
        url: 'https://www.haaretz.co.il/news/test-article-1.12345',
        name: 'Haaretz',
        type: 'news',
        expectedSelectors: ['.article-body', '.text'],
        spa: false,
        csp: 'moderate',
        paywall: true,
        encoding: 'utf-8',
        language: 'he'
      };

      const result = await compatibilityTester.testSite(hebrewSite);
      expect(result).toBeDefined();
      expect(result.site.language).toBe('he');
    });

    it('should handle Hebrew text direction', () => {
      const hebrewText = 'זהו טקסט בעברית לבדיקת כיוון הטקסט';
      const detection = textEncodingHandler.detectEncoding(hebrewText);

      expect(detection.direction).toBe('rtl');
    });
  });

  describe('Asian Language Testing', () => {
    it('should handle Chinese sites', async () => {
      const chineseSite: CompatibilityTestSite = {
        domain: 'xinhuanet.com',
        url: 'https://www.xinhuanet.com/2024-01/15/c_1234567890.htm',
        name: 'Xinhua News',
        type: 'news',
        expectedSelectors: ['.article-content', '.content'],
        spa: false,
        csp: 'moderate',
        paywall: false,
        encoding: 'utf-8',
        language: 'zh'
      };

      const result = await compatibilityTester.testSite(chineseSite);
      expect(result).toBeDefined();
      expect(result.site.language).toBe('zh');
    });

    it('should handle Japanese sites', async () => {
      const japaneseSite: CompatibilityTestSite = {
        domain: 'asahi.com',
        url: 'https://www.asahi.com/articles/TEST123456789.html',
        name: 'Asahi Shimbun',
        type: 'news',
        expectedSelectors: ['.ArticleText', '.article'],
        spa: false,
        csp: 'moderate',
        paywall: false,
        encoding: 'utf-8',
        language: 'ja'
      };

      const result = await compatibilityTester.testSite(japaneseSite);
      expect(result).toBeDefined();
      expect(result.site.language).toBe('ja');
    });

    it('should handle Korean sites', async () => {
      const koreanSite: CompatibilityTestSite = {
        domain: 'chosun.com',
        url: 'https://www.chosun.com/national/2024/01/15/TEST123/',
        name: 'Chosun Ilbo',
        type: 'news',
        expectedSelectors: ['.article-body', '.story'],
        spa: false,
        csp: 'moderate',
        paywall: false,
        encoding: 'utf-8',
        language: 'ko'
      };

      const result = await compatibilityTester.testSite(koreanSite);
      expect(result).toBeDefined();
      expect(result.site.language).toBe('ko');
    });
  });

  describe('Complex Script Testing', () => {
    it('should handle Thai script', async () => {
      const thaiSite: CompatibilityTestSite = {
        domain: 'thairath.co.th',
        url: 'https://www.thairath.co.th/news/local/2345678',
        name: 'Thairath',
        type: 'news',
        expectedSelectors: ['.content', '.news-detail'],
        spa: false,
        csp: 'moderate',
        paywall: false,
        encoding: 'utf-8',
        language: 'th'
      };

      const result = await compatibilityTester.testSite(thaiSite);
      expect(result).toBeDefined();
      expect(result.site.language).toBe('th');
    });

    it('should handle Hindi script', async () => {
      const hindiSite: CompatibilityTestSite = {
        domain: 'hindustantimes.com',
        url: 'https://www.hindustantimes.com/india-news/test-article-101234567890.html',
        name: 'Hindustan Times',
        type: 'news',
        expectedSelectors: ['.story-details', '.detail-body'],
        spa: false,
        csp: 'moderate',
        paywall: false,
        encoding: 'utf-8',
        language: 'hi'
      };

      const result = await compatibilityTester.testSite(hindiSite);
      expect(result).toBeDefined();
      expect(result.site.language).toBe('hi');
    });
  });

  describe('European Languages', () => {
    it('should handle French sites', async () => {
      const frenchSite: CompatibilityTestSite = {
        domain: 'lemonde.fr',
        url: 'https://www.lemonde.fr/politique/article/2024/01/15/test-article_12345.html',
        name: 'Le Monde',
        type: 'news',
        expectedSelectors: ['.article__paragraph', '.article__content'],
        spa: false,
        csp: 'moderate',
        paywall: true,
        encoding: 'utf-8',
        language: 'fr'
      };

      const result = await compatibilityTester.testSite(frenchSite);
      expect(result).toBeDefined();
      expect(result.site.language).toBe('fr');
    });

    it('should handle German sites', async () => {
      const germanSite: CompatibilityTestSite = {
        domain: 'spiegel.de',
        url: 'https://www.spiegel.de/politik/test-artikel-a-12345.html',
        name: 'Der Spiegel',
        type: 'news',
        expectedSelectors: ['.article-section', '.RichText'],
        spa: false,
        csp: 'moderate',
        paywall: true,
        encoding: 'utf-8',
        language: 'de'
      };

      const result = await compatibilityTester.testSite(germanSite);
      expect(result).toBeDefined();
      expect(result.site.language).toBe('de');
    });

    it('should handle Russian sites', async () => {
      const russianSite: CompatibilityTestSite = {
        domain: 'rt.com',
        url: 'https://www.rt.com/news/test-article-123/',
        name: 'RT (Russian)',
        type: 'news',
        expectedSelectors: ['.article__text', '.text'],
        spa: false,
        csp: 'moderate',
        paywall: false,
        encoding: 'utf-8',
        language: 'ru'
      };

      const result = await compatibilityTester.testSite(russianSite);
      expect(result).toBeDefined();
      expect(result.site.language).toBe('ru');
    });
  });

  describe('Mixed Language Content', () => {
    it('should handle bilingual text', () => {
      const bilingualText = 'English text مع النص العربي mixed together';
      const detection = textEncodingHandler.detectEncoding(bilingualText);

      expect(detection.confidence).toBeGreaterThan(0.5);
      expect(['en', 'ar']).toContain(detection.language);
    });

    it('should normalize mixed direction text', () => {
      const mixedText = 'Hello مرحبا שלום World';
      const normalized = textEncodingHandler.normalizeText(mixedText, { handleRTL: true });

      expect(normalized).toContain('مرحبا');
      expect(normalized).toContain('שלום');
    });
  });

  describe('Emoji and Unicode Support', () => {
    it('should handle emoji in different languages', () => {
      const emojiText = 'News 📰 أخبار 新闻 🌍';
      const detection = textEncodingHandler.detectEncoding(emojiText);

      expect(detection.encoding).toBe('UTF-8');
      expect(detection.confidence).toBeGreaterThan(0.8);
    });

    it('should validate unicode normalization', () => {
      const precomposed = 'café'; // é as single character
      const decomposed = 'cafe\u0301'; // e + combining acute accent

      const normalizedPre = textEncodingHandler.normalizeText(precomposed);
      const normalizedDec = textEncodingHandler.normalizeText(decomposed);

      expect(normalizedPre).toBe(normalizedDec);
    });
  });

  describe('Performance with International Content', () => {
    it('should handle large multilingual documents', () => {
      const largeText = `
        English content repeated many times. ${'Lorem ipsum '.repeat(100)}
        Arabic content repeated many times. ${'مرحبا بكم '.repeat(100)}
        Chinese content repeated many times. ${'你好世界 '.repeat(100)}
        Japanese content repeated many times. ${'こんにちは '.repeat(100)}
      `;

      const start = performance.now();
      const detection = textEncodingHandler.detectEncoding(largeText);
      const end = performance.now();

      expect(detection).toBeDefined();
      expect(end - start).toBeLessThan(1000); // Should complete within 1 second
    });

    it('should normalize large texts efficiently', () => {
      const largeText = 'Text with\u00A0\u00A0many\u200B\u200Binvisible\uFEFF\uFEFFcharacters\u00AD\u00AD'.repeat(1000);

      const start = performance.now();
      const normalized = textEncodingHandler.normalizeText(largeText);
      const end = performance.now();

      expect(normalized.length).toBeLessThan(largeText.length);
      expect(end - start).toBeLessThan(500); // Should complete within 500ms
    });
  });
});
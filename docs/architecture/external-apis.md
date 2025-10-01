# External APIs

TruthTab integrates with several external APIs to deliver AI-powered fact verification and source bias evaluation capabilities.

## Google Gemini 2.5 Pro API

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

## Google Custom Search API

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

## AllSides Media Bias API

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

## Ad Fontes Media Bias Chart API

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

## Breaking News Detection Service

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

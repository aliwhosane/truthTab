# TruthTab Product Requirements Document (PRD)

## Goals and Background Context

### Goals
- Create an accessible, mission-driven fact-checking tool that works seamlessly within users' existing browsing habits
- Achieve real-time verification of article claims using AI-powered analysis with multiple-source consensus
- Provide transparent source bias indicators and confidence levels without overwhelming users with complexity
- Enable 100-user MVP testing phase to validate core functionality and user experience
- Establish foundation for scalable information literacy platform that educates users about critical thinking
- Maintain sub-3-second response times for fact verification without disrupting reading flow
- Build trust through transparency in AI reasoning while presenting maximum information in minimal UI space

### Background Context

Information consumers today face an unprecedented challenge with misinformation spreading faster than corrections across digital platforms. Users encounter conflicting claims, outdated information, and deliberately misleading content but lack tools that provide real-time verification without disrupting their reading experience. Current fact-checking solutions require manual effort, context switching, or rely on static databases rather than intelligent real-time analysis.

TruthTab addresses this gap by leveraging Google Gemini 2.5 Pro's advanced reasoning capabilities combined with live web search to provide instant, contextual fact verification. The project focuses on creating a Chrome extension that automatically detects claims, performs multiple verification queries for consensus, and presents results with source bias indicators - all while maintaining a clean, non-intrusive user interface that maximizes information density.

### Change Log

| Date | Version | Description | Author |
|------|---------|-------------|--------|
| 2025-09-28 | 1.0 | Initial PRD creation based on project brief | PM John |

## Requirements

### Functional Requirements

**FR1:** The extension detects and highlights factual claims within web articles when user initiates fact-checking (via hotkey, context menu, or extension icon)

**FR2:** The system allows users to select specific text or claims for individual verification rather than automatic processing of entire articles

**FR3:** Upon user request, the system performs real-time fact verification by executing 3-5 search queries per selected claim and determining consensus from multiple authoritative sources

**FR4:** The extension displays verification results in a floating, draggable card overlay that doesn't alter the original website layout or take up content space

**FR5:** The floating card shows verification results, source links, confidence levels, and source bias indicators using descriptive labels (Left-Leaning, Center, Right-Leaning, Mixed)

**FR6:** The system detects rapidly updating stories (articles less than 6 hours old on developing topics) and displays "Rapidly Updating Story" disclaimers in the floating card

**FR7:** The floating verification card can be repositioned by dragging, minimized, closed, or resized to accommodate user preferences without affecting page content

**FR8:** The extension provides simple activation methods including keyboard shortcuts, right-click context menu options, and toolbar icon interactions

**FR9:** The system processes selected claims and returns verification results within 3-5 seconds, displaying progress in the floating card

**FR10:** The extension maintains website compatibility by operating through overlay technology that doesn't manipulate original page DOM structure

### Non-Functional Requirements

**NFR1:** The extension must comply with Chrome Manifest V3 requirements and pass Chrome Web Store review processes

**NFR2:** The floating card interface shall maintain memory usage under 25MB to minimize performance impact since it's user-triggered

**NFR3:** The extension must not affect original page load times, only activating verification processes when explicitly requested by user

**NFR4:** The system shall support concurrent usage by up to 100 users during MVP testing phase with user-initiated fact-checking

**NFR5:** The platform must implement secure API key management and HTTPS-only communications for all external integrations

**NFR6:** The system shall maintain accuracy in claim detection when user highlights text or selects specific content for verification

**NFR7:** The floating card interface must provide 80%+ user satisfaction with ease of use, positioning, and information clarity

**NFR8:** The extension shall work reliably across Chrome 88+ on Windows, macOS, Linux, and ChromeOS platforms

**NFR9:** The system must implement no personal data collection or storage to maintain user privacy and reduce compliance complexity

**NFR10:** The floating card UI must be responsive and accessible, supporting keyboard navigation and screen readers

## User Interface Design Goals

### Overall UX Vision

TruthTab prioritizes user agency and seamless integration into existing browsing workflows. The interface operates on an "invisible until needed" principle, where users can browse normally and activate fact-checking only when they encounter questionable claims. The floating card interface serves as a non-intrusive information companion that provides comprehensive verification data without disrupting the original content layout or reading flow.

### Key Interaction Paradigms

- **On-Demand Activation**: Users initiate fact-checking through multiple methods (text selection + hotkey, right-click context menu, extension icon)
- **Floating Information Architecture**: Verification results appear in a draggable, resizable overlay card that doesn't alter original page content
- **Progressive Information Disclosure**: Card interface starts with summary view and allows expansion for detailed source information and reasoning
- **Contextual Positioning**: Floating card initially appears near selected text but can be repositioned anywhere on screen
- **Quick Dismissal**: Card can be minimized, closed, or hidden with simple interactions to return to reading

### Core Screens and Views

- **Extension Icon/Toolbar**: Simple indicator showing extension status and providing quick access to settings
- **Context Menu Integration**: Right-click options for "Fact-check this text" when text is selected
- **Floating Verification Card**: Primary interface showing claim analysis, confidence levels, source bias, and evidence links
- **Card Settings Panel**: Minimal configuration for sensitivity levels, hotkey customization, and display preferences
- **Loading/Progress View**: Animated indicator within floating card during verification processing

### Accessibility: None

MVP focuses on core functionality without specialized accessibility requirements. Standard browser accessibility features will be supported through default HTML/CSS practices.

### Branding

Clean, trustworthy design emphasizing transparency and reliability. Use neutral color palette with clear confidence indicators (green/yellow/red) that remain distinguishable for color-blind users. Typography should be highly legible with sufficient contrast ratios. Avoid flashy animations that could distract from verification content.

### Target Device and Platforms: Web Responsive

Chrome Extension optimized for desktop and laptop browsing experiences across Windows, macOS, Linux, and ChromeOS. The floating card interface adapts to different screen sizes while maintaining usability. Future consideration for mobile browser support, but MVP focuses on desktop Chrome where users typically consume longer-form articles.

## Technical Assumptions

### Repository Structure: Monorepo

Single repository containing Chrome extension code, backend API coordination logic, and documentation. This approach simplifies development workflow for a solo developer or small team while keeping all related components together for easier maintenance and deployment coordination.

### Service Architecture

**Serverless Microservices within Monorepo**: The system uses a hybrid approach with the Chrome extension as the primary client, coordinating with lightweight serverless functions for API orchestration. Core components include:

- **Chrome Extension** (frontend): Content scripts, floating card UI, user interactions
- **API Coordination Service** (serverless): Manages Google Gemini 2.5 Pro and Search API calls
- **Consensus Logic Service** (serverless): Processes multiple query results and determines verification consensus
- **Source Bias Service** (serverless): Integrates with media bias frameworks for source evaluation

This architecture supports the 100-user MVP scope while remaining cost-effective and maintainable.

### Testing Requirements

**Unit + Integration Testing**: Given the multi-service architecture and external API dependencies, testing strategy includes:

- **Unit Tests**: Core logic for claim processing, consensus algorithms, and UI components
- **Integration Tests**: API coordination between extension and serverless functions
- **Manual Testing Protocol**: User experience testing for floating card interactions and website compatibility
- **API Mocking**: Test environment setup for Google APIs to avoid costs during development

### Additional Technical Assumptions and Requests

- **Google API Integration**: Direct integration with Google Gemini 2.5 Pro API and Custom Search API with proper rate limiting and quota management
- **Chrome Manifest V3 Compliance**: Extension built using latest Chrome extension standards for future-proofing
- **No User Data Storage**: Privacy-first approach with no persistent user data collection or storage
- **Serverless Deployment**: Using Vercel/Netlify Functions or AWS Lambda for cost-effective scaling
- **Environment Management**: Separate development, testing, and production environments for API key management
- **Performance Monitoring**: Basic logging and error tracking for user experience optimization
- **Security**: HTTPS-only communications, secure API key management, Content Security Policy compliance

## Epic List

**Epic 1: Foundation & Core Extension Infrastructure**
Establish Chrome extension project structure, development environment, and basic extension functionality with floating card UI framework and API integration foundation.

**Epic 2: User-Triggered Fact Verification System**
Implement text selection, context menu integration, and core fact-checking workflow that processes user-selected claims through Google Gemini 2.5 Pro with consensus verification.

**Epic 3: Floating Card Interface & Results Display**
Create the draggable verification card interface that displays fact-check results, source bias indicators, confidence levels, and evidence links in a user-friendly format.

**Epic 4: Testing, Optimization & Deployment**
Comprehensive testing across target websites, performance optimization, Chrome Web Store preparation, and 100-user beta deployment with monitoring and feedback collection.

## Epic 1: Foundation & Core Extension Infrastructure

**Epic Goal:**
Establish a solid foundation for the TruthTab Chrome extension by setting up the development environment, implementing basic extension functionality with Manifest V3 compliance, and creating the floating card UI framework that will serve as the primary interface for fact verification results.

### Story 1.1: Chrome Extension Project Setup

As a developer,
I want to create a Chrome extension project with proper Manifest V3 configuration,
so that I have a foundation for building TruthTab functionality.

#### Acceptance Criteria
1. Project repository structure created with folders for extension code, serverless functions, and documentation
2. Chrome Manifest V3 file configured with required permissions for content scripts and external API access
3. Basic extension loads successfully in Chrome developer mode without errors
4. Extension icon appears in Chrome toolbar with proper branding
5. Development environment includes build scripts for packaging and deployment
6. Git repository initialized with appropriate .gitignore for Chrome extension development
7. Basic error handling and logging framework established for debugging

### Story 1.2: Floating Card UI Framework

As a user,
I want a floating card interface that can appear on any webpage,
so that I can view fact-checking results without disrupting the original content.

#### Acceptance Criteria
1. Floating card component renders as an overlay on any webpage without affecting page layout
2. Card can be dragged to different positions on screen and maintains position during use
3. Card includes minimize, maximize, and close functionality with clear visual indicators
4. Card interface is responsive and adapts to different screen sizes appropriately
5. Card z-index ensures it appears above all website content without conflicts
6. Basic card styling implemented with neutral, trustworthy design aesthetic
7. Card can be toggled visible/hidden through extension icon or keyboard shortcut

### Story 1.3: Google API Integration Setup

As a developer,
I want to establish secure connections to Google Gemini 2.5 Pro and Search APIs,
so that the extension can perform AI-powered fact verification.

#### Acceptance Criteria
1. Google API credentials securely configured and managed through environment variables
2. API client libraries integrated for both Gemini 2.5 Pro and Custom Search APIs
3. Rate limiting mechanism implemented to prevent API quota exceeded errors
4. Basic API health check functionality to verify connectivity during development
5. Error handling for API failures, network issues, and quota limitations
6. API response logging for debugging and optimization during development phase
7. Serverless function framework set up for API coordination with proper security

### Story 1.4: Content Script Foundation

As a user,
I want the extension to detect when I'm on a webpage with text content,
so that fact-checking functionality becomes available when relevant.

#### Acceptance Criteria
1. Content script loads on article pages and blog posts without affecting page performance
2. Extension detects text-rich content and enables fact-checking capabilities accordingly
3. Content script establishes communication channel with background service worker
4. Text selection detection implemented to identify when user highlights content
5. Right-click context menu integration prepared for fact-checking trigger options
6. Extension works reliably across major news websites and content management systems
7. Content script includes fallback handling for dynamic content and single-page applications

## Epic 2: User-Triggered Fact Verification System

**Epic Goal:**
Implement the core fact-checking workflow that allows users to select text and trigger verification through multiple interaction methods, processes claims using Google Gemini 2.5 Pro, performs consensus verification through multiple search queries, and handles source bias evaluation.

### Story 2.1: Text Selection and Context Menu Integration

As a user,
I want to select text on any webpage and access fact-checking through a right-click menu,
so that I can easily initiate verification for specific claims that interest me.

#### Acceptance Criteria
1. Text selection detection works reliably across different websites and content types
2. Right-click context menu shows "Fact-check this text" option when text is selected
3. Context menu option is only visible when selected text contains factual claims (minimum 10 characters)
4. Context menu integration doesn't interfere with existing website context menus
5. Selected text is properly captured and passed to verification system
6. Visual feedback indicates when text selection is ready for fact-checking
7. Context menu works consistently across different browsers and operating systems

### Story 2.2: Keyboard Shortcut and Extension Icon Triggers

As a user,
I want multiple ways to trigger fact-checking including keyboard shortcuts and extension icon,
so that I can choose the most convenient method for my workflow.

#### Acceptance Criteria
1. Keyboard shortcut (Ctrl+Shift+F / Cmd+Shift+F) triggers fact-checking for selected text
2. Extension icon click initiates fact-checking mode with visual indicator
3. Fact-checking mode allows user to click on text elements to select them for verification
4. Keyboard shortcuts work consistently across different operating systems
5. Extension icon provides visual feedback about current state (active, processing, idle)
6. User can exit fact-checking mode without triggering verification
7. Hotkey conflicts with existing browser shortcuts are avoided

### Story 2.3: Claim Detection and Processing

As a user,
I want the system to intelligently identify factual claims within my selected text,
so that verification focuses on statements that can be fact-checked rather than opinions.

#### Acceptance Criteria
1. Google Gemini 2.5 Pro API integration analyzes selected text for factual claims
2. System distinguishes between factual statements, opinions, and subjective content
3. Claims are extracted and formatted for individual verification processing
4. Processing handles text selections from 10 characters to 1000 characters effectively
5. System provides clear feedback when selected text contains no verifiable claims
6. Claim detection works across different languages and writing styles
7. Error handling manages API failures gracefully with user-friendly messages

### Story 2.4: Multi-Query Consensus Verification

As a user,
I want the system to verify claims using multiple search queries and sources,
so that I receive reliable verification results based on consensus rather than single sources.

#### Acceptance Criteria
1. System generates 3-5 search queries per detected claim using different query formulations
2. Google Custom Search API executes queries and retrieves results from multiple sources
3. Consensus algorithm analyzes search results to determine verification confidence levels
4. Results are categorized as High Confidence, Uncertain, or Potentially False based on consensus
5. Processing completes within 3-5 seconds for typical claims to maintain user experience
6. System handles conflicting information by showing uncertainty rather than false confidence
7. Verification process includes timeout handling and graceful degradation for slow responses

### Story 2.5: Source Bias Integration and Evaluation

As a user,
I want to see bias indicators for sources used in fact verification,
so that I can understand the political leaning and credibility of information sources.

#### Acceptance Criteria
1. Integration with established media bias frameworks (AllSides, Ad Fontes Media) for source evaluation
2. Each source receives descriptive bias labels: Left-Leaning, Center, Right-Leaning, or Mixed
3. Bias information is displayed alongside verification results in clear, non-judgmental format
4. System handles sources not found in bias databases with "Unknown Bias" indicator
5. Source credibility factors beyond bias (domain authority, publication date) are evaluated
6. Bias evaluation works for both mainstream and alternative media sources
7. System updates bias information periodically to maintain accuracy

## Epic 3: Floating Card Interface & Results Display

**Epic Goal:**
Create a comprehensive floating card interface that elegantly displays fact verification results, source information, confidence levels, and bias indicators while providing an intuitive user experience for interacting with verification data.

### Story 3.1: Verification Results Display Framework

As a user,
I want to see fact verification results in a clear, organized format within the floating card,
so that I can quickly understand the verification status and confidence level of claims.

#### Acceptance Criteria
1. Floating card displays verification results with clear visual hierarchy and readable typography
2. Confidence levels shown with color-coded indicators (green/yellow/red) and descriptive text
3. Original claim text is displayed prominently at top of card for reference
4. Verification summary provides one-sentence assessment of claim accuracy
5. Card layout adapts to different result types (verified, uncertain, disputed, insufficient data)
6. Loading states and progress indicators show during verification processing
7. Error states provide helpful messages when verification fails or times out

### Story 3.2: Source Information and Evidence Links

As a user,
I want to see the sources used for verification with bias indicators and direct links,
so that I can evaluate the credibility of information and explore evidence myself.

#### Acceptance Criteria
1. Each source displays with title, domain, publication date, and bias label (Left-Leaning, Center, Right-Leaning, Mixed)
2. Source links open in new tabs to preserve user's current reading context
3. Sources are ranked by relevance and credibility within the verification results
4. Bias indicators use consistent visual design that's informative but not judgmental
5. Source snippets show relevant excerpts that support or contradict the claim
6. Sources section is collapsible to save space while maintaining accessibility
7. Maximum of 5-7 sources displayed to prevent information overload

### Story 3.3: Interactive Card Controls and Positioning

As a user,
I want to control the floating card's position and visibility,
so that I can customize the interface to fit my reading preferences and screen layout.

#### Acceptance Criteria
1. Card can be dragged smoothly to any position on screen without performance issues
2. Card position persists during session and remembers last position for user convenience
3. Minimize button reduces card to small indicator that can be expanded when needed
4. Close button removes card completely with option to reopen through extension icon
5. Card resizing handles allow users to adjust width and height within reasonable limits
6. Card snaps to screen edges and corners for organized positioning
7. Card never obscures selected text or important webpage elements automatically

### Story 3.4: Breaking News and Disclaimers

As a user,
I want to see appropriate disclaimers when fact-checking rapidly evolving stories,
so that I understand when information might be changing quickly and verification may be incomplete.

#### Acceptance Criteria
1. System detects articles published within 6 hours on developing news topics
2. "Rapidly Updating Story" disclaimer appears prominently in verification card
3. Disclaimer explains that facts may be changing and verification reflects current available information
4. Time-sensitive claims include timestamps showing when verification was performed
5. Disclaimer design is visually distinct but doesn't overwhelm other verification information
6. System provides option to re-verify claims after specified time interval for breaking news
7. Disclaimer logic works across different news sources and publication date formats

### Story 3.5: User Settings and Preferences

As a user,
I want to customize fact-checking sensitivity and display preferences,
so that the tool works according to my personal verification needs and reading habits.

#### Acceptance Criteria
1. Settings panel accessible through gear icon in floating card or extension popup
2. Verification sensitivity slider adjusts threshold for what types of claims trigger verification
3. Display preferences control card size, position behavior, and information density
4. Keyboard shortcut customization allows users to set preferred activation keys
5. Toggle options for automatic bias display, source count, and disclaimer visibility
6. Settings persist across browser sessions and sync across devices if user is logged into Chrome
7. Reset to defaults option available for users who want to restore original settings

## Epic 4: Testing, Optimization & Deployment

**Epic Goal:**
Ensure TruthTab is production-ready through comprehensive testing across target websites, performance optimization for the 100-user MVP, Chrome Web Store preparation and approval, and deployment with monitoring capabilities for user feedback collection.

### Story 4.1: Cross-Website Compatibility Testing

As a user,
I want TruthTab to work consistently across different news websites and content platforms,
so that I can rely on fact-checking functionality regardless of where I encounter claims.

#### Acceptance Criteria
1. Extension tested and verified on 20+ major news websites including CNN, BBC, NYTimes, Reuters, and local news sites
2. Compatibility confirmed with different content management systems (WordPress, custom platforms)
3. Text selection and floating card functionality works on single-page applications and dynamic content
4. Extension handles different text encoding, languages, and special characters properly
5. Performance testing shows no significant impact on website loading times or functionality
6. Fallback mechanisms tested for websites with strict Content Security Policies
7. Documentation created listing known compatibility issues and workarounds

### Story 4.2: Performance Optimization and Load Testing

As a user,
I want TruthTab to respond quickly and efficiently without slowing down my browsing,
so that fact-checking enhances rather than hinders my reading experience.

#### Acceptance Criteria
1. API response times optimized to consistently deliver results within 3-5 second target
2. Caching mechanisms implemented for frequently verified claims to reduce API calls
3. Memory usage profiled and optimized to stay under 25MB per tab as specified
4. Load testing confirms system can handle 100 concurrent users without degradation
5. Rate limiting and quota management prevent API overuse and cost escalation
6. Error handling optimized to fail gracefully without disrupting user experience
7. Performance monitoring dashboard implemented to track key metrics during beta

### Story 4.3: Chrome Web Store Preparation and Submission

As a developer,
I want to prepare TruthTab for Chrome Web Store publication,
so that users can easily discover and install the extension through official channels.

#### Acceptance Criteria
1. Extension manifest and permissions optimized for Chrome Web Store requirements
2. Privacy policy and terms of service created addressing data handling and AI usage
3. Store listing prepared with compelling description, screenshots, and promotional graphics
4. Extension packaging automated with proper versioning and update mechanisms
5. Security review completed ensuring no vulnerabilities or policy violations
6. Beta testing group established for initial user feedback before public release
7. Store submission completed with all required documentation and compliance materials

### Story 4.4: User Analytics and Feedback Collection

As a product manager,
I want to collect usage analytics and user feedback during the 100-user beta,
so that I can understand how TruthTab performs in real-world usage and identify improvement opportunities.

#### Acceptance Criteria
1. Privacy-compliant analytics implemented tracking usage patterns, verification frequency, and error rates
2. In-app feedback mechanism allows users to rate verification accuracy and report issues
3. Performance monitoring tracks API response times, success rates, and system reliability
4. User satisfaction survey integrated for periodic feedback collection during beta period
5. Error logging and reporting system captures technical issues for debugging and improvement
6. Usage dashboard provides insights into most verified claims, popular websites, and user behavior patterns
7. Feedback analysis framework established to prioritize feature improvements and bug fixes

### Story 4.5: Documentation and Support Infrastructure

As a user and developer,
I want comprehensive documentation and support resources,
so that I can effectively use TruthTab and developers can contribute to its improvement.

#### Acceptance Criteria
1. User guide created explaining how to use all TruthTab features with screenshots and examples
2. FAQ document addresses common questions about accuracy, bias detection, and privacy
3. Developer documentation covers architecture, API integration, and contribution guidelines
4. Troubleshooting guide helps users resolve common installation and compatibility issues
5. Support channel established (email or form) for user questions and bug reports
6. Privacy documentation clearly explains data handling, API usage, and user rights
7. Release notes template prepared for future updates and feature announcements

## Checklist Results Report

*[This section will be populated after running the PM checklist to validate PRD completeness and quality]*

## Next Steps

### UX Expert Prompt
Review this PRD and create detailed UI/UX specifications for the floating card interface, focusing on information architecture, visual design, and user interaction patterns that support the fact-checking workflow while maintaining non-intrusive integration with web browsing.

### Architect Prompt
Use this PRD as input to create comprehensive technical architecture documentation for TruthTab, detailing the Chrome extension structure, serverless backend design, API integration patterns, and deployment infrastructure that supports the 100-user MVP with scaling considerations for future growth.
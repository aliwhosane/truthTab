# Epic 2: User-Triggered Fact Verification System

**Epic Goal:**
Implement the core fact-checking workflow that allows users to select text and trigger verification through multiple interaction methods, processes claims using Google Gemini 2.5 Pro, performs consensus verification through multiple search queries, and handles source bias evaluation.

## Story 2.1: Text Selection and Context Menu Integration

As a user,
I want to select text on any webpage and access fact-checking through a right-click menu,
so that I can easily initiate verification for specific claims that interest me.

### Acceptance Criteria
1. Text selection detection works reliably across different websites and content types
2. Right-click context menu shows "Fact-check this text" option when text is selected
3. Context menu option is only visible when selected text contains factual claims (minimum 10 characters)
4. Context menu integration doesn't interfere with existing website context menus
5. Selected text is properly captured and passed to verification system
6. Visual feedback indicates when text selection is ready for fact-checking
7. Context menu works consistently across different browsers and operating systems

## Story 2.2: Keyboard Shortcut and Extension Icon Triggers

As a user,
I want multiple ways to trigger fact-checking including keyboard shortcuts and extension icon,
so that I can choose the most convenient method for my workflow.

### Acceptance Criteria
1. Keyboard shortcut (Ctrl+Shift+F / Cmd+Shift+F) triggers fact-checking for selected text
2. Extension icon click initiates fact-checking mode with visual indicator
3. Fact-checking mode allows user to click on text elements to select them for verification
4. Keyboard shortcuts work consistently across different operating systems
5. Extension icon provides visual feedback about current state (active, processing, idle)
6. User can exit fact-checking mode without triggering verification
7. Hotkey conflicts with existing browser shortcuts are avoided

## Story 2.3: Claim Detection and Processing

As a user,
I want the system to intelligently identify factual claims within my selected text,
so that verification focuses on statements that can be fact-checked rather than opinions.

### Acceptance Criteria
1. Google Gemini 2.5 Pro API integration analyzes selected text for factual claims
2. System distinguishes between factual statements, opinions, and subjective content
3. Claims are extracted and formatted for individual verification processing
4. Processing handles text selections from 10 characters to 1000 characters effectively
5. System provides clear feedback when selected text contains no verifiable claims
6. Claim detection works across different languages and writing styles
7. Error handling manages API failures gracefully with user-friendly messages

## Story 2.4: Multi-Query Consensus Verification

As a user,
I want the system to verify claims using multiple search queries and sources,
so that I receive reliable verification results based on consensus rather than single sources.

### Acceptance Criteria
1. System generates 3-5 search queries per detected claim using different query formulations
2. Google Custom Search API executes queries and retrieves results from multiple sources
3. Consensus algorithm analyzes search results to determine verification confidence levels
4. Results are categorized as High Confidence, Uncertain, or Potentially False based on consensus
5. Processing completes within 3-5 seconds for typical claims to maintain user experience
6. System handles conflicting information by showing uncertainty rather than false confidence
7. Verification process includes timeout handling and graceful degradation for slow responses

## Story 2.5: Source Bias Integration and Evaluation

As a user,
I want to see bias indicators for sources used in fact verification,
so that I can understand the political leaning and credibility of information sources.

### Acceptance Criteria
1. Integration with established media bias frameworks (AllSides, Ad Fontes Media) for source evaluation
2. Each source receives descriptive bias labels: Left-Leaning, Center, Right-Leaning, or Mixed
3. Bias information is displayed alongside verification results in clear, non-judgmental format
4. System handles sources not found in bias databases with "Unknown Bias" indicator
5. Source credibility factors beyond bias (domain authority, publication date) are evaluated
6. Bias evaluation works for both mainstream and alternative media sources
7. System updates bias information periodically to maintain accuracy

# Epic 3: Floating Card Interface & Results Display

**Epic Goal:**
Create a comprehensive floating card interface that elegantly displays fact verification results, source information, confidence levels, and bias indicators while providing an intuitive user experience for interacting with verification data.

## Story 3.1: Verification Results Display Framework

As a user,
I want to see fact verification results in a clear, organized format within the floating card,
so that I can quickly understand the verification status and confidence level of claims.

### Acceptance Criteria
1. Floating card displays verification results with clear visual hierarchy and readable typography
2. Confidence levels shown with color-coded indicators (green/yellow/red) and descriptive text
3. Original claim text is displayed prominently at top of card for reference
4. Verification summary provides one-sentence assessment of claim accuracy
5. Card layout adapts to different result types (verified, uncertain, disputed, insufficient data)
6. Loading states and progress indicators show during verification processing
7. Error states provide helpful messages when verification fails or times out

## Story 3.2: Source Information and Evidence Links

As a user,
I want to see the sources used for verification with bias indicators and direct links,
so that I can evaluate the credibility of information and explore evidence myself.

### Acceptance Criteria
1. Each source displays with title, domain, publication date, and bias label (Left-Leaning, Center, Right-Leaning, Mixed)
2. Source links open in new tabs to preserve user's current reading context
3. Sources are ranked by relevance and credibility within the verification results
4. Bias indicators use consistent visual design that's informative but not judgmental
5. Source snippets show relevant excerpts that support or contradict the claim
6. Sources section is collapsible to save space while maintaining accessibility
7. Maximum of 5-7 sources displayed to prevent information overload

## Story 3.3: Interactive Card Controls and Positioning

As a user,
I want to control the floating card's position and visibility,
so that I can customize the interface to fit my reading preferences and screen layout.

### Acceptance Criteria
1. Card can be dragged smoothly to any position on screen without performance issues
2. Card position persists during session and remembers last position for user convenience
3. Minimize button reduces card to small indicator that can be expanded when needed
4. Close button removes card completely with option to reopen through extension icon
5. Card resizing handles allow users to adjust width and height within reasonable limits
6. Card snaps to screen edges and corners for organized positioning
7. Card never obscures selected text or important webpage elements automatically

## Story 3.4: Breaking News and Disclaimers

As a user,
I want to see appropriate disclaimers when fact-checking rapidly evolving stories,
so that I understand when information might be changing quickly and verification may be incomplete.

### Acceptance Criteria
1. System detects articles published within 6 hours on developing news topics
2. "Rapidly Updating Story" disclaimer appears prominently in verification card
3. Disclaimer explains that facts may be changing and verification reflects current available information
4. Time-sensitive claims include timestamps showing when verification was performed
5. Disclaimer design is visually distinct but doesn't overwhelm other verification information
6. System provides option to re-verify claims after specified time interval for breaking news
7. Disclaimer logic works across different news sources and publication date formats

## Story 3.5: User Settings and Preferences

As a user,
I want to customize fact-checking sensitivity and display preferences,
so that the tool works according to my personal verification needs and reading habits.

### Acceptance Criteria
1. Settings panel accessible through gear icon in floating card or extension popup
2. Verification sensitivity slider adjusts threshold for what types of claims trigger verification
3. Display preferences control card size, position behavior, and information density
4. Keyboard shortcut customization allows users to set preferred activation keys
5. Toggle options for automatic bias display, source count, and disclaimer visibility
6. Settings persist across browser sessions and sync across devices if user is logged into Chrome
7. Reset to defaults option available for users who want to restore original settings

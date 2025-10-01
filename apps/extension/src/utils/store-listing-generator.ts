/**
 * Chrome Web Store Listing Generator
 * Creates compelling store listing content and marketing materials
 */

export interface StoreListingContent {
  shortDescription: string;
  detailedDescription: string;
  keywords: string[];
  category: string;
  language: string;
  features: string[];
  screenshots: ScreenshotPlan[];
  promotional: PromotionalMaterial[];
}

export interface ScreenshotPlan {
  title: string;
  description: string;
  scenario: string;
  features: string[];
  website: string;
  size: string;
  caption: string;
}

export interface PromotionalMaterial {
  type: 'hero_image' | 'feature_highlight' | 'workflow_diagram' | 'social_media';
  size: string;
  content: string;
  purpose: string;
}

export interface MarketingCopy {
  taglines: string[];
  valuePropositions: string[];
  featureHighlights: string[];
  userBenefits: string[];
  callsToAction: string[];
}

export class StoreListingGenerator {

  /**
   * Generate complete Chrome Web Store listing content
   */
  public generateStoreDescription(): StoreListingContent {
    return {
      shortDescription: "AI-powered fact-checking extension that instantly verifies claims with bias indicators and source analysis",

      detailedDescription: `🔍 **Instant Fact-Checking with AI Power**

TruthTab revolutionizes how you consume information online. Simply select any text claim and get instant, AI-powered verification with source bias analysis.

✨ **Key Features:**
• **Smart Claim Detection**: AI automatically identifies verifiable statements
• **Multi-Source Verification**: Checks claims against multiple reliable sources
• **Bias Indicators**: See source political leaning (Left, Center, Right, Mixed)
• **Credibility Scores**: Understand source reliability at a glance
• **Breaking News Alerts**: Special handling for rapidly developing stories
• **Floating Results**: Non-intrusive overlay that doesn't disrupt reading

🚀 **How It Works:**
1. Select text containing factual claims
2. Right-click or use Ctrl+Shift+F
3. Get instant verification with sources and bias analysis
4. Click sources to explore evidence yourself

🎯 **Perfect For:**
• News readers who want reliable information
• Students researching topics
• Journalists fact-checking stories
• Anyone combating misinformation

🔒 **Privacy-First Design:**
• No personal data collection
• Selected text processed temporarily only
• All data encrypted in transit
• Open source transparency

🌟 **Advanced Features:**
• Customizable sensitivity settings
• Multiple verification triggers
• Cross-language support
• Keyboard shortcuts
• Draggable, resizable interface

Built with cutting-edge AI technology including Google Gemini for claim analysis and comprehensive source verification. Join thousands of users making informed decisions with reliable fact-checking at their fingertips.

**Try TruthTab today and transform how you consume information!**`,

      keywords: [
        "fact check", "fact checker", "misinformation", "news verification",
        "AI fact checking", "source verification", "bias detection", "media bias",
        "claim verification", "truth", "reliability", "credibility", "journalism",
        "news analysis", "information literacy", "fake news detection"
      ],

      category: "Productivity",
      language: "en",

      features: [
        "AI-Powered Claim Detection",
        "Multi-Source Verification",
        "Media Bias Analysis",
        "Floating Results Interface",
        "Keyboard Shortcuts",
        "Privacy-First Design",
        "Cross-Website Compatibility",
        "Breaking News Handling"
      ],

      screenshots: this.generateScreenshotPlan(),
      promotional: this.generatePromotionalMaterials()
    };
  }

  /**
   * Generate detailed screenshot plan for Chrome Web Store
   */
  private generateScreenshotPlan(): ScreenshotPlan[] {
    return [
      {
        title: "Main Interface - Fact-Checking in Action",
        description: "Shows floating verification card with claim results, sources, and bias indicators",
        scenario: "User fact-checking a political claim with multiple sources displayed",
        features: ["FloatingCard", "VerificationResults", "SourcesList", "BiasIndicators"],
        website: "CNN article page",
        size: "1280x800",
        caption: "TruthTab verifying a political claim with bias indicators and multiple sources"
      },
      {
        title: "Text Selection - Easy Activation",
        description: "Demonstrates text selection and context menu activation",
        scenario: "User selecting text with right-click context menu visible",
        features: ["TextSelection", "ContextMenu", "KeyboardShortcuts"],
        website: "BBC News article",
        size: "1280x800",
        caption: "Simply select text and right-click to fact-check any claim"
      },
      {
        title: "Source Analysis - Transparency in Action",
        description: "Detailed view of source bias analysis and credibility scores",
        scenario: "Expanded sources view showing bias labels and credibility ratings",
        features: ["SourcesList", "BiasIndicators", "CredibilityScores"],
        website: "Reuters article",
        size: "1280x800",
        caption: "Detailed source analysis with bias indicators and credibility scores"
      },
      {
        title: "Settings Panel - Customization Options",
        description: "User preferences and customization options",
        scenario: "Settings panel open showing sensitivity and display preferences",
        features: ["SettingsPanel", "PreferenceControls", "KeyboardCustomization"],
        website: "Extension popup",
        size: "1280x800",
        caption: "Customize TruthTab to fit your fact-checking preferences"
      },
      {
        title: "Breaking News - Special Handling",
        description: "Breaking news disclaimer and re-verification options",
        scenario: "Recent breaking news article with disclaimer and timestamp",
        features: ["BreakingNewsDetection", "DisclaimerDisplay", "ReVerification"],
        website: "AP News breaking story",
        size: "1280x800",
        caption: "Special handling for breaking news with verification disclaimers"
      }
    ];
  }

  /**
   * Generate promotional materials for marketing
   */
  private generatePromotionalMaterials(): PromotionalMaterial[] {
    return [
      {
        type: "hero_image",
        size: "1280x800",
        content: "TruthTab logo with tagline 'AI-Powered Fact Checking' over clean interface mockup showing fact-checking in action",
        purpose: "Main store header image"
      },
      {
        type: "feature_highlight",
        size: "640x400",
        content: "Split view showing misinformation vs verified facts with TruthTab results overlay",
        purpose: "Feature comparison visual"
      },
      {
        type: "workflow_diagram",
        size: "800x600",
        content: "3-step process: Select → Verify → Decide with visual examples and arrows",
        purpose: "How-it-works explanation"
      },
      {
        type: "social_media",
        size: "1200x630",
        content: "TruthTab interface screenshot with compelling text overlay about fighting misinformation",
        purpose: "Social media sharing and promotion"
      }
    ];
  }

  /**
   * Generate marketing copy variations
   */
  public generateMarketingCopy(): MarketingCopy {
    return {
      taglines: [
        "AI-Powered Fact Checking at Your Fingertips",
        "Truth in the Age of Information",
        "Verify Before You Share",
        "Make Informed Decisions with Confidence",
        "Fighting Misinformation with AI Intelligence",
        "Your Personal Fact-Checking Assistant",
        "Knowledge is Power - Make Sure It's True"
      ],

      valuePropositions: [
        "Never fall for misinformation again with instant AI-powered fact-checking",
        "Save time with automated claim detection and multi-source verification",
        "Make informed decisions with bias indicators and credibility scores",
        "Protect yourself and others from false information with real-time verification",
        "Build information literacy skills with transparent source analysis",
        "Join the fight against misinformation with cutting-edge AI technology"
      ],

      featureHighlights: [
        "🤖 Advanced AI claim detection using Google Gemini",
        "🔍 Multi-source verification from reliable news outlets",
        "⚖️ Political bias indicators for every source",
        "⭐ Credibility scores help you evaluate source quality",
        "⚡ Instant results without leaving the page",
        "🔒 Privacy-first design with no personal data collection",
        "🎯 Smart breaking news detection and disclaimers",
        "⌨️ Convenient keyboard shortcuts for power users"
      ],

      userBenefits: [
        "Stay informed with accurate, verified information",
        "Avoid embarrassment of sharing false information",
        "Develop critical thinking and media literacy skills",
        "Save time researching claims manually",
        "Understand source bias to get the full picture",
        "Feel confident in your information consumption",
        "Help combat the spread of misinformation",
        "Make better decisions based on verified facts"
      ],

      callsToAction: [
        "Install TruthTab - Start Fact-Checking Today!",
        "Get TruthTab Now - It's Free!",
        "Join Thousands Fighting Misinformation",
        "Add to Chrome - Verify Everything",
        "Download TruthTab - Truth at Your Fingertips",
        "Install Now - Stop Misinformation in Its Tracks",
        "Get Started - Make Every Click Count"
      ]
    };
  }

  /**
   * Generate Chrome Web Store submission package
   */
  public generateSubmissionPackage(): {
    listing: StoreListingContent;
    marketing: MarketingCopy;
    assetRequirements: AssetRequirement[];
    submissionChecklist: SubmissionChecklistItem[];
  } {
    return {
      listing: this.generateStoreDescription(),
      marketing: this.generateMarketingCopy(),
      assetRequirements: this.generateAssetRequirements(),
      submissionChecklist: this.generateSubmissionChecklist()
    };
  }

  /**
   * Generate asset requirements for Chrome Web Store
   */
  private generateAssetRequirements(): AssetRequirement[] {
    return [
      {
        type: "icon",
        sizes: ["16x16", "32x32", "48x48", "128x128"],
        format: "PNG",
        requirements: "High-quality, scalable design with transparent background",
        priority: "required"
      },
      {
        type: "screenshot",
        sizes: ["1280x800", "640x400"],
        format: "PNG or JPEG",
        requirements: "Clear demonstration of features, high resolution, no placeholder text",
        priority: "required",
        count: "3-5 screenshots"
      },
      {
        type: "promotional_tile",
        sizes: ["440x280"],
        format: "PNG or JPEG",
        requirements: "Optional promotional tile for featured placement",
        priority: "optional"
      },
      {
        type: "marquee_promo_tile",
        sizes: ["1400x560"],
        format: "PNG or JPEG",
        requirements: "Large promotional tile for Chrome Web Store promotion",
        priority: "optional"
      }
    ];
  }

  /**
   * Generate submission checklist
   */
  private generateSubmissionChecklist(): SubmissionChecklistItem[] {
    return [
      {
        category: "Manifest and Code",
        items: [
          "Manifest V3 compliance verified",
          "All permissions justified and minimal",
          "Content Security Policy properly configured",
          "No hardcoded API keys or secrets",
          "Code obfuscation removed for review"
        ]
      },
      {
        category: "Store Listing",
        items: [
          "Compelling description (50-132 characters for summary)",
          "Detailed description with features and benefits",
          "Relevant keywords for discoverability",
          "High-quality screenshots (3-5 required)",
          "Professional icon in all required sizes"
        ]
      },
      {
        category: "Legal and Privacy",
        items: [
          "Privacy policy published and linked",
          "Terms of service available",
          "GDPR compliance documentation",
          "Data handling practices clearly explained",
          "User consent mechanisms implemented"
        ]
      },
      {
        category: "Quality and Testing",
        items: [
          "Extension tested on multiple websites",
          "Performance optimization completed",
          "Security vulnerabilities addressed",
          "Beta testing feedback incorporated",
          "Error handling and edge cases covered"
        ]
      },
      {
        category: "Developer Account",
        items: [
          "Chrome Web Store developer account verified",
          "One-time registration fee paid ($5)",
          "Developer identity verification completed",
          "Payment methods configured for paid features (if applicable)"
        ]
      }
    ];
  }

  /**
   * Generate SEO-optimized keywords for better discoverability
   */
  public generateSEOKeywords(): {
    primary: string[];
    secondary: string[];
    longTail: string[];
    competitor: string[];
  } {
    return {
      primary: [
        "fact checker",
        "AI fact check",
        "news verification",
        "bias detection",
        "misinformation"
      ],
      secondary: [
        "media bias",
        "source verification",
        "claim verification",
        "truth detection",
        "fake news",
        "information literacy",
        "credibility check"
      ],
      longTail: [
        "AI powered fact checking extension",
        "verify news claims automatically",
        "detect media bias in articles",
        "check source credibility online",
        "fight misinformation browser extension",
        "instant fact check selected text",
        "political bias indicator tool"
      ],
      competitor: [
        "snopes alternative",
        "factcheck.org extension",
        "politifact browser tool",
        "newsguard alternative",
        "media bias fact check",
        "ground news extension"
      ]
    };
  }

  /**
   * Export all content for Chrome Web Store submission
   */
  public exportForSubmission(): string {
    const listing = this.generateStoreDescription();
    const marketing = this.generateMarketingCopy();

    return `
# Chrome Web Store Submission Package - TruthTab

## Store Listing Description

### Short Description
${listing.shortDescription}

### Detailed Description
${listing.detailedDescription}

### Keywords
${listing.keywords.join(', ')}

### Category
${listing.category}

## Marketing Materials

### Taglines
${marketing.taglines.map(t => `• ${t}`).join('\n')}

### Value Propositions
${marketing.valuePropositions.map(v => `• ${v}`).join('\n')}

### Feature Highlights
${marketing.featureHighlights.join('\n')}

### User Benefits
${marketing.userBenefits.map(b => `• ${b}`).join('\n')}

### Call to Actions
${marketing.callsToAction.map(c => `• ${c}`).join('\n')}

## Screenshot Plan
${listing.screenshots.map(s => `
### ${s.title}
**Description:** ${s.description}
**Scenario:** ${s.scenario}
**Caption:** ${s.caption}
**Size:** ${s.size}
**Features:** ${s.features.join(', ')}
`).join('\n')}

## Asset Requirements
Complete icon set (16x16, 32x32, 48x48, 128x128)
High-quality screenshots (1280x800)
Optional promotional materials
All assets in PNG format with transparent backgrounds where appropriate
    `;
  }
}

interface AssetRequirement {
  type: string;
  sizes: string[];
  format: string;
  requirements: string;
  priority: 'required' | 'optional';
  count?: string;
}

interface SubmissionChecklistItem {
  category: string;
  items: string[];
}

export default StoreListingGenerator;
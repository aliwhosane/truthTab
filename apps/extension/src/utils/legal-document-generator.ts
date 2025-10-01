/**
 * Legal Document Generator for Chrome Web Store Compliance
 * Generates privacy policy, terms of service, and compliance documentation
 */

export interface PrivacyPolicySection {
  title: string;
  content: string;
  lastUpdated?: Date;
}

export interface PrivacyPolicyDocument {
  title: string;
  lastUpdated: Date;
  effectiveDate: Date;
  sections: PrivacyPolicySection[];
  contactInfo: {
    email: string;
    website: string;
    address?: string;
  };
}

export interface TermsOfServiceDocument {
  title: string;
  lastUpdated: Date;
  effectiveDate: Date;
  sections: PrivacyPolicySection[];
  contactInfo: {
    email: string;
    website: string;
  };
}

export interface GDPRComplianceDocument {
  title: string;
  lastUpdated: Date;
  lawfulBasis: string;
  dataSubjectRights: string[];
  dataProtectionPrinciples: string[];
  contactInfo: {
    dpoEmail: string;
    companyEmail: string;
  };
}

export class LegalDocumentGenerator {
  private readonly currentDate = new Date();

  /**
   * Generate comprehensive privacy policy for Chrome Web Store
   */
  public generatePrivacyPolicy(): PrivacyPolicyDocument {
    return {
      title: "TruthTab Privacy Policy",
      lastUpdated: this.currentDate,
      effectiveDate: this.currentDate,
      contactInfo: {
        email: "privacy@truthtab.com",
        website: "https://truthtab.com/privacy"
      },
      sections: [
        {
          title: "Overview",
          content: `
TruthTab is committed to protecting your privacy while providing AI-powered fact-checking services. This Privacy Policy explains how we collect, use, and protect your information when you use the TruthTab browser extension.

**Key Points:**
• We process selected text temporarily for fact-checking only
• No personal identification information is collected
• All data transmission is encrypted
• You maintain full control over your data
• We comply with GDPR and other privacy regulations
          `
        },
        {
          title: "Information We Collect",
          content: `
**Text Content for Fact-Checking:**
• Selected text that you choose to fact-check
• Website URLs where fact-checking occurs (for context)
• Timestamp of fact-checking requests

**Technical Information:**
• Extension settings and preferences (stored locally)
• Anonymous usage statistics (for improvement purposes)
• Error logs (for debugging and enhancement)

**We DO NOT Collect:**
• Personal identification information (name, email, phone)
• Complete webpage content or browsing history
• Financial or payment information
• Personal documents or private messages
• Information from other browser extensions
          `
        },
        {
          title: "How We Use Your Information",
          content: `
**Primary Use - Fact-Checking Services:**
• Selected text is processed through Google Gemini AI for claim detection
• Content is searched using Google Custom Search API for verification sources
• Bias evaluation algorithms analyze source credibility and political leaning
• Results are compiled and displayed in real-time

**Secondary Uses:**
• Performance optimization and caching (temporary storage)
• Error detection and system improvement
• Anonymous analytics for feature development
• Security monitoring and threat detection

**Data Processing Principles:**
• Purpose limitation: Data used only for stated purposes
• Data minimization: Only necessary information is processed
• Accuracy: We strive to provide accurate fact-checking results
• Storage limitation: Temporary processing only, no long-term storage
          `
        },
        {
          title: "Data Sharing and Third Parties",
          content: `
**Third-Party Services We Use:**
• **Google Gemini AI**: For intelligent claim detection and analysis
• **Google Custom Search API**: For finding verification sources
• **Google APIs**: Subject to Google's Privacy Policy and Terms of Service

**Data Sharing Practices:**
• Selected text is shared with Google APIs for processing
• No data is sold to advertisers or data brokers
• No data is shared for marketing purposes
• No personal profiles are created or maintained

**Service Provider Safeguards:**
• All third-party services use encryption in transit
• Google's enterprise-grade security and privacy protections apply
• Data processing agreements ensure compliance with privacy laws
• Regular security audits and monitoring
          `
        },
        {
          title: "Data Retention and Storage",
          content: `
**Text Content:**
• Selected text: Processed temporarily, not permanently stored
• Search queries: Cached briefly (1-60 minutes) for performance
• Results: Cached temporarily for repeat queries

**User Preferences:**
• Settings: Stored locally in your browser only
• No server-side profile or account storage
• Data remains on your device

**Analytics Data:**
• Aggregated and anonymized only
• No individual user tracking
• Retained for 12 months maximum for improvement purposes

**Data Deletion:**
• Cache automatically expires
• Local settings can be cleared through extension
• No manual deletion requests needed (no permanent storage)
          `
        },
        {
          title: "User Rights and Control",
          content: `
**Your Control Options:**
• Disable or uninstall the extension at any time
• Clear cached data through extension settings
• Opt out of anonymous analytics collection
• Choose which websites to use fact-checking on

**Data Subject Rights (GDPR):**
• Right to information about data processing
• Right to access data being processed
• Right to rectification of inaccurate data
• Right to erasure ("right to be forgotten")
• Right to restrict processing
• Right to data portability
• Right to object to processing

**How to Exercise Rights:**
• Contact us at privacy@truthtab.com
• Response within 30 days as required by law
• No fees for reasonable requests
• Identity verification may be required
          `
        },
        {
          title: "Security Measures",
          content: `
**Data Protection:**
• All data transmission encrypted with TLS/SSL
• Secure connections to all third-party APIs
• No storage of sensitive personal information
• Regular security updates and patches

**Technical Safeguards:**
• Content Security Policy implementation
• Secure coding practices and code reviews
• Automated vulnerability scanning
• Principle of least privilege for permissions

**Incident Response:**
• Security incident monitoring and response
• Breach notification procedures in place
• Regular security assessments and improvements
• Transparent communication about security issues
          `
        },
        {
          title: "International Data Transfers",
          content: `
**Cross-Border Processing:**
• Google APIs may process data in various global locations
• Google provides adequate safeguards under GDPR Article 45
• Standard Contractual Clauses ensure protection standards
• Data protection rights maintained regardless of location

**Regional Compliance:**
• GDPR compliance for European users
• CCPA compliance for California residents
• Adherence to applicable local privacy laws
• Regular review of international data protection requirements
          `
        },
        {
          title: "Changes to This Policy",
          content: `
**Policy Updates:**
• Material changes will be communicated through the extension
• Users notified before changes take effect
• Continued use constitutes acceptance of changes
• Previous versions available upon request

**Notification Methods:**
• In-extension notifications for major changes
• Website updates at https://truthtab.com/privacy
• Email notifications if contact information is provided
• Clear version dating and change tracking
          `
        },
        {
          title: "Contact Information",
          content: `
**Privacy Questions:**
Email: privacy@truthtab.com
Website: https://truthtab.com/privacy

**Data Protection Officer:**
Email: dpo@truthtab.com

**General Contact:**
Website: https://truthtab.com/contact
Support: https://truthtab.com/support

**Postal Address:**
TruthTab Team
Privacy Department
[Address will be updated upon incorporation]

We respond to privacy inquiries within 30 days and provide support in multiple languages.
          `
        }
      ]
    };
  }

  /**
   * Generate terms of service for Chrome Web Store
   */
  public generateTermsOfService(): TermsOfServiceDocument {
    return {
      title: "TruthTab Terms of Service",
      lastUpdated: this.currentDate,
      effectiveDate: this.currentDate,
      contactInfo: {
        email: "legal@truthtab.com",
        website: "https://truthtab.com/terms"
      },
      sections: [
        {
          title: "Service Description",
          content: `
TruthTab provides AI-powered fact-checking services through a browser extension that:

• **Automated Claim Detection**: Uses artificial intelligence to identify factual claims in selected text
• **Multi-Source Verification**: Searches multiple reliable sources to verify claims
• **Source Bias Evaluation**: Analyzes political leaning and credibility of information sources
• **Real-Time Results**: Displays verification results instantly in a floating interface
• **Educational Tools**: Helps users develop information literacy skills

**Service Limitations:**
• Results are informational and educational only
• Not a substitute for professional fact-checking or journalism
• AI processing may contain errors or limitations
• External API dependencies may affect availability
          `
        },
        {
          title: "Acceptable Use Policy",
          content: `
**Permitted Uses:**
• Personal fact-checking and information verification
• Educational research and learning
• Academic and scholarly research
• Journalistic fact-checking activities (non-commercial)
• Personal information literacy development

**Prohibited Uses:**
• Commercial fact-checking services without written permission
• Automated bulk processing or content scraping
• Attempting to reverse engineer or duplicate our algorithms
• Using the service for illegal or harmful activities
• Distributing false or misleading information about our results
• Interfering with or disrupting our service infrastructure

**Content Guidelines:**
• Do not fact-check copyrighted content for commercial redistribution
• Respect intellectual property rights of content creators
• Do not use our service to harass or target individuals
• Report any inappropriate content or service abuse
          `
        },
        {
          title: "Service Availability and Limitations",
          content: `
**Service Availability:**
• We strive for 99.9% uptime but cannot guarantee continuous availability
• Maintenance windows may temporarily interrupt service
• External API dependencies (Google services) may affect functionality
• Performance may vary based on internet connection and device capabilities

**Result Accuracy:**
• AI-powered fact-checking provides guidance, not absolute truth
• Results should be used as a starting point for further research
• Complex claims may require nuanced human interpretation
• Breaking news and rapidly developing stories may have incomplete information

**Technical Limitations:**
• Supports modern Chrome browsers (version 88+)
• Requires internet connection for fact-checking functionality
• Some websites may have compatibility limitations
• Processing time varies based on claim complexity
          `
        },
        {
          title: "Intellectual Property Rights",
          content: `
**TruthTab Intellectual Property:**
• Extension code, algorithms, and design are proprietary
• TruthTab trademark and branding are protected
• User interface and user experience elements are our intellectual property
• Documentation and educational materials are copyrighted

**User Rights:**
• You retain rights to text you select for fact-checking
• No ownership claims made over your content
• You may share fact-checking results with proper attribution
• Screenshot and reference our results for educational purposes

**Third-Party Content:**
• Verification sources maintain their own intellectual property rights
• Google API services are subject to Google's terms
• We do not claim ownership of external source material
• Fair use principles apply to fact-checking activities
          `
        },
        {
          title: "Privacy and Data Protection",
          content: `
**Privacy Commitment:**
• Your privacy is protected under our Privacy Policy
• Minimal data collection and temporary processing only
• No personal profiles or tracking for advertising
• Full transparency about data use and sharing

**Data Security:**
• Industry-standard encryption for all data transmission
• Secure API connections to all third-party services
• Regular security audits and vulnerability assessments
• Prompt notification of any security incidents

**User Control:**
• Complete control over extension activation and deactivation
• Local storage of preferences and settings
• Ability to clear cached data at any time
• Opt-out options for all non-essential features
          `
        },
        {
          title: "Disclaimers and Limitation of Liability",
          content: `
**Service Disclaimers:**
• TruthTab is provided "AS IS" without warranties of any kind
• We do not guarantee the accuracy, completeness, or reliability of results
• AI processing may contain errors, biases, or limitations
• External source information may be inaccurate or outdated

**Limitation of Liability:**
• Our liability is limited to the maximum extent permitted by law
• We are not liable for decisions made based on our fact-checking results
• No liability for indirect, incidental, or consequential damages
• Maximum liability limited to extension purchase price (currently free)

**User Responsibility:**
• Users assume full responsibility for how they use our results
• Independent verification is recommended for important decisions
• Users should consider multiple sources and perspectives
• Professional advice should be sought for critical matters
          `
        },
        {
          title: "Modifications to Service and Terms",
          content: `
**Service Changes:**
• We may modify or discontinue features with reasonable notice
• Major changes will be communicated through the extension
• User feedback is considered in service development decisions
• Legacy versions may not be supported indefinitely

**Terms Updates:**
• Terms may be updated to reflect service changes or legal requirements
• Material changes require 30 days advance notice
• Continued use constitutes acceptance of updated terms
• Users may discontinue use if they disagree with changes

**Notification Methods:**
• In-extension notifications for significant changes
• Website updates at https://truthtab.com/terms
• Email notifications if contact information is available
          `
        },
        {
          title: "Termination",
          content: `
**User Termination:**
• Users may terminate service by uninstalling the extension
• No penalties or fees for termination
• Local data can be cleared upon termination
• No ongoing obligations after termination

**Service Termination by TruthTab:**
• We may terminate service for violations of these terms
• Reasonable notice provided except for serious violations
• Appeals process available for disputed terminations
• Data deletion upon termination as outlined in Privacy Policy

**Effect of Termination:**
• Access to service ceases immediately
• Local extension data should be cleared
• These terms survive termination where legally required
• No refunds applicable (service is currently free)
          `
        },
        {
          title: "Governing Law and Dispute Resolution",
          content: `
**Governing Law:**
• These terms are governed by the laws of [Jurisdiction]
• Disputes resolved under applicable local laws
• International users retain rights under their local privacy laws
• GDPR and other regional regulations apply where applicable

**Dispute Resolution:**
• Initial disputes should be directed to legal@truthtab.com
• Good faith negotiation preferred for dispute resolution
• Mediation available for unresolved disputes
• Litigation venue and jurisdiction as specified by applicable law

**International Users:**
• Local consumer protection laws may provide additional rights
• EU users have rights under European consumer protection regulations
• California residents have rights under CCPA
• Other regional laws may apply
          `
        },
        {
          title: "Contact Information",
          content: `
**Legal Questions:**
Email: legal@truthtab.com
Website: https://truthtab.com/terms

**General Support:**
Email: support@truthtab.com
Website: https://truthtab.com/support

**Business Inquiries:**
Email: business@truthtab.com

**Compliance Officer:**
Email: compliance@truthtab.com

We respond to legal inquiries within 5 business days and provide assistance in English with translation services available upon request.
          `
        }
      ]
    };
  }

  /**
   * Generate GDPR compliance documentation
   */
  public generateGDPRCompliance(): GDPRComplianceDocument {
    return {
      title: "GDPR Compliance Documentation - TruthTab",
      lastUpdated: this.currentDate,
      lawfulBasis: "Legitimate Interest (Article 6(1)(f) GDPR) - Providing fact-checking services serves the legitimate interest of promoting information accuracy and media literacy",
      dataSubjectRights: [
        "Right to be informed about data processing",
        "Right of access to personal data",
        "Right to rectification of inaccurate data",
        "Right to erasure (right to be forgotten)",
        "Right to restrict processing",
        "Right to data portability",
        "Right to object to processing",
        "Rights related to automated decision making and profiling"
      ],
      dataProtectionPrinciples: [
        "Lawfulness, fairness and transparency",
        "Purpose limitation",
        "Data minimisation",
        "Accuracy",
        "Storage limitation",
        "Integrity and confidentiality",
        "Accountability"
      ],
      contactInfo: {
        dpoEmail: "dpo@truthtab.com",
        companyEmail: "gdpr@truthtab.com"
      }
    };
  }

  /**
   * Generate Chrome Web Store privacy practices summary
   */
  public generateStorePrivacySummary(): string {
    return `
# Chrome Web Store Privacy Practices Summary

## Data Collection
- **Text Content**: Temporarily processes selected text for fact-checking
- **Usage Data**: Anonymous analytics for service improvement
- **Settings**: Stored locally in browser only

## Data Usage
- **Fact-Checking**: Primary purpose for all data processing
- **Service Improvement**: Anonymous analytics only
- **No Advertising**: Data never used for ads or marketing

## Data Sharing
- **Google APIs**: Selected text shared with Google Gemini and Search APIs
- **No Third Parties**: No data sold or shared with advertisers
- **Security**: All data transmission encrypted

## User Control
- **Full Control**: Users control when and what to fact-check
- **Local Storage**: Settings stored on device only
- **Easy Removal**: Uninstall extension to remove all data

## Compliance
- **GDPR Compliant**: Full compliance with European privacy laws
- **No Personal Data**: No collection of personally identifiable information
- **Transparent**: Open source code and clear privacy practices
    `;
  }

  /**
   * Export all legal documents as formatted text
   */
  public exportAllDocuments(): {
    privacyPolicy: string;
    termsOfService: string;
    gdprCompliance: string;
    storePrivacySummary: string;
  } {
    const privacyPolicy = this.formatDocument(this.generatePrivacyPolicy());
    const termsOfService = this.formatDocument(this.generateTermsOfService());
    const gdprCompliance = this.formatGDPRDocument(this.generateGDPRCompliance());
    const storePrivacySummary = this.generateStorePrivacySummary();

    return {
      privacyPolicy,
      termsOfService,
      gdprCompliance,
      storePrivacySummary
    };
  }

  /**
   * Format document for web display
   */
  private formatDocument(doc: PrivacyPolicyDocument | TermsOfServiceDocument): string {
    let formatted = `# ${doc.title}\n\n`;
    formatted += `**Last Updated:** ${doc.lastUpdated.toLocaleDateString()}\n`;
    formatted += `**Effective Date:** ${doc.effectiveDate.toLocaleDateString()}\n\n`;

    for (const section of doc.sections) {
      formatted += `## ${section.title}\n\n`;
      formatted += `${section.content.trim()}\n\n`;
    }

    formatted += `## Contact Information\n\n`;
    formatted += `**Email:** ${doc.contactInfo.email}\n`;
    formatted += `**Website:** ${doc.contactInfo.website}\n\n`;

    return formatted;
  }

  /**
   * Format GDPR document
   */
  private formatGDPRDocument(doc: GDPRComplianceDocument): string {
    let formatted = `# ${doc.title}\n\n`;
    formatted += `**Last Updated:** ${doc.lastUpdated.toLocaleDateString()}\n\n`;

    formatted += `## Lawful Basis for Processing\n\n${doc.lawfulBasis}\n\n`;

    formatted += `## Data Subject Rights\n\n`;
    for (const right of doc.dataSubjectRights) {
      formatted += `- ${right}\n`;
    }
    formatted += '\n';

    formatted += `## Data Protection Principles\n\n`;
    for (const principle of doc.dataProtectionPrinciples) {
      formatted += `- ${principle}\n`;
    }
    formatted += '\n';

    formatted += `## Contact Information\n\n`;
    formatted += `**Data Protection Officer:** ${doc.contactInfo.dpoEmail}\n`;
    formatted += `**GDPR Inquiries:** ${doc.contactInfo.companyEmail}\n\n`;

    return formatted;
  }
}

export default LegalDocumentGenerator;
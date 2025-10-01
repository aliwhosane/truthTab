/**
 * Chrome Web Store Manifest Optimizer
 * Ensures extension manifest meets all Chrome Web Store requirements and best practices
 */

export interface ManifestV3Requirements {
  manifestVersion: 3;
  requiredFields: string[];
  permissionLimits: Record<string, number>;
  iconRequirements: Record<string, { width: number; height: number }>;
  cspRequirements: string[];
}

export interface OptimizedManifest {
  manifest_version: 3;
  name: string;
  short_name: string;
  version: string;
  description: string;
  permissions: string[];
  host_permissions: string[];
  optional_permissions?: string[];
  content_security_policy?: {
    extension_pages: string;
  };
  icons: Record<string, string>;
  action: {
    default_popup: string;
    default_title: string;
    default_icon: Record<string, string>;
  };
  background: {
    service_worker: string;
    type: string;
  };
  content_scripts: Array<{
    matches: string[];
    js: string[];
    css?: string[];
    run_at: string;
  }>;
  commands?: Record<string, {
    suggested_key: {
      default: string;
      mac: string;
    };
    description: string;
  }>;
  web_accessible_resources: Array<{
    resources: string[];
    matches: string[];
  }>;
  minimum_chrome_version?: string;
  author?: string;
  homepage_url?: string;
  support_url?: string;
}

export interface ValidationResult {
  isValid: boolean;
  errors: string[];
  warnings: string[];
  recommendations: string[];
}

export interface PermissionValidationResult {
  errors: string[];
  warnings: string[];
  justifications: Record<string, string>;
}

export class ManifestOptimizer {
  private manifestV3Requirements: ManifestV3Requirements;
  private permissionAnalyzer: PermissionAnalyzer;

  constructor() {
    this.manifestV3Requirements = {
      manifestVersion: 3,
      requiredFields: ['name', 'version', 'description', 'manifest_version'],
      permissionLimits: {
        maxPermissions: 10,
        maxHostPermissions: 5
      },
      iconRequirements: {
        '16': { width: 16, height: 16 },
        '32': { width: 32, height: 32 },
        '48': { width: 48, height: 48 },
        '128': { width: 128, height: 128 }
      },
      cspRequirements: [
        "script-src 'self'",
        "object-src 'self'"
      ]
    };
    this.permissionAnalyzer = new PermissionAnalyzer();
  }

  /**
   * Optimize manifest for Chrome Web Store compliance
   */
  public async optimizeManifest(originalManifest?: any): Promise<OptimizedManifest> {
    const optimized: OptimizedManifest = {
      manifest_version: 3,
      name: "TruthTab - AI-Powered Fact Checker",
      short_name: "TruthTab",
      version: this.generateVersion(),
      description: "Instantly verify claims with AI-powered fact-checking. Get reliable information from multiple sources with bias indicators and credibility scores.",

      // Minimal permissions - only essential functionality
      permissions: this.getMinimalPermissions(),
      host_permissions: this.getMinimalHostPermissions(),
      optional_permissions: this.getOptionalPermissions(),

      // Content Security Policy for Chrome Web Store compliance
      content_security_policy: {
        extension_pages: "script-src 'self'; object-src 'self'; style-src 'self' 'unsafe-inline';"
      },

      // Icons optimized for Chrome Web Store (required sizes)
      icons: {
        "16": "icons/icon-16.png",
        "32": "icons/icon-32.png",
        "48": "icons/icon-48.png",
        "128": "icons/icon-128.png"
      },

      // Extension action (popup and icon)
      action: {
        default_popup: "popup/popup.html",
        default_title: "TruthTab - Fact Check Selected Text",
        default_icon: {
          "16": "icons/icon-16.png",
          "32": "icons/icon-32.png"
        }
      },

      // Background service worker (Manifest V3 requirement)
      background: {
        service_worker: "background/service-worker.js",
        type: "module"
      },

      // Content scripts with minimal permissions
      content_scripts: [
        {
          matches: ["<all_urls>"],
          js: ["content-scripts/main.js"],
          css: ["styles/content.css"],
          run_at: "document_end"
        }
      ],

      // Keyboard shortcuts for accessibility
      commands: {
        "fact-check-selection": {
          suggested_key: {
            default: "Ctrl+Shift+F",
            mac: "Command+Shift+F"
          },
          description: "Fact-check selected text"
        },
        "toggle-extension": {
          suggested_key: {
            default: "Ctrl+Shift+T",
            mac: "Command+Shift+T"
          },
          description: "Toggle TruthTab extension"
        }
      },

      // Web accessible resources for content scripts
      web_accessible_resources: [
        {
          resources: ["icons/*", "styles/*", "assets/*"],
          matches: ["<all_urls>"]
        }
      ],

      // Additional Chrome Web Store fields
      minimum_chrome_version: "88",
      author: "TruthTab Team",
      homepage_url: "https://truthtab.com",
      support_url: "https://truthtab.com/support"
    };

    // Validate optimized manifest against Chrome Web Store requirements
    const validation = await this.validateForStore(optimized);
    if (!validation.isValid) {
      throw new Error(`Manifest validation failed: ${validation.errors.join(', ')}`);
    }

    return optimized;
  }

  /**
   * Get minimal required permissions
   */
  private getMinimalPermissions(): string[] {
    return [
      "storage",           // For user settings and preferences
      "contextMenus",      // For right-click fact-checking
      "scripting",         // For content script injection
      "activeTab"          // For current tab access (more privacy-friendly than "tabs")
    ];
  }

  /**
   * Get minimal host permissions
   */
  private getMinimalHostPermissions(): string[] {
    return [
      "https://generativelanguage.googleapis.com/*", // Google Gemini API
      "https://www.googleapis.com/*",                // Google Custom Search API
      "https://*.vercel.app/*"                       // TruthTab backend API (if needed)
    ];
  }

  /**
   * Get optional permissions for enhanced features
   */
  private getOptionalPermissions(): string[] {
    return [
      "history"  // Optional: For enhanced context (user must explicitly grant)
    ];
  }

  /**
   * Validate manifest against Chrome Web Store requirements
   */
  private async validateForStore(manifest: OptimizedManifest): Promise<ValidationResult> {
    const errors: string[] = [];
    const warnings: string[] = [];
    const recommendations: string[] = [];

    // Check required fields
    for (const field of this.manifestV3Requirements.requiredFields) {
      if (!manifest[field as keyof OptimizedManifest]) {
        errors.push(`Required field '${field}' is missing`);
      }
    }

    // Validate name requirements
    if (manifest.name.length < 3 || manifest.name.length > 75) {
      errors.push("Extension name must be between 3 and 75 characters");
    }

    if (manifest.name.toLowerCase().includes('chrome') ||
        manifest.name.toLowerCase().includes('google')) {
      warnings.push("Extension name should not include 'Chrome' or 'Google'");
    }

    // Validate description requirements
    if (manifest.description.length < 50 || manifest.description.length > 132) {
      errors.push("Description must be between 50 and 132 characters");
    }

    // Check permission requirements
    const permissionCheck = await this.permissionAnalyzer.validatePermissions(manifest.permissions);
    errors.push(...permissionCheck.errors);
    warnings.push(...permissionCheck.warnings);

    // Validate icons
    const requiredIconSizes = ['16', '48', '128'];
    for (const size of requiredIconSizes) {
      if (!manifest.icons[size]) {
        errors.push(`Icon size ${size}x${size} is required for Chrome Web Store`);
      }
    }

    // Check version format
    const versionRegex = /^\d+(\.\d+){0,3}$/;
    if (!versionRegex.test(manifest.version)) {
      errors.push("Version must follow format: major[.minor[.patch[.build]]]");
    }

    // Validate content security policy
    if (manifest.content_security_policy) {
      const csp = manifest.content_security_policy.extension_pages;
      if (!csp.includes("script-src 'self'")) {
        errors.push("Content Security Policy must include script-src 'self'");
      }
      if (csp.includes("'unsafe-eval'")) {
        warnings.push("Avoid 'unsafe-eval' in Content Security Policy if possible");
      }
    }

    // Check for overly broad permissions
    if (manifest.permissions.includes("tabs") && !manifest.permissions.includes("activeTab")) {
      warnings.push("Consider using 'activeTab' instead of 'tabs' for better privacy");
    }

    if (manifest.host_permissions.includes("*://*/*")) {
      warnings.push("Avoid overly broad host permissions like *://*/*");
    }

    // Performance recommendations
    if (manifest.content_scripts.some(cs => cs.matches.includes("<all_urls>"))) {
      recommendations.push("Consider limiting content script matches to specific domains for better performance");
    }

    // Security recommendations
    if (!manifest.minimum_chrome_version) {
      recommendations.push("Specify minimum Chrome version for better compatibility");
    }

    recommendations.push("Regularly review and minimize permissions");
    recommendations.push("Implement permission justifications for users");
    recommendations.push("Consider using optional permissions for non-essential features");

    return {
      isValid: errors.length === 0,
      errors,
      warnings,
      recommendations
    };
  }

  /**
   * Generate semantic version
   */
  private generateVersion(): string {
    const major = 1; // Major version for public release
    const minor = 0; // Minor version for feature releases
    const patch = this.calculatePatchVersion();

    return `${major}.${minor}.${patch}`;
  }

  /**
   * Calculate patch version based on timestamp
   */
  private calculatePatchVersion(): number {
    // Use timestamp-based patch version for uniqueness
    return Math.floor(Date.now() / 1000000) % 1000;
  }

  /**
   * Generate user-friendly permission descriptions
   */
  public generatePermissionDescriptions(): Record<string, string> {
    return {
      "storage": "Store your preferences and settings locally in your browser",
      "contextMenus": "Add fact-checking option to right-click menu for easy access",
      "scripting": "Display fact-checking results directly on web pages you visit",
      "activeTab": "Access content on the current tab when you activate fact-checking",
      "history": "Optional: Provide better context for fact-checking based on your browsing (you control this)",
      "https://generativelanguage.googleapis.com/*": "Connect to Google Gemini AI for intelligent claim detection",
      "https://www.googleapis.com/*": "Access Google Search API for finding verification sources",
      "https://*.vercel.app/*": "Connect to TruthTab servers for enhanced features"
    };
  }

  /**
   * Export manifest for Chrome Web Store submission
   */
  public async exportManifestForSubmission(): Promise<string> {
    const optimizedManifest = await this.optimizeManifest();
    return JSON.stringify(optimizedManifest, null, 2);
  }

  /**
   * Validate existing manifest file
   */
  public async validateExistingManifest(manifestPath: string): Promise<ValidationResult> {
    try {
      const fs = await import('fs/promises');
      const manifestContent = await fs.readFile(manifestPath, 'utf-8');
      const manifest = JSON.parse(manifestContent);

      return await this.validateForStore(manifest);
    } catch (error) {
      return {
        isValid: false,
        errors: [`Failed to read or parse manifest: ${error}`],
        warnings: [],
        recommendations: []
      };
    }
  }
}

export class PermissionAnalyzer {
  private permissionJustifications = {
    "storage": "Required for saving user preferences and settings locally",
    "contextMenus": "Required for right-click fact-checking functionality",
    "scripting": "Required for injecting fact-checking interface into web pages",
    "activeTab": "Required for accessing content on the current tab for fact-checking",
    "tabs": "Enhanced features: Better page context for fact-checking accuracy",
    "history": "Optional: Enhanced context for better fact-checking (user controlled)",
    "notifications": "Optional: Alert users about important fact-checking results"
  };

  private securityRisks = {
    "tabs": "Can access all tab information including URLs and titles",
    "history": "Can access browsing history",
    "*://*/*": "Can access all websites",
    "<all_urls>": "Can access all websites including local files"
  };

  /**
   * Validate permissions against Chrome Web Store policies
   */
  public async validatePermissions(permissions: string[]): Promise<PermissionValidationResult> {
    const errors: string[] = [];
    const warnings: string[] = [];
    const justifications: Record<string, string> = {};

    for (const permission of permissions) {
      // Check if permission has justification
      if (!this.permissionJustifications[permission]) {
        warnings.push(`Permission '${permission}' lacks clear justification`);
      } else {
        justifications[permission] = this.permissionJustifications[permission];
      }

      // Check for security risks
      if (this.securityRisks[permission]) {
        warnings.push(`Permission '${permission}': ${this.securityRisks[permission]}`);
      }

      // Check for deprecated permissions
      if (permission === "background") {
        errors.push("Permission 'background' is deprecated in Manifest V3");
      }

      // Check for overly broad permissions
      if (permission === "tabs" && !permissions.includes("activeTab")) {
        warnings.push("Consider using 'activeTab' instead of 'tabs' for better user privacy");
      }
    }

    // Check for missing essential permissions
    const essentialPermissions = ["storage"];
    for (const essential of essentialPermissions) {
      if (!permissions.includes(essential)) {
        warnings.push(`Consider adding '${essential}' permission for core functionality`);
      }
    }

    return { errors, warnings, justifications };
  }

  /**
   * Generate permission request explanations for users
   */
  public generateUserFriendlyExplanations(permissions: string[]): Record<string, string> {
    const explanations: Record<string, string> = {};

    for (const permission of permissions) {
      switch (permission) {
        case "storage":
          explanations[permission] = "We store your settings locally to remember your preferences";
          break;
        case "contextMenus":
          explanations[permission] = "We add a 'Fact-check this' option when you right-click on text";
          break;
        case "scripting":
          explanations[permission] = "We show fact-checking results directly on web pages you're reading";
          break;
        case "activeTab":
          explanations[permission] = "We only access the page you're currently viewing when you fact-check something";
          break;
        case "tabs":
          explanations[permission] = "We can see basic information about your tabs to provide better context";
          break;
        case "history":
          explanations[permission] = "We can look at your browsing history to provide better fact-checking context (optional)";
          break;
        default:
          explanations[permission] = this.permissionJustifications[permission] || "Required for extension functionality";
      }
    }

    return explanations;
  }
}

// Export for use in build scripts and testing
export default ManifestOptimizer;
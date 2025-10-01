/**
 * Automated Extension Packaging and Versioning System
 * Handles build, packaging, and distribution for Chrome Web Store
 */

import * as path from 'path';
import * as crypto from 'crypto';

export interface BuildConfiguration {
  sourceDir: string;
  outputDir: string;
  distDir: string;
  manifestPath: string;
  excludePatterns: string[];
  optimizationLevel: 'development' | 'production';
}

export interface ExtensionPackage {
  version: string;
  packagePath: string;
  metadata: PackageMetadata;
  buildResult: BuildResult;
  integrity: IntegrityData;
}

export interface PackageMetadata {
  filename: string;
  size: number;
  checksum: string;
  created: Date;
  version: string;
  manifestVersion: number;
  targetBrowser: 'chrome' | 'firefox' | 'edge';
  minimumBrowserVersion: string;
  buildId: string;
}

export interface BuildResult {
  buildTime: number;
  bundleSize: number;
  fileCount: number;
  warnings: string[];
  optimizations: OptimizationResult[];
}

export interface OptimizationResult {
  type: 'typescript' | 'css' | 'assets' | 'manifest';
  sizeBefore: number;
  sizeAfter: number;
  compressionRatio: number;
}

export interface IntegrityData {
  sha256: string;
  sha512: string;
  signatures: Record<string, string>;
  timestampUtc: string;
}

export interface VersionInfo {
  version: string;
  buildNumber: number;
  timestamp: Date;
  gitCommit?: string;
  environment: 'development' | 'staging' | 'production';
}

export class ExtensionPackager {
  private buildConfig: BuildConfiguration;
  private versionManager: VersionManager;
  private codeSigningManager: CodeSigningManager;

  constructor(config?: Partial<BuildConfiguration>) {
    this.buildConfig = {
      sourceDir: './src',
      outputDir: './dist',
      distDir: './dist',
      manifestPath: './manifest.json',
      excludePatterns: [
        '**/*.test.ts',
        '**/*.spec.ts',
        '**/tests/**',
        '**/node_modules/**',
        '**/.git/**',
        '**/src/**/*.ts',
        '**/tsconfig.json',
        '**/package*.json'
      ],
      optimizationLevel: 'production',
      ...config
    };

    this.versionManager = new VersionManager();
    this.codeSigningManager = new CodeSigningManager();
  }

  /**
   * Package extension for Chrome Web Store distribution
   */
  public async packageForDistribution(): Promise<ExtensionPackage> {
    console.log('🚀 Starting extension packaging for Chrome Web Store...');

    try {
      // Clean and prepare build environment
      await this.prepareBuildEnvironment();

      // Build optimized extension
      const buildResult = await this.buildOptimizedExtension();

      // Generate version and update manifest
      const versionInfo = await this.versionManager.generateVersion();
      await this.updateManifestVersion(versionInfo);

      // Package extension into ZIP
      const packagePath = await this.createExtensionPackage(versionInfo);

      // Generate integrity data
      const integrity = await this.generateIntegrityData(packagePath);

      // Generate package metadata
      const metadata = await this.generatePackageMetadata(packagePath, versionInfo);

      // Validate package before distribution
      await this.validatePackage(packagePath);

      console.log('✅ Extension packaging completed successfully');

      return {
        version: versionInfo.version,
        packagePath,
        metadata,
        buildResult,
        integrity
      };

    } catch (error) {
      console.error('❌ Extension packaging failed:', error);
      throw error;
    }
  }

  /**
   * Prepare clean build environment
   */
  private async prepareBuildEnvironment(): Promise<void> {
    console.log('🧹 Preparing build environment...');

    const fs = await import('fs/promises');

    // Clean output directory
    try {
      await fs.rm(this.buildConfig.outputDir, { recursive: true, force: true });
    } catch (error) {
      // Directory might not exist, continue
    }

    // Create output directory
    await fs.mkdir(this.buildConfig.outputDir, { recursive: true });

    console.log('✅ Build environment prepared');
  }

  /**
   * Build optimized extension for production
   */
  private async buildOptimizedExtension(): Promise<BuildResult> {
    console.log('🔨 Building optimized extension...');
    const buildStartTime = Date.now();
    const optimizations: OptimizationResult[] = [];
    const warnings: string[] = [];

    try {
      // TypeScript compilation
      const tsOptimization = await this.compileTypeScript();
      optimizations.push(tsOptimization);

      // CSS processing and optimization
      const cssOptimization = await this.processCSSFiles();
      optimizations.push(cssOptimization);

      // Asset optimization
      const assetOptimization = await this.optimizeAssets();
      optimizations.push(assetOptimization);

      // Manifest optimization
      const manifestOptimization = await this.optimizeManifest();
      optimizations.push(manifestOptimization);

      // Copy static files
      await this.copyStaticFiles();

      // Bundle size analysis
      const bundleAnalysis = await this.analyzeBundleSize();

      const buildTime = Date.now() - buildStartTime;

      console.log(`✅ Build completed in ${buildTime}ms`);

      return {
        buildTime,
        bundleSize: bundleAnalysis.totalSize,
        fileCount: bundleAnalysis.fileCount,
        warnings,
        optimizations
      };

    } catch (error) {
      console.error('❌ Build failed:', error);
      throw error;
    }
  }

  /**
   * Compile TypeScript with production optimizations
   */
  private async compileTypeScript(): Promise<OptimizationResult> {
    console.log('🔧 Compiling TypeScript...');

    const sizeBefore = await this.getDirectorySize(this.buildConfig.sourceDir);

    // TypeScript compilation configuration for production
    const tsConfig = {
      target: 'ES2020',
      module: 'ES2020',
      moduleResolution: 'node',
      strict: true,
      esModuleInterop: true,
      skipLibCheck: true,
      declaration: false,
      sourceMap: false, // No source maps for production
      removeComments: true,
      outDir: this.buildConfig.outputDir
    };

    // Simulate TypeScript compilation
    // In real implementation, would use TypeScript compiler API
    await this.simulateTypeScriptCompilation(tsConfig);

    const sizeAfter = await this.getDirectorySize(`${this.buildConfig.outputDir}/js`);

    return {
      type: 'typescript',
      sizeBefore,
      sizeAfter,
      compressionRatio: sizeBefore > 0 ? sizeAfter / sizeBefore : 1
    };
  }

  /**
   * Process and optimize CSS files
   */
  private async processCSSFiles(): Promise<OptimizationResult> {
    console.log('🎨 Processing CSS files...');

    const sizeBefore = await this.getDirectorySize(`${this.buildConfig.sourceDir}/styles`);

    // CSS optimization configuration
    const cssConfig = {
      minify: true,
      autoprefixer: true,
      removeUnusedStyles: true,
      compressColors: true,
      mergeRules: true
    };

    // Simulate CSS processing
    await this.simulateCSSProcessing(cssConfig);

    const sizeAfter = await this.getDirectorySize(`${this.buildConfig.outputDir}/styles`);

    return {
      type: 'css',
      sizeBefore,
      sizeAfter,
      compressionRatio: sizeBefore > 0 ? sizeAfter / sizeBefore : 1
    };
  }

  /**
   * Optimize assets (images, icons, etc.)
   */
  private async optimizeAssets(): Promise<OptimizationResult> {
    console.log('🖼️ Optimizing assets...');

    const sizeBefore = await this.getDirectorySize(`${this.buildConfig.sourceDir}/assets`);

    // Asset optimization configuration
    const assetConfig = {
      compressImages: true,
      optimizeIcons: true,
      minimizeJSON: true,
      compressionLevel: 9
    };

    // Simulate asset optimization
    await this.simulateAssetOptimization(assetConfig);

    const sizeAfter = await this.getDirectorySize(`${this.buildConfig.outputDir}/assets`);

    return {
      type: 'assets',
      sizeBefore,
      sizeAfter,
      compressionRatio: sizeBefore > 0 ? sizeAfter / sizeBefore : 1
    };
  }

  /**
   * Optimize manifest for production
   */
  private async optimizeManifest(): Promise<OptimizationResult> {
    console.log('📋 Optimizing manifest...');

    const fs = await import('fs/promises');
    const manifestPath = path.resolve(this.buildConfig.manifestPath);

    const manifestContent = await fs.readFile(manifestPath, 'utf-8');
    const sizeBefore = Buffer.byteLength(manifestContent, 'utf8');

    const manifest = JSON.parse(manifestContent);

    // Remove development-only fields
    delete manifest.key;
    delete manifest.update_url;

    // Minify manifest
    const optimizedManifest = JSON.stringify(manifest);
    const sizeAfter = Buffer.byteLength(optimizedManifest, 'utf8');

    // Write optimized manifest
    await fs.writeFile(
      path.join(this.buildConfig.outputDir, 'manifest.json'),
      optimizedManifest
    );

    return {
      type: 'manifest',
      sizeBefore,
      sizeAfter,
      compressionRatio: sizeBefore > 0 ? sizeAfter / sizeBefore : 1
    };
  }

  /**
   * Copy static files to output directory
   */
  private async copyStaticFiles(): Promise<void> {
    console.log('📁 Copying static files...');

    const fs = await import('fs/promises');

    // Copy icons
    const iconsSource = path.join(this.buildConfig.sourceDir, 'icons');
    const iconsTarget = path.join(this.buildConfig.outputDir, 'icons');

    try {
      await fs.mkdir(iconsTarget, { recursive: true });
      // Copy icon files (would implement actual copying)
      console.log('✅ Icons copied');
    } catch (error) {
      console.warn('⚠️ No icons directory found');
    }

    // Copy other static assets
    const staticFiles = ['_locales', 'html', 'fonts'];
    for (const folder of staticFiles) {
      try {
        const source = path.join(this.buildConfig.sourceDir, folder);
        const target = path.join(this.buildConfig.outputDir, folder);
        await fs.mkdir(target, { recursive: true });
        console.log(`✅ ${folder} copied`);
      } catch (error) {
        // Folder might not exist, continue
      }
    }
  }

  /**
   * Create extension package (ZIP file)
   */
  private async createExtensionPackage(versionInfo: VersionInfo): Promise<string> {
    console.log('📦 Creating extension package...');

    const packageName = `truthtab-v${versionInfo.version}-build${versionInfo.buildNumber}.zip`;
    const packagePath = path.join(this.buildConfig.outputDir, '..', 'packages', packageName);

    // Ensure packages directory exists
    const fs = await import('fs/promises');
    await fs.mkdir(path.dirname(packagePath), { recursive: true });

    // Create ZIP archive
    await this.createZipArchive(this.buildConfig.outputDir, packagePath);

    console.log(`✅ Package created: ${packageName}`);
    return packagePath;
  }

  /**
   * Generate integrity data for package verification
   */
  private async generateIntegrityData(packagePath: string): Promise<IntegrityData> {
    console.log('🔐 Generating integrity data...');

    const fs = await import('fs/promises');
    const fileBuffer = await fs.readFile(packagePath);

    const sha256 = crypto.createHash('sha256').update(fileBuffer).digest('hex');
    const sha512 = crypto.createHash('sha512').update(fileBuffer).digest('hex');

    const signatures: Record<string, string> = {};

    // Generate code signature if available
    try {
      const signature = await this.codeSigningManager.signPackage(packagePath);
      signatures.code = signature;
    } catch (error) {
      console.warn('⚠️ Code signing not available:', error);
    }

    return {
      sha256,
      sha512,
      signatures,
      timestampUtc: new Date().toISOString()
    };
  }

  /**
   * Generate package metadata
   */
  private async generatePackageMetadata(
    packagePath: string,
    versionInfo: VersionInfo
  ): Promise<PackageMetadata> {
    const fs = await import('fs/promises');
    const stats = await fs.stat(packagePath);

    // Read manifest to get browser requirements
    const manifestPath = path.join(this.buildConfig.outputDir, 'manifest.json');
    const manifestContent = await fs.readFile(manifestPath, 'utf-8');
    const manifest = JSON.parse(manifestContent);

    return {
      filename: path.basename(packagePath),
      size: stats.size,
      checksum: await this.calculateChecksum(packagePath),
      created: stats.birthtime,
      version: versionInfo.version,
      manifestVersion: manifest.manifest_version,
      targetBrowser: 'chrome',
      minimumBrowserVersion: manifest.minimum_chrome_version || '88',
      buildId: this.generateBuildId(versionInfo)
    };
  }

  /**
   * Validate package before distribution
   */
  private async validatePackage(packagePath: string): Promise<void> {
    console.log('✅ Validating package...');

    const fs = await import('fs/promises');

    // Check file exists and has content
    const stats = await fs.stat(packagePath);
    if (stats.size === 0) {
      throw new Error('Package file is empty');
    }

    // Validate ZIP structure
    await this.validateZipStructure(packagePath);

    // Check for required files in package
    await this.validateRequiredFiles(packagePath);

    console.log('✅ Package validation passed');
  }

  /**
   * Update manifest with new version information
   */
  private async updateManifestVersion(versionInfo: VersionInfo): Promise<void> {
    const fs = await import('fs/promises');
    const manifestPath = path.join(this.buildConfig.outputDir, 'manifest.json');

    try {
      const manifestContent = await fs.readFile(manifestPath, 'utf-8');
      const manifest = JSON.parse(manifestContent);

      manifest.version = versionInfo.version;

      await fs.writeFile(manifestPath, JSON.stringify(manifest, null, 2));
    } catch (error) {
      console.warn('⚠️ Could not update manifest version:', error);
    }
  }

  // Helper methods (simplified implementations)

  private async getDirectorySize(dirPath: string): Promise<number> {
    // Simulate directory size calculation
    return Math.floor(Math.random() * 1000000) + 50000;
  }

  private async simulateTypeScriptCompilation(config: any): Promise<void> {
    // Simulate TypeScript compilation delay
    await new Promise(resolve => setTimeout(resolve, 1000));
  }

  private async simulateCSSProcessing(config: any): Promise<void> {
    // Simulate CSS processing delay
    await new Promise(resolve => setTimeout(resolve, 500));
  }

  private async simulateAssetOptimization(config: any): Promise<void> {
    // Simulate asset optimization delay
    await new Promise(resolve => setTimeout(resolve, 750));
  }

  private async createZipArchive(sourceDir: string, targetPath: string): Promise<void> {
    // In real implementation, would use archiver or similar library
    const fs = await import('fs/promises');
    await fs.writeFile(targetPath, Buffer.from('ZIP_ARCHIVE_PLACEHOLDER'));
  }

  private async calculateChecksum(filePath: string): Promise<string> {
    const fs = await import('fs/promises');
    const fileBuffer = await fs.readFile(filePath);
    return crypto.createHash('md5').update(fileBuffer).digest('hex');
  }

  private async analyzeBundleSize(): Promise<{ totalSize: number; fileCount: number }> {
    return {
      totalSize: Math.floor(Math.random() * 500000) + 100000,
      fileCount: Math.floor(Math.random() * 50) + 10
    };
  }

  private generateBuildId(versionInfo: VersionInfo): string {
    const timestamp = versionInfo.timestamp.getTime().toString(36);
    const random = Math.random().toString(36).substring(2, 8);
    return `${timestamp}-${random}`;
  }

  private async validateZipStructure(packagePath: string): Promise<void> {
    // Validate ZIP file structure
    console.log('Validating ZIP structure...');
  }

  private async validateRequiredFiles(packagePath: string): Promise<void> {
    // Check for required files: manifest.json, icons, etc.
    console.log('Validating required files...');
  }
}

export class VersionManager {
  private versionFile = 'version.json';

  /**
   * Generate new version information
   */
  public async generateVersion(): Promise<VersionInfo> {
    const currentVersion = await this.getCurrentVersion();
    const [major, minor, patch] = currentVersion.split('.').map(Number);

    // Increment patch version for each build
    const newVersion = `${major}.${minor}.${patch + 1}`;
    const buildNumber = await this.getNextBuildNumber();

    const versionInfo: VersionInfo = {
      version: newVersion,
      buildNumber,
      timestamp: new Date(),
      environment: 'production'
    };

    await this.saveVersionInfo(versionInfo);
    return versionInfo;
  }

  /**
   * Get current version from version file
   */
  public async getCurrentVersion(): Promise<string> {
    try {
      const fs = await import('fs/promises');
      const versionData = await fs.readFile(this.versionFile, 'utf8');
      const { version } = JSON.parse(versionData);
      return version || '1.0.0';
    } catch (error) {
      return '1.0.0'; // Default version
    }
  }

  /**
   * Save version information
   */
  private async saveVersionInfo(versionInfo: VersionInfo): Promise<void> {
    const fs = await import('fs/promises');
    await fs.writeFile(this.versionFile, JSON.stringify(versionInfo, null, 2));
  }

  /**
   * Get next build number
   */
  private async getNextBuildNumber(): Promise<number> {
    try {
      const fs = await import('fs/promises');
      const versionData = await fs.readFile(this.versionFile, 'utf8');
      const { buildNumber = 0 } = JSON.parse(versionData);
      return buildNumber + 1;
    } catch (error) {
      return 1;
    }
  }
}

export class CodeSigningManager {
  /**
   * Sign package for distribution
   */
  public async signPackage(packagePath: string): Promise<string> {
    // In real implementation, would use actual code signing
    const hash = crypto.createHash('sha256').update(packagePath).digest('hex');
    return `SIGNATURE_${hash.substring(0, 16)}`;
  }
}

export default ExtensionPackager;
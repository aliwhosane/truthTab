/**
 * Memory Profiler
 * Monitors, profiles, and optimizes memory usage to stay under 25MB per tab
 */

import { Logger } from '@/shared/logger';

interface MemoryUsage {
  usedJSHeapSize: number;
  totalJSHeapSize: number;
  jsHeapSizeLimit: number;
  timestamp: number;
  extensionObjects: ExtensionObjectCount;
  domNodes: DOMNodeCount;
  eventListeners: EventListenerCount;
}

interface ExtensionObjectCount {
  floatingCards: number;
  verificationResults: number;
  sourcesList: number;
  settingsPanels: number;
  contentScripts: number;
}

interface DOMNodeCount {
  totalNodes: number;
  truthtabNodes: number;
  orphanedNodes: number;
  shadowRoots: number;
}

interface EventListenerCount {
  totalListeners: number;
  truthtabListeners: number;
  domListeners: number;
  messageListeners: number;
}

interface MemorySnapshot {
  timestamp: number;
  usage: number;
  type: 'baseline' | 'after_operation' | 'cleanup';
  operation?: string;
}

interface MemoryLeak {
  type: 'memory_growth' | 'dom_nodes' | 'event_listeners' | 'object_accumulation';
  severity: 'low' | 'medium' | 'high' | 'critical';
  description: string;
  location: string;
  size?: number;
  growth?: number;
}

interface MemoryLeakReport {
  potentialLeaks: MemoryLeak[];
  memoryGrowthRate: number;
  recommendations: string[];
  overallSeverity: 'low' | 'medium' | 'high' | 'critical';
  timestamp: Date;
}

interface MemoryOptimizationResult {
  memoryFreed: number;
  beforeUsage: MemoryUsage;
  afterUsage: MemoryUsage;
  optimizationsApplied: string[];
  success: boolean;
  details: string[];
}

export class MemoryProfiler {
  private logger: Logger;
  private memoryThreshold: number = 25 * 1024 * 1024; // 25MB in bytes
  private criticalThreshold: number = 20 * 1024 * 1024; // 20MB warning threshold
  private monitoringInterval: number = 10000; // 10 seconds
  private memoryHistory: MemorySnapshot[] = [];
  private maxHistorySize: number = 100;
  private alertCallback: ((usage: MemoryUsage) => void) | null = null;
  private monitoringActive: boolean = false;
  private intervalId: NodeJS.Timeout | null = null;

  // Track extension-specific objects
  private objectRegistry: Map<string, WeakRef<any>> = new Map();
  private cleanupCallbacks: Map<string, () => void> = new Map();

  constructor() {
    this.logger = new Logger('MemoryProfiler');
    this.startMemoryMonitoring();
    this.setupPerformanceObserver();
  }

  /**
   * Start continuous memory monitoring
   */
  startMemoryMonitoring(): void {
    if (this.monitoringActive) {
      return;
    }

    this.monitoringActive = true;
    this.recordBaseline();

    this.intervalId = setInterval(() => {
      this.performMemoryCheck();
    }, this.monitoringInterval);

    this.logger.info('Memory monitoring started', {
      threshold: `${(this.memoryThreshold / 1024 / 1024).toFixed(1)}MB`,
      interval: `${this.monitoringInterval / 1000}s`
    });
  }

  /**
   * Stop memory monitoring
   */
  stopMemoryMonitoring(): void {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    this.monitoringActive = false;
    this.logger.info('Memory monitoring stopped');
  }

  /**
   * Get current memory usage with detailed breakdown
   */
  getCurrentMemoryUsage(): MemoryUsage {
    const memInfo = performance.memory;

    return {
      usedJSHeapSize: memInfo.usedJSHeapSize,
      totalJSHeapSize: memInfo.totalJSHeapSize,
      jsHeapSizeLimit: memInfo.jsHeapSizeLimit,
      timestamp: Date.now(),
      extensionObjects: this.countExtensionObjects(),
      domNodes: this.countDOMNodes(),
      eventListeners: this.countEventListeners()
    };
  }

  /**
   * Profile memory usage and detect potential leaks
   */
  profileMemoryLeak(): MemoryLeakReport {
    const startTime = Date.now();
    this.logger.info('Starting memory leak analysis');

    const report: MemoryLeakReport = {
      potentialLeaks: [],
      memoryGrowthRate: 0,
      recommendations: [],
      overallSeverity: 'low',
      timestamp: new Date()
    };

    try {
      // Analyze memory growth over time
      this.analyzeMemoryGrowth(report);

      // Check for DOM node accumulation
      this.analyzeDOMNodeAccumulation(report);

      // Check for event listener leaks
      this.analyzeEventListenerLeaks(report);

      // Check for object accumulation
      this.analyzeObjectAccumulation(report);

      // Check for shadow DOM leaks
      this.analyzeShadowDOMLeaks(report);

      // Generate recommendations
      this.generateRecommendations(report);

      // Determine overall severity
      report.overallSeverity = this.calculateOverallSeverity(report.potentialLeaks);

      this.logger.info('Memory leak analysis completed', {
        duration: Date.now() - startTime,
        leaksFound: report.potentialLeaks.length,
        severity: report.overallSeverity
      });

    } catch (error) {
      this.logger.error('Memory leak analysis failed', { error });
      report.potentialLeaks.push({
        type: 'memory_growth',
        severity: 'medium',
        description: 'Failed to complete memory analysis',
        location: 'MemoryProfiler'
      });
    }

    return report;
  }

  /**
   * Optimize memory usage and cleanup
   */
  optimizeMemoryUsage(): MemoryOptimizationResult {
    const beforeUsage = this.getCurrentMemoryUsage();
    const optimizationsApplied: string[] = [];
    const details: string[] = [];

    this.logger.info('Starting memory optimization', {
      currentUsage: `${(beforeUsage.usedJSHeapSize / 1024 / 1024).toFixed(2)}MB`
    });

    try {
      // Force garbage collection if available
      if (this.forceGarbageCollection()) {
        optimizationsApplied.push('garbage_collection');
        details.push('Forced garbage collection');
      }

      // Clean up extension objects
      const extensionCleanup = this.cleanupExtensionObjects();
      if (extensionCleanup > 0) {
        optimizationsApplied.push('extension_object_cleanup');
        details.push(`Cleaned up ${extensionCleanup} extension objects`);
      }

      // Remove stale DOM nodes
      const domCleanup = this.removeStaleNodes();
      if (domCleanup > 0) {
        optimizationsApplied.push('dom_node_cleanup');
        details.push(`Removed ${domCleanup} stale DOM nodes`);
      }

      // Cleanup event listeners
      const listenerCleanup = this.cleanupEventListeners();
      if (listenerCleanup > 0) {
        optimizationsApplied.push('event_listener_cleanup');
        details.push(`Cleaned up ${listenerCleanup} event listeners`);
      }

      // Clear caches
      const cacheCleanup = this.clearCaches();
      if (cacheCleanup) {
        optimizationsApplied.push('cache_cleanup');
        details.push('Cleared internal caches');
      }

      // Optimize object registry
      const registryCleanup = this.cleanupObjectRegistry();
      if (registryCleanup > 0) {
        optimizationsApplied.push('object_registry_cleanup');
        details.push(`Cleaned up ${registryCleanup} registry entries`);
      }

      // Wait a moment for cleanup to complete
      setTimeout(() => {
        if (this.forceGarbageCollection()) {
          optimizationsApplied.push('final_garbage_collection');
        }
      }, 100);

    } catch (error) {
      this.logger.error('Memory optimization failed', { error });
      details.push(`Optimization error: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }

    const afterUsage = this.getCurrentMemoryUsage();
    const memoryFreed = beforeUsage.usedJSHeapSize - afterUsage.usedJSHeapSize;
    const success = memoryFreed > 0 || afterUsage.usedJSHeapSize < this.criticalThreshold;

    const result: MemoryOptimizationResult = {
      memoryFreed,
      beforeUsage,
      afterUsage,
      optimizationsApplied,
      success,
      details
    };

    this.logger.info('Memory optimization completed', {
      memoryFreed: `${(memoryFreed / 1024 / 1024).toFixed(2)}MB`,
      finalUsage: `${(afterUsage.usedJSHeapSize / 1024 / 1024).toFixed(2)}MB`,
      success,
      optimizations: optimizationsApplied.length
    });

    // Record optimization in history
    this.recordMemorySnapshot('cleanup', memoryFreed);

    return result;
  }

  /**
   * Register an object for tracking
   */
  registerObject(id: string, object: any, cleanupCallback?: () => void): void {
    this.objectRegistry.set(id, new WeakRef(object));
    if (cleanupCallback) {
      this.cleanupCallbacks.set(id, cleanupCallback);
    }
  }

  /**
   * Unregister an object
   */
  unregisterObject(id: string): void {
    this.objectRegistry.delete(id);
    this.cleanupCallbacks.delete(id);
  }

  /**
   * Set alert callback for memory threshold breaches
   */
  setAlertCallback(callback: (usage: MemoryUsage) => void): void {
    this.alertCallback = callback;
  }

  /**
   * Get memory usage history
   */
  getMemoryHistory(): MemorySnapshot[] {
    return [...this.memoryHistory];
  }

  /**
   * Get memory statistics
   */
  getMemoryStatistics(): {
    current: MemoryUsage;
    peak: number;
    average: number;
    threshold: number;
    utilization: number;
    trend: 'increasing' | 'decreasing' | 'stable';
  } {
    const current = this.getCurrentMemoryUsage();
    const recentHistory = this.memoryHistory.slice(-20);

    const peak = Math.max(...recentHistory.map(s => s.usage));
    const average = recentHistory.length > 0
      ? recentHistory.reduce((sum, s) => sum + s.usage, 0) / recentHistory.length
      : current.usedJSHeapSize;

    const utilization = (current.usedJSHeapSize / this.memoryThreshold) * 100;

    // Calculate trend
    let trend: 'increasing' | 'decreasing' | 'stable' = 'stable';
    if (recentHistory.length >= 5) {
      const firstHalf = recentHistory.slice(0, Math.floor(recentHistory.length / 2));
      const secondHalf = recentHistory.slice(Math.floor(recentHistory.length / 2));

      const firstAvg = firstHalf.reduce((sum, s) => sum + s.usage, 0) / firstHalf.length;
      const secondAvg = secondHalf.reduce((sum, s) => sum + s.usage, 0) / secondHalf.length;

      const difference = secondAvg - firstAvg;
      const threshold = average * 0.1; // 10% threshold

      if (difference > threshold) {
        trend = 'increasing';
      } else if (difference < -threshold) {
        trend = 'decreasing';
      }
    }

    return {
      current,
      peak,
      average,
      threshold: this.memoryThreshold,
      utilization,
      trend
    };
  }

  // Private methods

  private performMemoryCheck(): void {
    const currentUsage = this.getCurrentMemoryUsage();

    // Record snapshot
    this.recordMemorySnapshot('after_operation', currentUsage.usedJSHeapSize);

    // Check thresholds
    if (currentUsage.usedJSHeapSize > this.memoryThreshold) {
      this.handleMemoryThresholdExceeded(currentUsage);
    } else if (currentUsage.usedJSHeapSize > this.criticalThreshold) {
      this.handleMemoryWarning(currentUsage);
    }

    // Detect potential memory leaks
    if (this.memoryHistory.length >= 10) {
      this.checkForMemoryLeaks();
    }
  }

  private recordBaseline(): void {
    const baseline = this.getCurrentMemoryUsage();
    this.recordMemorySnapshot('baseline', baseline.usedJSHeapSize);
    this.logger.info('Memory baseline recorded', {
      usage: `${(baseline.usedJSHeapSize / 1024 / 1024).toFixed(2)}MB`
    });
  }

  private recordMemorySnapshot(type: MemorySnapshot['type'], usage: number, operation?: string): void {
    const snapshot: MemorySnapshot = {
      timestamp: Date.now(),
      usage,
      type,
      operation
    };

    this.memoryHistory.push(snapshot);

    // Keep history size manageable
    if (this.memoryHistory.length > this.maxHistorySize) {
      this.memoryHistory.shift();
    }
  }

  private handleMemoryThresholdExceeded(usage: MemoryUsage): void {
    this.logger.warn('Memory threshold exceeded', {
      current: `${(usage.usedJSHeapSize / 1024 / 1024).toFixed(2)}MB`,
      threshold: `${(this.memoryThreshold / 1024 / 1024).toFixed(2)}MB`,
      utilization: `${((usage.usedJSHeapSize / this.memoryThreshold) * 100).toFixed(1)}%`
    });

    // Trigger automatic optimization
    this.optimizeMemoryUsage();

    // Notify monitoring system
    if (this.alertCallback) {
      this.alertCallback(usage);
    }
  }

  private handleMemoryWarning(usage: MemoryUsage): void {
    this.logger.warn('Memory usage approaching threshold', {
      current: `${(usage.usedJSHeapSize / 1024 / 1024).toFixed(2)}MB`,
      threshold: `${(this.memoryThreshold / 1024 / 1024).toFixed(2)}MB`
    });
  }

  private checkForMemoryLeaks(): void {
    const recent = this.memoryHistory.slice(-10);
    const growthRate = this.calculateGrowthRate(recent);

    // Alert if consistent growth
    if (growthRate > 1024 * 1024) { // 1MB growth
      this.logger.warn('Potential memory leak detected', {
        growthRate: `${(growthRate / 1024 / 1024).toFixed(2)}MB per interval`
      });
    }
  }

  private analyzeMemoryGrowth(report: MemoryLeakReport): void {
    if (this.memoryHistory.length >= 5) {
      const recent = this.memoryHistory.slice(-5);
      const growthRate = this.calculateGrowthRate(recent);
      report.memoryGrowthRate = growthRate;

      if (growthRate > 2 * 1024 * 1024) { // 2MB growth
        report.potentialLeaks.push({
          type: 'memory_growth',
          severity: 'high',
          description: `Rapid memory growth: ${(growthRate / 1024 / 1024).toFixed(2)}MB per ${this.monitoringInterval/1000}s`,
          location: 'global',
          growth: growthRate
        });
      } else if (growthRate > 1024 * 1024) { // 1MB growth
        report.potentialLeaks.push({
          type: 'memory_growth',
          severity: 'medium',
          description: `Moderate memory growth: ${(growthRate / 1024 / 1024).toFixed(2)}MB per ${this.monitoringInterval/1000}s`,
          location: 'global',
          growth: growthRate
        });
      }
    }
  }

  private analyzeDOMNodeAccumulation(report: MemoryLeakReport): void {
    const nodeCount = this.countDOMNodes();

    if (nodeCount.truthtabNodes > 100) {
      report.potentialLeaks.push({
        type: 'dom_nodes',
        severity: nodeCount.truthtabNodes > 200 ? 'high' : 'medium',
        description: `${nodeCount.truthtabNodes} TruthTab DOM nodes detected`,
        location: 'DOM tree',
        size: nodeCount.truthtabNodes
      });
    }

    if (nodeCount.orphanedNodes > 50) {
      report.potentialLeaks.push({
        type: 'dom_nodes',
        severity: 'medium',
        description: `${nodeCount.orphanedNodes} orphaned DOM nodes detected`,
        location: 'DOM tree',
        size: nodeCount.orphanedNodes
      });
    }
  }

  private analyzeEventListenerLeaks(report: MemoryLeakReport): void {
    const listenerCount = this.countEventListeners();

    if (listenerCount.truthtabListeners > 50) {
      report.potentialLeaks.push({
        type: 'event_listeners',
        severity: listenerCount.truthtabListeners > 100 ? 'high' : 'medium',
        description: `${listenerCount.truthtabListeners} TruthTab event listeners active`,
        location: 'Event system',
        size: listenerCount.truthtabListeners
      });
    }
  }

  private analyzeObjectAccumulation(report: MemoryLeakReport): void {
    const extensionObjects = this.countExtensionObjects();
    const totalObjects = Object.values(extensionObjects).reduce((sum, count) => sum + count, 0);

    if (totalObjects > 20) {
      report.potentialLeaks.push({
        type: 'object_accumulation',
        severity: totalObjects > 50 ? 'high' : 'medium',
        description: `${totalObjects} extension objects in memory`,
        location: 'Extension objects',
        size: totalObjects
      });
    }

    // Check specific object types
    if (extensionObjects.floatingCards > 5) {
      report.potentialLeaks.push({
        type: 'object_accumulation',
        severity: 'medium',
        description: `${extensionObjects.floatingCards} floating cards active`,
        location: 'FloatingCard instances'
      });
    }
  }

  private analyzeShadowDOMLeaks(report: MemoryLeakReport): void {
    const shadowRoots = document.querySelectorAll('*').length;
    // This is a simplified check - in practice, you'd implement more sophisticated shadow DOM tracking
  }

  private generateRecommendations(report: MemoryLeakReport): void {
    const leakTypes = new Set(report.potentialLeaks.map(leak => leak.type));

    if (leakTypes.has('memory_growth')) {
      report.recommendations.push('Monitor for memory leaks in recent code changes');
      report.recommendations.push('Consider implementing more aggressive garbage collection');
    }

    if (leakTypes.has('dom_nodes')) {
      report.recommendations.push('Review DOM node cleanup in FloatingCard lifecycle');
      report.recommendations.push('Implement automatic cleanup for orphaned nodes');
    }

    if (leakTypes.has('event_listeners')) {
      report.recommendations.push('Audit event listener registration and cleanup');
      report.recommendations.push('Use AbortController for automatic listener cleanup');
    }

    if (leakTypes.has('object_accumulation')) {
      report.recommendations.push('Review object lifecycle management');
      report.recommendations.push('Implement object pooling for frequently created objects');
    }
  }

  private calculateOverallSeverity(leaks: MemoryLeak[]): 'low' | 'medium' | 'high' | 'critical' {
    if (leaks.some(leak => leak.severity === 'critical')) return 'critical';
    if (leaks.some(leak => leak.severity === 'high')) return 'high';
    if (leaks.some(leak => leak.severity === 'medium')) return 'medium';
    return 'low';
  }

  private calculateGrowthRate(snapshots: MemorySnapshot[]): number {
    if (snapshots.length < 2) return 0;

    const first = snapshots[0];
    const last = snapshots[snapshots.length - 1];
    const timeDiff = last.timestamp - first.timestamp;
    const memoryDiff = last.usage - first.usage;

    return timeDiff > 0 ? (memoryDiff / timeDiff) * this.monitoringInterval : 0;
  }

  private countExtensionObjects(): ExtensionObjectCount {
    return {
      floatingCards: document.querySelectorAll('.truthtab-floating-card').length,
      verificationResults: document.querySelectorAll('.truthtab-verification-results').length,
      sourcesList: document.querySelectorAll('.truthtab-sources-list').length,
      settingsPanels: document.querySelectorAll('.truthtab-settings-panel').length,
      contentScripts: document.querySelectorAll('[data-truthtab-script]').length
    };
  }

  private countDOMNodes(): DOMNodeCount {
    const allNodes = document.querySelectorAll('*').length;
    const truthtabNodes = document.querySelectorAll('[class*="truthtab"], [id*="truthtab"], [data-truthtab]').length;
    const orphanedNodes = this.findOrphanedNodes().length;
    const shadowRoots = this.countShadowRoots();

    return {
      totalNodes: allNodes,
      truthtabNodes,
      orphanedNodes,
      shadowRoots
    };
  }

  private countEventListeners(): EventListenerCount {
    // This is a simplified implementation
    // In practice, you'd need to track listeners more explicitly
    return {
      totalListeners: 0, // Would need custom tracking
      truthtabListeners: 0, // Would need custom tracking
      domListeners: 0,
      messageListeners: 0
    };
  }

  private findOrphanedNodes(): Element[] {
    const orphaned: Element[] = [];
    const truthtabNodes = document.querySelectorAll('[class*="truthtab"]');

    truthtabNodes.forEach(node => {
      if (!document.body.contains(node)) {
        orphaned.push(node);
      }
    });

    return orphaned;
  }

  private countShadowRoots(): number {
    let count = 0;
    const walker = document.createTreeWalker(
      document.body,
      NodeFilter.SHOW_ELEMENT,
      {
        acceptNode: (node) => {
          if ((node as Element).shadowRoot) {
            count++;
          }
          return NodeFilter.FILTER_ACCEPT;
        }
      }
    );

    while (walker.nextNode()) {
      // Count is incremented in acceptNode
    }

    return count;
  }

  private forceGarbageCollection(): boolean {
    if (typeof (window as any).gc === 'function') {
      try {
        (window as any).gc();
        return true;
      } catch (error) {
        this.logger.debug('Manual GC failed', { error });
      }
    }
    return false;
  }

  private cleanupExtensionObjects(): number {
    let cleaned = 0;

    // Remove hidden floating cards
    const hiddenCards = document.querySelectorAll('.truthtab-floating-card[style*="display: none"]');
    hiddenCards.forEach(card => {
      if (this.isOrphaned(card)) {
        card.remove();
        cleaned++;
      }
    });

    // Clean up stale verification results
    const staleResults = document.querySelectorAll('.truthtab-verification-results:not([data-active])');
    staleResults.forEach(result => {
      result.remove();
      cleaned++;
    });

    // Clean up empty containers
    const emptyContainers = document.querySelectorAll('.truthtab-container:empty');
    emptyContainers.forEach(container => {
      container.remove();
      cleaned++;
    });

    return cleaned;
  }

  private removeStaleNodes(): number {
    let removed = 0;
    const orphanedNodes = this.findOrphanedNodes();

    orphanedNodes.forEach(node => {
      try {
        node.remove();
        removed++;
      } catch (error) {
        // Node might already be removed
      }
    });

    return removed;
  }

  private cleanupEventListeners(): number {
    // Run registered cleanup callbacks
    let cleaned = 0;

    this.cleanupCallbacks.forEach((callback, id) => {
      try {
        callback();
        cleaned++;
      } catch (error) {
        this.logger.warn(`Cleanup callback failed for ${id}`, { error });
      }
    });

    return cleaned;
  }

  private clearCaches(): boolean {
    try {
      // Clear any internal caches
      this.objectRegistry.clear();
      this.cleanupCallbacks.clear();

      // Trim memory history if it's too large
      if (this.memoryHistory.length > 50) {
        this.memoryHistory = this.memoryHistory.slice(-50);
      }

      return true;
    } catch (error) {
      this.logger.error('Failed to clear caches', { error });
      return false;
    }
  }

  private cleanupObjectRegistry(): number {
    let cleaned = 0;

    // Remove dead weak references
    for (const [id, weakRef] of this.objectRegistry.entries()) {
      if (!weakRef.deref()) {
        this.objectRegistry.delete(id);
        this.cleanupCallbacks.delete(id);
        cleaned++;
      }
    }

    return cleaned;
  }

  private isOrphaned(element: Element): boolean {
    return !document.body.contains(element);
  }

  private setupPerformanceObserver(): void {
    if ('PerformanceObserver' in window) {
      try {
        const observer = new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            if (entry.entryType === 'memory') {
              // Handle memory performance entries if available
            }
          }
        });

        observer.observe({ entryTypes: ['measure', 'navigation'] });
      } catch (error) {
        this.logger.debug('PerformanceObserver setup failed', { error });
      }
    }
  }
}

// Export singleton instance
export const memoryProfiler = new MemoryProfiler();
/**
 * Settings Manager for TruthTab Chrome Extension
 * Handles user preferences storage, persistence, and Chrome sync
 */

import { Logger } from '@/shared/logger';
import { UserPreferences, DisplayPreferences, KeyboardShortcuts, CardPreferences } from '@/shared/types';

export interface SettingsChangeEvent {
  key: string;
  oldValue: any;
  newValue: any;
  preferences: UserPreferences;
}

export type SettingsChangeListener = (event: SettingsChangeEvent) => void;

export class SettingsManager {
  private static instance: SettingsManager;
  private logger: Logger;
  private changeListeners: Set<SettingsChangeListener> = new Set();
  private storageKey = 'truthtab_user_preferences';
  private defaultPreferences: UserPreferences;

  private constructor() {
    this.logger = new Logger('SettingsManager');
    this.defaultPreferences = this.createDefaultPreferences();
  }

  static getInstance(): SettingsManager {
    if (!SettingsManager.instance) {
      SettingsManager.instance = new SettingsManager();
    }
    return SettingsManager.instance;
  }

  /**
   * Get current user preferences, with fallback to defaults
   */
  async getPreferences(): Promise<UserPreferences> {
    try {
      // Try Chrome sync storage first for cross-device sync
      const syncResult = await chrome.storage.sync.get(this.storageKey);
      if (syncResult[this.storageKey]) {
        const preferences = this.validateAndMergePreferences(syncResult[this.storageKey]);
        this.logger.debug('Loaded preferences from sync storage', preferences);
        return preferences;
      }

      // Fallback to local storage
      const localResult = await chrome.storage.local.get(this.storageKey);
      if (localResult[this.storageKey]) {
        const preferences = this.validateAndMergePreferences(localResult[this.storageKey]);
        this.logger.debug('Loaded preferences from local storage', preferences);
        return preferences;
      }

      // Return defaults if no stored preferences
      this.logger.debug('No stored preferences found, using defaults');
      return this.defaultPreferences;

    } catch (error) {
      this.logger.error('Failed to load preferences, using defaults', { error });
      return this.defaultPreferences;
    }
  }

  /**
   * Save user preferences to both sync and local storage
   */
  async savePreferences(preferences: UserPreferences): Promise<void> {
    try {
      const validatedPreferences = this.validateAndMergePreferences(preferences);

      // Save to both sync and local storage for redundancy
      await Promise.all([
        chrome.storage.sync.set({ [this.storageKey]: validatedPreferences }),
        chrome.storage.local.set({ [this.storageKey]: validatedPreferences })
      ]);

      this.logger.debug('Preferences saved successfully', validatedPreferences);

    } catch (error) {
      this.logger.error('Failed to save preferences', { error, preferences });
      throw new Error('Failed to save preferences');
    }
  }

  /**
   * Update a specific preference value
   */
  async updatePreference<K extends keyof UserPreferences>(
    key: K,
    value: UserPreferences[K]
  ): Promise<void> {
    const currentPreferences = await this.getPreferences();
    const oldValue = currentPreferences[key];

    const updatedPreferences = {
      ...currentPreferences,
      [key]: value
    };

    await this.savePreferences(updatedPreferences);

    // Notify listeners of the change
    const changeEvent: SettingsChangeEvent = {
      key,
      oldValue,
      newValue: value,
      preferences: updatedPreferences
    };

    this.notifyChangeListeners(changeEvent);
  }

  /**
   * Update nested preference value (e.g., displayPreferences.cardSize)
   */
  async updateNestedPreference<T extends keyof UserPreferences, K extends keyof UserPreferences[T]>(
    section: T,
    key: K,
    value: UserPreferences[T][K]
  ): Promise<void> {
    const currentPreferences = await this.getPreferences();
    const oldValue = (currentPreferences[section] as any)[key];

    const updatedPreferences = {
      ...currentPreferences,
      [section]: {
        ...currentPreferences[section],
        [key]: value
      }
    };

    await this.savePreferences(updatedPreferences);

    // Notify listeners of the change
    const changeEvent: SettingsChangeEvent = {
      key: `${String(section)}.${String(key)}`,
      oldValue,
      newValue: value,
      preferences: updatedPreferences
    };

    this.notifyChangeListeners(changeEvent);
  }

  /**
   * Reset preferences to defaults
   */
  async resetToDefaults(): Promise<void> {
    const oldPreferences = await this.getPreferences();
    await this.savePreferences(this.defaultPreferences);

    // Notify listeners of the reset
    const changeEvent: SettingsChangeEvent = {
      key: 'reset',
      oldValue: oldPreferences,
      newValue: this.defaultPreferences,
      preferences: this.defaultPreferences
    };

    this.notifyChangeListeners(changeEvent);
    this.logger.info('Preferences reset to defaults');
  }

  /**
   * Export preferences as JSON string
   */
  async exportPreferences(): Promise<string> {
    const preferences = await this.getPreferences();
    return JSON.stringify(preferences, null, 2);
  }

  /**
   * Import preferences from JSON string
   */
  async importPreferences(jsonString: string): Promise<void> {
    try {
      const importedPreferences = JSON.parse(jsonString);
      const validatedPreferences = this.validateAndMergePreferences(importedPreferences);

      const oldPreferences = await this.getPreferences();
      await this.savePreferences(validatedPreferences);

      // Notify listeners of the import
      const changeEvent: SettingsChangeEvent = {
        key: 'import',
        oldValue: oldPreferences,
        newValue: validatedPreferences,
        preferences: validatedPreferences
      };

      this.notifyChangeListeners(changeEvent);
      this.logger.info('Preferences imported successfully');

    } catch (error) {
      this.logger.error('Failed to import preferences', { error });
      throw new Error('Invalid preferences format');
    }
  }

  /**
   * Add a listener for preference changes
   */
  addChangeListener(listener: SettingsChangeListener): () => void {
    this.changeListeners.add(listener);

    // Return unsubscribe function
    return () => {
      this.changeListeners.delete(listener);
    };
  }

  /**
   * Get default preferences
   */
  getDefaultPreferences(): UserPreferences {
    return { ...this.defaultPreferences };
  }

  /**
   * Check if a keyboard shortcut is valid
   */
  validateKeyboardShortcut(shortcut: string): boolean {
    // Basic validation for keyboard shortcuts
    const validPattern = /^(Ctrl\+|Alt\+|Shift\+)*(Key[A-Z]|Digit[0-9]|[A-Z]|F[1-9][0-9]?|Escape|Enter|Space|Tab)$/i;
    return validPattern.test(shortcut);
  }

  // Private methods

  private createDefaultPreferences(): UserPreferences {
    return {
      verificationSensitivity: 70,
      claimDetectionThreshold: 60,

      displayPreferences: {
        informationDensity: 'normal',
        maxSourcesDisplayed: 7,
        cardSize: 'medium',
        rememberPosition: true,
        snapToEdges: true,
        theme: 'auto',
        enableAnimations: true
      },

      keyboardShortcuts: {
        factCheckSelection: 'Ctrl+Shift+F',
        toggleFactCheckMode: 'Ctrl+Shift+T',
        toggleFloatingCard: 'Ctrl+Shift+C',
        closeFloatingCard: 'Escape'
      },

      showBiasIndicators: true,
      showSourceCount: true,
      showDisclaimers: true,
      showTimestamps: false,

      cardPreferences: {
        defaultPosition: 'smart',
        autoHideDelay: 0,
        minimizeOnOutsideClick: false,
        showProgressIndicators: true,
        enableDragging: true
      }
    };
  }

  private validateAndMergePreferences(preferences: Partial<UserPreferences>): UserPreferences {
    // Merge with defaults to ensure all required fields are present
    const merged = {
      ...this.defaultPreferences,
      ...preferences,

      displayPreferences: {
        ...this.defaultPreferences.displayPreferences,
        ...(preferences.displayPreferences || {})
      },

      keyboardShortcuts: {
        ...this.defaultPreferences.keyboardShortcuts,
        ...(preferences.keyboardShortcuts || {})
      },

      cardPreferences: {
        ...this.defaultPreferences.cardPreferences,
        ...(preferences.cardPreferences || {})
      }
    };

    // Validate and clamp values
    merged.verificationSensitivity = Math.max(0, Math.min(100, merged.verificationSensitivity));
    merged.claimDetectionThreshold = Math.max(0, Math.min(100, merged.claimDetectionThreshold));
    merged.displayPreferences.maxSourcesDisplayed = Math.max(1, Math.min(20, merged.displayPreferences.maxSourcesDisplayed));
    merged.cardPreferences.autoHideDelay = Math.max(0, merged.cardPreferences.autoHideDelay);

    // Validate enums
    const validInformationDensities = ['compact', 'normal', 'detailed'];
    if (!validInformationDensities.includes(merged.displayPreferences.informationDensity)) {
      merged.displayPreferences.informationDensity = 'normal';
    }

    const validCardSizes = ['small', 'medium', 'large'];
    if (!validCardSizes.includes(merged.displayPreferences.cardSize)) {
      merged.displayPreferences.cardSize = 'medium';
    }

    const validThemes = ['auto', 'light', 'dark'];
    if (!validThemes.includes(merged.displayPreferences.theme)) {
      merged.displayPreferences.theme = 'auto';
    }

    const validPositions = ['smart', 'top-left', 'top-right', 'bottom-left', 'bottom-right', 'center'];
    if (!validPositions.includes(merged.cardPreferences.defaultPosition)) {
      merged.cardPreferences.defaultPosition = 'smart';
    }

    return merged;
  }

  private notifyChangeListeners(event: SettingsChangeEvent): void {
    this.changeListeners.forEach(listener => {
      try {
        listener(event);
      } catch (error) {
        this.logger.error('Error in settings change listener', { error, event });
      }
    });
  }
}

// Export singleton instance
export const settingsManager = SettingsManager.getInstance();
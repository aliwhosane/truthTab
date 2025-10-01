/**
 * Unit tests for SettingsManager
 * Testing user preferences storage, persistence, and Chrome sync
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { SettingsManager, settingsManager } from '@/utils/settings-manager';
import { UserPreferences } from '@/shared/types';

// Mock Chrome APIs
const mockChromeStorage = {
  sync: {
    get: vi.fn(),
    set: vi.fn()
  },
  local: {
    get: vi.fn(),
    set: vi.fn()
  }
};

global.chrome = {
  storage: mockChromeStorage
} as any;

describe('SettingsManager', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    // Default mock responses
    mockChromeStorage.sync.get.mockResolvedValue({});
    mockChromeStorage.local.get.mockResolvedValue({});
    mockChromeStorage.sync.set.mockResolvedValue(undefined);
    mockChromeStorage.local.set.mockResolvedValue(undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('getPreferences', () => {
    it('should return default preferences when no stored preferences exist', async () => {
      const preferences = await settingsManager.getPreferences();

      expect(preferences).toBeDefined();
      expect(preferences.verificationSensitivity).toBe(70);
      expect(preferences.displayPreferences.cardSize).toBe('medium');
      expect(preferences.keyboardShortcuts.factCheckSelection).toBe('Ctrl+Shift+F');
    });

    it('should load preferences from sync storage when available', async () => {
      const storedPreferences: Partial<UserPreferences> = {
        verificationSensitivity: 85,
        showBiasIndicators: false,
        displayPreferences: {
          cardSize: 'large',
          theme: 'dark',
          informationDensity: 'detailed',
          maxSourcesDisplayed: 10,
          rememberPosition: false,
          snapToEdges: false,
          enableAnimations: false
        }
      };

      mockChromeStorage.sync.get.mockResolvedValue({
        truthtab_user_preferences: storedPreferences
      });

      const preferences = await settingsManager.getPreferences();

      expect(preferences.verificationSensitivity).toBe(85);
      expect(preferences.showBiasIndicators).toBe(false);
      expect(preferences.displayPreferences.cardSize).toBe('large');
      expect(preferences.displayPreferences.theme).toBe('dark');
    });

    it('should fallback to local storage if sync storage is empty', async () => {
      const storedPreferences: Partial<UserPreferences> = {
        verificationSensitivity: 60,
        showTimestamps: true
      };

      mockChromeStorage.sync.get.mockResolvedValue({});
      mockChromeStorage.local.get.mockResolvedValue({
        truthtab_user_preferences: storedPreferences
      });

      const preferences = await settingsManager.getPreferences();

      expect(preferences.verificationSensitivity).toBe(60);
      expect(preferences.showTimestamps).toBe(true);
    });

    it('should merge stored preferences with defaults', async () => {
      const partialPreferences: Partial<UserPreferences> = {
        verificationSensitivity: 90,
        displayPreferences: {
          cardSize: 'small'
        } as any
      };

      mockChromeStorage.sync.get.mockResolvedValue({
        truthtab_user_preferences: partialPreferences
      });

      const preferences = await settingsManager.getPreferences();

      // Should have custom value
      expect(preferences.verificationSensitivity).toBe(90);
      expect(preferences.displayPreferences.cardSize).toBe('small');

      // Should have default values for missing fields
      expect(preferences.showBiasIndicators).toBe(true);
      expect(preferences.displayPreferences.theme).toBe('auto');
      expect(preferences.keyboardShortcuts.factCheckSelection).toBe('Ctrl+Shift+F');
    });
  });

  describe('savePreferences', () => {
    it('should save preferences to both sync and local storage', async () => {
      const preferences = await settingsManager.getPreferences();
      preferences.verificationSensitivity = 80;

      await settingsManager.savePreferences(preferences);

      expect(mockChromeStorage.sync.set).toHaveBeenCalledWith({
        truthtab_user_preferences: preferences
      });
      expect(mockChromeStorage.local.set).toHaveBeenCalledWith({
        truthtab_user_preferences: preferences
      });
    });

    it('should validate and clamp values', async () => {
      const invalidPreferences = {
        ...await settingsManager.getPreferences(),
        verificationSensitivity: 150, // Out of range
        claimDetectionThreshold: -10, // Out of range
        displayPreferences: {
          ...await settingsManager.getPreferences().then(p => p.displayPreferences),
          maxSourcesDisplayed: 50, // Out of range
          cardSize: 'invalid' as any
        }
      };

      await settingsManager.savePreferences(invalidPreferences);

      const savedCall = mockChromeStorage.sync.set.mock.calls[0][0];
      const savedPreferences = savedCall.truthtab_user_preferences;

      expect(savedPreferences.verificationSensitivity).toBe(100); // Clamped to max
      expect(savedPreferences.claimDetectionThreshold).toBe(0); // Clamped to min
      expect(savedPreferences.displayPreferences.maxSourcesDisplayed).toBe(20); // Clamped to max
      expect(savedPreferences.displayPreferences.cardSize).toBe('medium'); // Reset to default
    });
  });

  describe('updatePreference', () => {
    it('should update individual preference values', async () => {
      const changeListener = vi.fn();
      settingsManager.addChangeListener(changeListener);

      await settingsManager.updatePreference('verificationSensitivity', 95);

      expect(changeListener).toHaveBeenCalledWith({
        key: 'verificationSensitivity',
        oldValue: 70, // Default value
        newValue: 95,
        preferences: expect.objectContaining({
          verificationSensitivity: 95
        })
      });
    });
  });

  describe('updateNestedPreference', () => {
    it('should update nested preference values', async () => {
      const changeListener = vi.fn();
      settingsManager.addChangeListener(changeListener);

      await settingsManager.updateNestedPreference('displayPreferences', 'cardSize', 'large');

      expect(changeListener).toHaveBeenCalledWith({
        key: 'displayPreferences.cardSize',
        oldValue: 'medium', // Default value
        newValue: 'large',
        preferences: expect.objectContaining({
          displayPreferences: expect.objectContaining({
            cardSize: 'large'
          })
        })
      });
    });
  });

  describe('resetToDefaults', () => {
    it('should reset all preferences to default values', async () => {
      // First set some custom values
      await settingsManager.updatePreference('verificationSensitivity', 90);
      await settingsManager.updatePreference('showBiasIndicators', false);

      // Then reset
      const changeListener = vi.fn();
      settingsManager.addChangeListener(changeListener);

      await settingsManager.resetToDefaults();

      const preferences = await settingsManager.getPreferences();
      expect(preferences.verificationSensitivity).toBe(70);
      expect(preferences.showBiasIndicators).toBe(true);

      expect(changeListener).toHaveBeenCalledWith({
        key: 'reset',
        oldValue: expect.any(Object),
        newValue: expect.objectContaining({
          verificationSensitivity: 70,
          showBiasIndicators: true
        }),
        preferences: expect.any(Object)
      });
    });
  });

  describe('exportPreferences', () => {
    it('should export preferences as JSON string', async () => {
      const exported = await settingsManager.exportPreferences();
      const parsed = JSON.parse(exported);

      expect(parsed).toHaveProperty('verificationSensitivity');
      expect(parsed).toHaveProperty('displayPreferences');
      expect(parsed).toHaveProperty('keyboardShortcuts');
    });
  });

  describe('importPreferences', () => {
    it('should import valid preferences from JSON string', async () => {
      const importData = {
        verificationSensitivity: 85,
        showBiasIndicators: false,
        displayPreferences: {
          cardSize: 'large',
          theme: 'dark'
        }
      };

      await settingsManager.importPreferences(JSON.stringify(importData));

      const preferences = await settingsManager.getPreferences();
      expect(preferences.verificationSensitivity).toBe(85);
      expect(preferences.showBiasIndicators).toBe(false);
      expect(preferences.displayPreferences.cardSize).toBe('large');
    });

    it('should throw error for invalid JSON', async () => {
      await expect(settingsManager.importPreferences('invalid json')).rejects.toThrow('Invalid preferences format');
    });
  });

  describe('validateKeyboardShortcut', () => {
    it('should validate correct keyboard shortcuts', () => {
      expect(settingsManager.validateKeyboardShortcut('Ctrl+Shift+F')).toBe(true);
      expect(settingsManager.validateKeyboardShortcut('Alt+A')).toBe(true);
      expect(settingsManager.validateKeyboardShortcut('Escape')).toBe(true);
      expect(settingsManager.validateKeyboardShortcut('F1')).toBe(true);
    });

    it('should reject invalid keyboard shortcuts', () => {
      expect(settingsManager.validateKeyboardShortcut('InvalidKey')).toBe(false);
      expect(settingsManager.validateKeyboardShortcut('Ctrl+')).toBe(false);
      expect(settingsManager.validateKeyboardShortcut('')).toBe(false);
    });
  });

  describe('change listeners', () => {
    it('should notify listeners of preference changes', async () => {
      const listener1 = vi.fn();
      const listener2 = vi.fn();

      settingsManager.addChangeListener(listener1);
      const unsubscribe = settingsManager.addChangeListener(listener2);

      await settingsManager.updatePreference('verificationSensitivity', 85);

      expect(listener1).toHaveBeenCalledTimes(1);
      expect(listener2).toHaveBeenCalledTimes(1);

      // Unsubscribe one listener
      unsubscribe();

      await settingsManager.updatePreference('showBiasIndicators', false);

      expect(listener1).toHaveBeenCalledTimes(2);
      expect(listener2).toHaveBeenCalledTimes(1); // Should not be called again
    });

    it('should handle listener errors gracefully', async () => {
      const errorListener = vi.fn().mockImplementation(() => {
        throw new Error('Listener error');
      });
      const normalListener = vi.fn();

      settingsManager.addChangeListener(errorListener);
      settingsManager.addChangeListener(normalListener);

      // Should not throw despite listener error
      await expect(settingsManager.updatePreference('verificationSensitivity', 75)).resolves.not.toThrow();

      expect(errorListener).toHaveBeenCalled();
      expect(normalListener).toHaveBeenCalled();
    });
  });
});
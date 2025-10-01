/**
 * Settings Panel Component for TruthTab Chrome Extension
 * Provides comprehensive user preferences interface
 */

import { Logger } from '@/shared/logger';
import { UserPreferences } from '@/shared/types';
import { settingsManager, SettingsChangeEvent } from '@/utils/settings-manager';

export interface SettingsPanelState {
  isVisible: boolean;
  isLoading: boolean;
  currentTab: string;
  hasUnsavedChanges: boolean;
  preferences: UserPreferences;
}

export class SettingsPanel {
  private element: HTMLElement;
  private logger: Logger;
  private state: SettingsPanelState;
  private unsubscribeSettings: (() => void) | null = null;

  constructor() {
    this.logger = new Logger('SettingsPanel');

    this.state = {
      isVisible: false,
      isLoading: true,
      currentTab: 'general',
      hasUnsavedChanges: false,
      preferences: settingsManager.getDefaultPreferences()
    };

    this.element = this.createPanelElement();
    this.injectStyles();
    this.setupEventListeners();
    this.loadPreferences();

    this.logger.debug('SettingsPanel component initialized');
  }

  private createPanelElement(): HTMLElement {
    const panel = document.createElement('div');
    panel.className = 'truthtab-settings-panel';
    panel.style.display = 'none';
    panel.innerHTML = this.getPanelTemplate();

    // Append to body for modal behavior
    document.body.appendChild(panel);

    return panel;
  }

  private getPanelTemplate(): string {
    return `
      <div class="truthtab-settings-backdrop">
        <div class="truthtab-settings-modal">
          <div class="truthtab-settings-header">
            <div class="truthtab-settings-title">
              <span class="truthtab-settings-icon">⚙️</span>
              <h2>TruthTab Settings</h2>
            </div>
            <button class="truthtab-settings-close" aria-label="Close settings" data-action="close">
              <span class="truthtab-close-icon">×</span>
            </button>
          </div>

          <div class="truthtab-settings-content">
            <div class="truthtab-settings-tabs">
              <button class="truthtab-tab-button active" data-tab="general">
                <span class="truthtab-tab-icon">🔧</span>
                General
              </button>
              <button class="truthtab-tab-button" data-tab="verification">
                <span class="truthtab-tab-icon">✓</span>
                Verification
              </button>
              <button class="truthtab-tab-button" data-tab="display">
                <span class="truthtab-tab-icon">🎨</span>
                Display
              </button>
              <button class="truthtab-tab-button" data-tab="shortcuts">
                <span class="truthtab-tab-icon">⌨️</span>
                Shortcuts
              </button>
            </div>

            <div class="truthtab-settings-panels">
              <!-- General Settings -->
              <div class="truthtab-settings-panel" data-panel="general">
                <div class="truthtab-setting-group">
                  <h3>Content Display</h3>
                  <div class="truthtab-setting-item">
                    <label class="truthtab-setting-label">
                      <input type="checkbox" data-setting="showBiasIndicators" class="truthtab-checkbox">
                      <span class="truthtab-checkmark"></span>
                      Show source bias indicators
                    </label>
                    <p class="truthtab-setting-description">Display political bias labels for news sources</p>
                  </div>
                  <div class="truthtab-setting-item">
                    <label class="truthtab-setting-label">
                      <input type="checkbox" data-setting="showSourceCount" class="truthtab-checkbox">
                      <span class="truthtab-checkmark"></span>
                      Show source count
                    </label>
                    <p class="truthtab-setting-description">Display number of sources used for verification</p>
                  </div>
                  <div class="truthtab-setting-item">
                    <label class="truthtab-setting-label">
                      <input type="checkbox" data-setting="showDisclaimers" class="truthtab-checkbox">
                      <span class="truthtab-checkmark"></span>
                      Show breaking news disclaimers
                    </label>
                    <p class="truthtab-setting-description">Display warnings for rapidly updating stories</p>
                  </div>
                  <div class="truthtab-setting-item">
                    <label class="truthtab-setting-label">
                      <input type="checkbox" data-setting="showTimestamps" class="truthtab-checkbox">
                      <span class="truthtab-checkmark"></span>
                      Show verification timestamps
                    </label>
                    <p class="truthtab-setting-description">Display when fact-checking was performed</p>
                  </div>
                </div>
              </div>

              <!-- Verification Settings -->
              <div class="truthtab-settings-panel" data-panel="verification" style="display: none;">
                <div class="truthtab-setting-group">
                  <h3>Verification Sensitivity</h3>
                  <div class="truthtab-setting-item">
                    <label class="truthtab-setting-label">
                      Sensitivity Level: <span class="truthtab-slider-value" data-value="verificationSensitivity">70</span>%
                    </label>
                    <input type="range"
                           data-setting="verificationSensitivity"
                           class="truthtab-slider"
                           min="0" max="100" step="5" value="70">
                    <div class="truthtab-slider-labels">
                      <span>Conservative</span>
                      <span>Balanced</span>
                      <span>Aggressive</span>
                    </div>
                    <p class="truthtab-setting-description">Higher sensitivity detects more claims but may include opinions</p>
                  </div>

                  <div class="truthtab-setting-item">
                    <label class="truthtab-setting-label">
                      Claim Detection Threshold: <span class="truthtab-slider-value" data-value="claimDetectionThreshold">60</span>%
                    </label>
                    <input type="range"
                           data-setting="claimDetectionThreshold"
                           class="truthtab-slider"
                           min="0" max="100" step="5" value="60">
                    <div class="truthtab-slider-labels">
                      <span>Permissive</span>
                      <span>Standard</span>
                      <span>Strict</span>
                    </div>
                    <p class="truthtab-setting-description">Minimum confidence required to identify a factual claim</p>
                  </div>
                </div>
              </div>

              <!-- Display Settings -->
              <div class="truthtab-settings-panel" data-panel="display" style="display: none;">
                <div class="truthtab-setting-group">
                  <h3>Card Appearance</h3>
                  <div class="truthtab-setting-item">
                    <label class="truthtab-setting-label">Information Density</label>
                    <select data-setting="displayPreferences.informationDensity" class="truthtab-select">
                      <option value="compact">Compact - Essential info only</option>
                      <option value="normal" selected>Normal - Balanced detail</option>
                      <option value="detailed">Detailed - Full information</option>
                    </select>
                  </div>

                  <div class="truthtab-setting-item">
                    <label class="truthtab-setting-label">Card Size</label>
                    <select data-setting="displayPreferences.cardSize" class="truthtab-select">
                      <option value="small">Small (280px)</option>
                      <option value="medium" selected>Medium (320px)</option>
                      <option value="large">Large (400px)</option>
                    </select>
                  </div>

                  <div class="truthtab-setting-item">
                    <label class="truthtab-setting-label">
                      Maximum Sources: <span class="truthtab-slider-value" data-value="displayPreferences.maxSourcesDisplayed">7</span>
                    </label>
                    <input type="range"
                           data-setting="displayPreferences.maxSourcesDisplayed"
                           class="truthtab-slider"
                           min="3" max="15" step="1" value="7">
                  </div>

                  <div class="truthtab-setting-item">
                    <label class="truthtab-setting-label">Theme</label>
                    <select data-setting="displayPreferences.theme" class="truthtab-select">
                      <option value="auto" selected>Auto (Follow system)</option>
                      <option value="light">Light</option>
                      <option value="dark">Dark</option>
                    </select>
                  </div>
                </div>

                <div class="truthtab-setting-group">
                  <h3>Card Behavior</h3>
                  <div class="truthtab-setting-item">
                    <label class="truthtab-setting-label">Default Position</label>
                    <select data-setting="cardPreferences.defaultPosition" class="truthtab-select">
                      <option value="smart" selected>Smart positioning</option>
                      <option value="top-left">Top Left</option>
                      <option value="top-right">Top Right</option>
                      <option value="bottom-left">Bottom Left</option>
                      <option value="bottom-right">Bottom Right</option>
                      <option value="center">Center</option>
                    </select>
                  </div>

                  <div class="truthtab-setting-item">
                    <label class="truthtab-setting-label">
                      <input type="checkbox" data-setting="displayPreferences.rememberPosition" class="truthtab-checkbox">
                      <span class="truthtab-checkmark"></span>
                      Remember card position
                    </label>
                  </div>

                  <div class="truthtab-setting-item">
                    <label class="truthtab-setting-label">
                      <input type="checkbox" data-setting="displayPreferences.snapToEdges" class="truthtab-checkbox">
                      <span class="truthtab-checkmark"></span>
                      Snap to screen edges
                    </label>
                  </div>

                  <div class="truthtab-setting-item">
                    <label class="truthtab-setting-label">
                      <input type="checkbox" data-setting="cardPreferences.enableDragging" class="truthtab-checkbox">
                      <span class="truthtab-checkmark"></span>
                      Enable card dragging
                    </label>
                  </div>
                </div>
              </div>

              <!-- Keyboard Shortcuts -->
              <div class="truthtab-settings-panel" data-panel="shortcuts" style="display: none;">
                <div class="truthtab-setting-group">
                  <h3>Keyboard Shortcuts</h3>
                  <div class="truthtab-setting-item">
                    <label class="truthtab-setting-label">Fact-check selection</label>
                    <input type="text"
                           data-setting="keyboardShortcuts.factCheckSelection"
                           class="truthtab-shortcut-input"
                           value="Ctrl+Shift+F"
                           placeholder="Click to record shortcut">
                  </div>

                  <div class="truthtab-setting-item">
                    <label class="truthtab-setting-label">Toggle fact-check mode</label>
                    <input type="text"
                           data-setting="keyboardShortcuts.toggleFactCheckMode"
                           class="truthtab-shortcut-input"
                           value="Ctrl+Shift+T"
                           placeholder="Click to record shortcut">
                  </div>

                  <div class="truthtab-setting-item">
                    <label class="truthtab-setting-label">Toggle floating card</label>
                    <input type="text"
                           data-setting="keyboardShortcuts.toggleFloatingCard"
                           class="truthtab-shortcut-input"
                           value="Ctrl+Shift+C"
                           placeholder="Click to record shortcut">
                  </div>

                  <div class="truthtab-setting-item">
                    <label class="truthtab-setting-label">Close floating card</label>
                    <input type="text"
                           data-setting="keyboardShortcuts.closeFloatingCard"
                           class="truthtab-shortcut-input"
                           value="Escape"
                           placeholder="Click to record shortcut">
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div class="truthtab-settings-footer">
            <div class="truthtab-settings-actions">
              <button class="truthtab-btn truthtab-btn-secondary" data-action="reset">
                Reset to Defaults
              </button>
              <button class="truthtab-btn truthtab-btn-secondary" data-action="export">
                Export Settings
              </button>
              <button class="truthtab-btn truthtab-btn-secondary" data-action="import">
                Import Settings
              </button>
              <button class="truthtab-btn truthtab-btn-primary" data-action="save">
                Save Changes
              </button>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  private async loadPreferences(): Promise<void> {
    try {
      this.state.isLoading = true;
      const preferences = await settingsManager.getPreferences();
      this.state.preferences = preferences;
      this.updateUIFromPreferences();
    } catch (error) {
      this.logger.error('Failed to load preferences', { error });
    } finally {
      this.state.isLoading = false;
    }
  }

  private updateUIFromPreferences(): void {
    // Update checkboxes
    const checkboxes = this.element.querySelectorAll('input[type="checkbox"][data-setting]');
    checkboxes.forEach(checkbox => {
      const input = checkbox as HTMLInputElement;
      const setting = input.getAttribute('data-setting');
      if (setting) {
        const value = this.getNestedValue(this.state.preferences, setting);
        input.checked = Boolean(value);
      }
    });

    // Update sliders and their value displays
    const sliders = this.element.querySelectorAll('input[type="range"][data-setting]');
    sliders.forEach(slider => {
      const input = slider as HTMLInputElement;
      const setting = input.getAttribute('data-setting');
      if (setting) {
        const value = this.getNestedValue(this.state.preferences, setting);
        input.value = String(value);

        // Update value display
        const valueDisplay = this.element.querySelector(`[data-value="${setting}"]`);
        if (valueDisplay) {
          valueDisplay.textContent = String(value);
        }
      }
    });

    // Update selects
    const selects = this.element.querySelectorAll('select[data-setting]');
    selects.forEach(select => {
      const selectElement = select as HTMLSelectElement;
      const setting = selectElement.getAttribute('data-setting');
      if (setting) {
        const value = this.getNestedValue(this.state.preferences, setting);
        selectElement.value = String(value);
      }
    });

    // Update shortcut inputs
    const shortcutInputs = this.element.querySelectorAll('.truthtab-shortcut-input[data-setting]');
    shortcutInputs.forEach(input => {
      const inputElement = input as HTMLInputElement;
      const setting = inputElement.getAttribute('data-setting');
      if (setting) {
        const value = this.getNestedValue(this.state.preferences, setting);
        inputElement.value = String(value);
      }
    });
  }

  private getNestedValue(obj: any, path: string): any {
    return path.split('.').reduce((current, key) => current?.[key], obj);
  }

  private setNestedValue(obj: any, path: string, value: any): void {
    const keys = path.split('.');
    const lastKey = keys.pop();
    const target = keys.reduce((current, key) => {
      if (!current[key]) current[key] = {};
      return current[key];
    }, obj);

    if (lastKey) {
      target[lastKey] = value;
    }
  }

  public show(): void {
    this.state.isVisible = true;
    this.element.style.display = 'block';
    this.loadPreferences();

    // Focus trap and accessibility
    const firstFocusable = this.element.querySelector('button, input, select') as HTMLElement;
    if (firstFocusable) {
      firstFocusable.focus();
    }

    this.logger.debug('Settings panel shown');
  }

  public hide(): void {
    this.state.isVisible = false;
    this.element.style.display = 'none';
    this.logger.debug('Settings panel hidden');
  }

  public getElement(): HTMLElement {
    return this.element;
  }

  public destroy(): void {
    if (this.unsubscribeSettings) {
      this.unsubscribeSettings();
    }

    if (this.element && this.element.parentNode) {
      this.element.parentNode.removeChild(this.element);
    }

    const styleElement = document.getElementById('truthtab-settings-panel-styles');
    if (styleElement) {
      styleElement.remove();
    }

    this.logger.debug('SettingsPanel destroyed');
  }

  private setupEventListeners(): void {
    // Tab switching
    const tabButtons = this.element.querySelectorAll('.truthtab-tab-button');
    tabButtons.forEach(button => {
      button.addEventListener('click', (e) => {
        const target = e.target as HTMLElement;
        const tab = target.getAttribute('data-tab') || target.closest('[data-tab]')?.getAttribute('data-tab');
        if (tab) {
          this.switchTab(tab);
        }
      });
    });

    // Setting changes
    this.element.addEventListener('change', (e) => {
      const target = e.target as HTMLInputElement | HTMLSelectElement;
      const setting = target.getAttribute('data-setting');
      if (setting) {
        this.handleSettingChange(setting, target);
      }
    });

    // Slider input events for real-time feedback
    this.element.addEventListener('input', (e) => {
      const target = e.target as HTMLInputElement;
      if (target.type === 'range') {
        const setting = target.getAttribute('data-setting');
        if (setting) {
          // Update value display
          const valueDisplay = this.element.querySelector(`[data-value="${setting}"]`);
          if (valueDisplay) {
            valueDisplay.textContent = target.value;
          }
        }
      }
    });

    // Action buttons
    const actionButtons = this.element.querySelectorAll('[data-action]');
    actionButtons.forEach(button => {
      button.addEventListener('click', (e) => {
        const action = (e.target as HTMLElement).getAttribute('data-action');
        this.handleAction(action);
      });
    });

    // Keyboard shortcut recording
    const shortcutInputs = this.element.querySelectorAll('.truthtab-shortcut-input');
    shortcutInputs.forEach(input => {
      input.addEventListener('focus', () => {
        (input as HTMLInputElement).placeholder = 'Press keys for shortcut...';
      });

      input.addEventListener('keydown', (e) => {
        e.preventDefault();
        this.recordKeyboardShortcut(e as KeyboardEvent, input as HTMLInputElement);
      });

      input.addEventListener('blur', () => {
        (input as HTMLInputElement).placeholder = 'Click to record shortcut';
      });
    });

    // Close on backdrop click
    const backdrop = this.element.querySelector('.truthtab-settings-backdrop');
    if (backdrop) {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) {
          this.hide();
        }
      });
    }

    // Escape key to close
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.state.isVisible) {
        this.hide();
      }
    });

    // Listen for settings changes from other sources
    this.unsubscribeSettings = settingsManager.addChangeListener((event) => {
      this.handleExternalSettingsChange(event);
    });
  }

  private switchTab(tabName: string): void {
    this.state.currentTab = tabName;

    // Update tab buttons
    const tabButtons = this.element.querySelectorAll('.truthtab-tab-button');
    tabButtons.forEach(button => {
      button.classList.toggle('active', button.getAttribute('data-tab') === tabName);
    });

    // Update panels
    const panels = this.element.querySelectorAll('.truthtab-settings-panel');
    panels.forEach(panel => {
      const panelElement = panel as HTMLElement;
      panelElement.style.display = panel.getAttribute('data-panel') === tabName ? 'block' : 'none';
    });

    this.logger.debug('Switched to tab:', tabName);
  }

  private handleSettingChange(setting: string, element: HTMLInputElement | HTMLSelectElement): void {
    let value: any;

    if (element.type === 'checkbox') {
      value = (element as HTMLInputElement).checked;
    } else if (element.type === 'range') {
      value = Number(element.value);
    } else {
      value = element.value;
    }

    // Update local state
    const newPreferences = { ...this.state.preferences };
    this.setNestedValue(newPreferences, setting, value);
    this.state.preferences = newPreferences;
    this.state.hasUnsavedChanges = true;

    // Auto-save for immediate feedback (debounced)
    this.debouncedSave();

    this.logger.debug('Setting changed:', { setting, value });
  }

  private debouncedSave = this.debounce(async () => {
    await this.savePreferences();
  }, 1000);

  private async savePreferences(): Promise<void> {
    try {
      await settingsManager.savePreferences(this.state.preferences);
      this.state.hasUnsavedChanges = false;
      this.logger.debug('Preferences saved');
    } catch (error) {
      this.logger.error('Failed to save preferences', { error });
    }
  }

  private recordKeyboardShortcut(event: KeyboardEvent, input: HTMLInputElement): void {
    const keys: string[] = [];

    if (event.ctrlKey) keys.push('Ctrl');
    if (event.altKey) keys.push('Alt');
    if (event.shiftKey) keys.push('Shift');
    if (event.metaKey) keys.push('Meta');

    // Add the main key
    if (event.key !== 'Control' && event.key !== 'Alt' && event.key !== 'Shift' && event.key !== 'Meta') {
      keys.push(event.key);
    }

    if (keys.length > 1) { // At least one modifier + one key
      const shortcut = keys.join('+');
      input.value = shortcut;

      // Trigger change event
      const changeEvent = new Event('change', { bubbles: true });
      input.dispatchEvent(changeEvent);
    }
  }

  private async handleAction(action: string | null): Promise<void> {
    switch (action) {
      case 'close':
        this.hide();
        break;

      case 'save':
        await this.savePreferences();
        break;

      case 'reset':
        if (confirm('Reset all settings to defaults? This cannot be undone.')) {
          await settingsManager.resetToDefaults();
          await this.loadPreferences();
        }
        break;

      case 'export':
        try {
          const exported = await settingsManager.exportPreferences();
          this.downloadFile('truthtab-settings.json', exported);
        } catch (error) {
          this.logger.error('Failed to export settings', { error });
          alert('Failed to export settings');
        }
        break;

      case 'import':
        this.showImportDialog();
        break;
    }
  }

  private showImportDialog(): void {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    input.addEventListener('change', async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (file) {
        try {
          const text = await file.text();
          await settingsManager.importPreferences(text);
          await this.loadPreferences();
          alert('Settings imported successfully');
        } catch (error) {
          this.logger.error('Failed to import settings', { error });
          alert('Failed to import settings: Invalid file format');
        }
      }
    });
    input.click();
  }

  private downloadFile(filename: string, content: string): void {
    const blob = new Blob([content], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  private handleExternalSettingsChange(event: SettingsChangeEvent): void {
    // Update UI if settings changed from elsewhere
    this.state.preferences = event.preferences;
    this.updateUIFromPreferences();
  }

  private debounce(func: Function, wait: number): (...args: any[]) => void {
    let timeout: NodeJS.Timeout;
    return (...args: any[]) => {
      clearTimeout(timeout);
      timeout = setTimeout(() => func.apply(this, args), wait);
    };
  }

  private injectStyles(): void {
    const styleId = 'truthtab-settings-panel-styles';

    if (document.getElementById(styleId)) {
      return;
    }

    const style = document.createElement('style');
    style.id = styleId;
    style.textContent = `
      .truthtab-settings-panel {
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        z-index: 2147483647;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        font-size: 14px;
        line-height: 1.4;
      }

      .truthtab-settings-backdrop {
        position: absolute;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: rgba(0, 0, 0, 0.5);
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 20px;
        box-sizing: border-box;
      }

      .truthtab-settings-modal {
        background: white;
        border-radius: 12px;
        box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3);
        width: 100%;
        max-width: 800px;
        max-height: 90vh;
        display: flex;
        flex-direction: column;
        overflow: hidden;
      }

      .truthtab-settings-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 20px 24px;
        border-bottom: 1px solid #e0e0e0;
        background: #f8f9fa;
      }

      .truthtab-settings-title {
        display: flex;
        align-items: center;
        gap: 12px;
      }

      .truthtab-settings-title h2 {
        margin: 0;
        font-size: 20px;
        font-weight: 600;
        color: #333;
      }

      .truthtab-settings-icon {
        font-size: 24px;
      }

      .truthtab-settings-close {
        width: 32px;
        height: 32px;
        border: none;
        background: rgba(0, 0, 0, 0.1);
        border-radius: 50%;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        transition: background-color 0.2s ease;
      }

      .truthtab-settings-close:hover {
        background: rgba(0, 0, 0, 0.2);
      }

      .truthtab-close-icon {
        font-size: 18px;
        font-weight: bold;
        color: #666;
      }

      .truthtab-settings-content {
        flex: 1;
        display: flex;
        overflow: hidden;
      }

      .truthtab-settings-tabs {
        width: 200px;
        background: #f5f5f5;
        border-right: 1px solid #e0e0e0;
        padding: 16px 0;
        overflow-y: auto;
      }

      .truthtab-tab-button {
        width: 100%;
        padding: 12px 20px;
        border: none;
        background: none;
        text-align: left;
        cursor: pointer;
        font-size: 14px;
        color: #666;
        display: flex;
        align-items: center;
        gap: 12px;
        transition: all 0.2s ease;
      }

      .truthtab-tab-button:hover {
        background: rgba(0, 0, 0, 0.05);
        color: #333;
      }

      .truthtab-tab-button.active {
        background: #1a73e8;
        color: white;
        font-weight: 500;
      }

      .truthtab-tab-icon {
        font-size: 16px;
        width: 20px;
        text-align: center;
      }

      .truthtab-settings-panels {
        flex: 1;
        padding: 24px;
        overflow-y: auto;
      }

      .truthtab-setting-group {
        margin-bottom: 32px;
      }

      .truthtab-setting-group h3 {
        margin: 0 0 16px 0;
        font-size: 16px;
        font-weight: 600;
        color: #333;
        border-bottom: 2px solid #e0e0e0;
        padding-bottom: 8px;
      }

      .truthtab-setting-item {
        margin-bottom: 20px;
      }

      .truthtab-setting-label {
        display: flex;
        align-items: center;
        gap: 12px;
        font-weight: 500;
        color: #333;
        margin-bottom: 8px;
        cursor: pointer;
      }

      .truthtab-setting-description {
        margin: 4px 0 0 0;
        font-size: 12px;
        color: #666;
        line-height: 1.4;
      }

      .truthtab-checkbox {
        position: absolute;
        opacity: 0;
        cursor: pointer;
      }

      .truthtab-checkmark {
        width: 20px;
        height: 20px;
        background: white;
        border: 2px solid #ccc;
        border-radius: 4px;
        position: relative;
        transition: all 0.2s ease;
      }

      .truthtab-checkbox:checked + .truthtab-checkmark {
        background: #1a73e8;
        border-color: #1a73e8;
      }

      .truthtab-checkbox:checked + .truthtab-checkmark::after {
        content: '✓';
        position: absolute;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        color: white;
        font-size: 12px;
        font-weight: bold;
      }

      .truthtab-slider {
        width: 100%;
        height: 6px;
        border-radius: 3px;
        background: #e0e0e0;
        outline: none;
        margin: 8px 0;
        -webkit-appearance: none;
        appearance: none;
      }

      .truthtab-slider::-webkit-slider-thumb {
        appearance: none;
        width: 20px;
        height: 20px;
        border-radius: 50%;
        background: #1a73e8;
        cursor: pointer;
        border: 2px solid white;
        box-shadow: 0 2px 6px rgba(0, 0, 0, 0.3);
      }

      .truthtab-slider::-moz-range-thumb {
        width: 20px;
        height: 20px;
        border-radius: 50%;
        background: #1a73e8;
        cursor: pointer;
        border: 2px solid white;
        box-shadow: 0 2px 6px rgba(0, 0, 0, 0.3);
      }

      .truthtab-slider-labels {
        display: flex;
        justify-content: space-between;
        font-size: 12px;
        color: #666;
        margin-top: 4px;
      }

      .truthtab-slider-value {
        font-weight: 600;
        color: #1a73e8;
      }

      .truthtab-select {
        width: 100%;
        padding: 8px 12px;
        border: 2px solid #e0e0e0;
        border-radius: 6px;
        background: white;
        font-size: 14px;
        cursor: pointer;
        transition: border-color 0.2s ease;
      }

      .truthtab-select:focus {
        outline: none;
        border-color: #1a73e8;
      }

      .truthtab-shortcut-input {
        width: 100%;
        padding: 8px 12px;
        border: 2px solid #e0e0e0;
        border-radius: 6px;
        background: white;
        font-size: 14px;
        font-family: monospace;
        transition: border-color 0.2s ease;
      }

      .truthtab-shortcut-input:focus {
        outline: none;
        border-color: #1a73e8;
        background: #f8f9ff;
      }

      .truthtab-settings-footer {
        padding: 20px 24px;
        border-top: 1px solid #e0e0e0;
        background: #f8f9fa;
      }

      .truthtab-settings-actions {
        display: flex;
        gap: 12px;
        justify-content: flex-end;
        flex-wrap: wrap;
      }

      .truthtab-btn {
        padding: 10px 20px;
        border: none;
        border-radius: 6px;
        font-size: 14px;
        font-weight: 500;
        cursor: pointer;
        transition: all 0.2s ease;
      }

      .truthtab-btn-primary {
        background: #1a73e8;
        color: white;
      }

      .truthtab-btn-primary:hover {
        background: #1557b0;
      }

      .truthtab-btn-secondary {
        background: white;
        color: #666;
        border: 1px solid #e0e0e0;
      }

      .truthtab-btn-secondary:hover {
        background: #f5f5f5;
        color: #333;
      }

      /* Dark mode support */
      @media (prefers-color-scheme: dark) {
        .truthtab-settings-modal {
          background: #2d2d2d;
          color: #e0e0e0;
        }

        .truthtab-settings-header,
        .truthtab-settings-footer {
          background: #3d3d3d;
          border-color: #555;
        }

        .truthtab-settings-tabs {
          background: #3d3d3d;
          border-color: #555;
        }

        .truthtab-setting-group h3 {
          color: #e0e0e0;
          border-color: #555;
        }

        .truthtab-setting-label {
          color: #e0e0e0;
        }

        .truthtab-checkmark {
          background: #2d2d2d;
          border-color: #666;
        }

        .truthtab-select,
        .truthtab-shortcut-input {
          background: #3d3d3d;
          border-color: #666;
          color: #e0e0e0;
        }

        .truthtab-btn-secondary {
          background: #3d3d3d;
          color: #e0e0e0;
          border-color: #666;
        }
      }

      /* Responsive design */
      @media (max-width: 768px) {
        .truthtab-settings-modal {
          width: 95%;
          max-height: 95vh;
        }

        .truthtab-settings-content {
          flex-direction: column;
        }

        .truthtab-settings-tabs {
          width: 100%;
          max-height: 200px;
          border-right: none;
          border-bottom: 1px solid #e0e0e0;
          display: flex;
          overflow-x: auto;
          padding: 12px;
        }

        .truthtab-tab-button {
          white-space: nowrap;
          min-width: 120px;
          padding: 8px 16px;
          border-radius: 6px;
        }

        .truthtab-settings-actions {
          justify-content: center;
        }
      }
    `;

    document.head.appendChild(style);
  }
}
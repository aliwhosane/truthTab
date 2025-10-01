import { Logger } from '@/shared/logger';
import { MessageType } from '@/shared/types';
import { SettingsPanel } from '@/components/SettingsPanel';

interface PopupElements {
  statusIndicator: HTMLElement;
  statusText: HTMLElement;
  analyzeButton: HTMLButtonElement;
  settingsButton: HTMLButtonElement;
}

class PopupController {
  private logger: Logger;
  private elements: PopupElements;
  private settingsPanel: SettingsPanel;

  constructor() {
    this.logger = new Logger('PopupController');
    this.elements = this.getElements();
    this.settingsPanel = new SettingsPanel();
    this.init();
  }

  private getElements(): PopupElements {
    const statusIndicator = document.getElementById('statusIndicator');
    const statusText = document.getElementById('statusText');
    const analyzeButton = document.getElementById('analyzeButton') as HTMLButtonElement;
    const settingsButton = document.getElementById('settingsButton') as HTMLButtonElement;

    if (!statusIndicator || !statusText || !analyzeButton || !settingsButton) {
      throw new Error('Required popup elements not found');
    }

    return {
      statusIndicator,
      statusText,
      analyzeButton,
      settingsButton,
    };
  }

  private init(): void {
    this.logger.info('Initializing popup controller');
    this.setupEventListeners();
    this.loadCurrentStatus();
  }

  private setupEventListeners(): void {
    this.elements.analyzeButton.addEventListener('click', () => {
      this.handleAnalyzeClick();
    });

    this.elements.settingsButton.addEventListener('click', () => {
      this.handleSettingsClick();
    });
  }

  private async loadCurrentStatus(): Promise<void> {
    try {
      const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
      const currentTab = tabs[0];

      if (!currentTab?.id) {
        this.updateStatus('error', 'No active tab found');
        return;
      }

      // Check if content script is ready
      try {
        await chrome.tabs.sendMessage(currentTab.id, { type: MessageType.PING });
        this.updateStatus('ready', 'Ready to analyze');
      } catch (error) {
        this.updateStatus('loading', 'Loading...');
        this.logger.warn('Content script not ready:', error);
      }
    } catch (error) {
      this.logger.error('Failed to load current status:', error);
      this.updateStatus('error', 'Error loading status');
    }
  }

  private updateStatus(status: 'ready' | 'loading' | 'error', text: string): void {
    this.elements.statusText.textContent = text;

    const statusDot = this.elements.statusIndicator.querySelector('.status-dot') as HTMLElement;
    if (statusDot) {
      statusDot.className = 'status-dot';
      statusDot.classList.add(`status-${status}`);
    }
  }

  private async handleAnalyzeClick(): Promise<void> {
    try {
      this.logger.info('Analyze button clicked');
      this.updateStatus('loading', 'Opening fact-check interface...');

      const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
      const currentTab = tabs[0];

      if (!currentTab?.id) {
        throw new Error('No active tab found');
      }

      // Show floating card and start analysis
      await chrome.tabs.sendMessage(currentTab.id, {
        type: MessageType.SHOW_FLOATING_CARD,
        source: 'popup'
      });

      await chrome.tabs.sendMessage(currentTab.id, {
        type: MessageType.START_ANALYSIS,
        source: 'popup'
      });

      this.updateStatus('ready', 'Interface opened');
      this.logger.info('Floating card shown and analysis started');

      // Close popup after showing the floating card
      setTimeout(() => window.close(), 500);

    } catch (error) {
      this.logger.error('Failed to start analysis:', error);
      this.updateStatus('error', 'Failed to open interface');
    }
  }

  private handleSettingsClick(): void {
    this.logger.info('Settings button clicked');
    this.settingsPanel.show();
  }
}

// Initialize popup when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
  new PopupController();
});
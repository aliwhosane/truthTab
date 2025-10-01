import { Logger } from '@/shared/logger';

export type HeaderAction = 'minimize' | 'maximize' | 'close';

export interface CardHeaderOptions {
  title?: string;
  showControls?: boolean;
  onAction?: (action: HeaderAction) => void;
}

export class CardHeader {
  private element: HTMLElement;
  private logger: Logger;
  private onActionCallback: (action: HeaderAction) => void;

  constructor(onAction: (action: HeaderAction) => void, options: CardHeaderOptions = {}) {
    this.logger = new Logger('CardHeader');
    this.onActionCallback = onAction;

    this.element = this.createHeaderElement(options);
    this.setupEventListeners();

    this.logger.debug('CardHeader component initialized');
  }

  private createHeaderElement(options: CardHeaderOptions): HTMLElement {
    const header = document.createElement('div');
    header.className = 'truthtab-card-header';
    header.setAttribute('data-drag-handle', 'true');

    const title = options.title || 'TruthTab';
    const showControls = options.showControls !== false;

    header.innerHTML = `
      <div class="truthtab-card-title">
        <span class="truthtab-logo">🔍</span>
        <span class="truthtab-title-text">${title}</span>
      </div>
      ${showControls ? this.createControlsHTML() : ''}
    `;

    return header;
  }

  private createControlsHTML(): string {
    return `
      <div class="truthtab-card-controls">
        <button class="truthtab-btn truthtab-btn-minimize"
                aria-label="Minimize"
                data-action="minimize"
                title="Minimize">
          <span class="truthtab-icon">−</span>
        </button>
        <button class="truthtab-btn truthtab-btn-maximize"
                aria-label="Maximize"
                data-action="maximize"
                title="Maximize">
          <span class="truthtab-icon">□</span>
        </button>
        <button class="truthtab-btn truthtab-btn-close"
                aria-label="Close"
                data-action="close"
                title="Close">
          <span class="truthtab-icon">×</span>
        </button>
      </div>
    `;
  }

  private setupEventListeners(): void {
    // Handle control button clicks
    const controls = this.element.querySelectorAll('[data-action]');
    controls.forEach(control => {
      control.addEventListener('click', this.handleControlClick.bind(this));
    });

    // Handle keyboard navigation
    this.element.addEventListener('keydown', this.handleKeyDown.bind(this));
  }

  private handleControlClick(e: Event): void {
    e.preventDefault();
    e.stopPropagation();

    const target = e.target as HTMLElement;
    const button = target.closest('[data-action]') as HTMLElement;

    if (!button) return;

    const action = button.getAttribute('data-action') as HeaderAction;

    if (action) {
      this.logger.debug('Header action triggered:', action);
      this.onActionCallback(action);
    }
  }

  private handleKeyDown(e: KeyboardEvent): void {
    // Handle keyboard shortcuts for accessibility
    if (e.target instanceof HTMLElement && e.target.matches('[data-action]')) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        const action = e.target.getAttribute('data-action') as HeaderAction;
        if (action) {
          this.onActionCallback(action);
        }
      }
    }
  }

  public updateTitle(title: string): void {
    const titleElement = this.element.querySelector('.truthtab-title-text');
    if (titleElement) {
      titleElement.textContent = title;
    }
  }

  public updateMaximizeButton(isMaximized: boolean): void {
    const maximizeIcon = this.element.querySelector('.truthtab-btn-maximize .truthtab-icon');
    if (maximizeIcon) {
      maximizeIcon.textContent = isMaximized ? '❐' : '□';
    }

    const maximizeBtn = this.element.querySelector('.truthtab-btn-maximize') as HTMLElement;
    if (maximizeBtn) {
      maximizeBtn.setAttribute('title', isMaximized ? 'Restore' : 'Maximize');
    }
  }

  public setDraggable(draggable: boolean): void {
    if (draggable) {
      this.element.style.cursor = 'move';
      this.element.setAttribute('data-drag-handle', 'true');
    } else {
      this.element.style.cursor = 'default';
      this.element.removeAttribute('data-drag-handle');
    }
  }

  public getElement(): HTMLElement {
    return this.element;
  }

  public destroy(): void {
    if (this.element && this.element.parentNode) {
      this.element.parentNode.removeChild(this.element);
    }
    this.logger.debug('CardHeader destroyed');
  }
}
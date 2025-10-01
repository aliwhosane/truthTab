# Frontend Architecture

The Chrome extension frontend uses vanilla TypeScript with modern web APIs to create a lightweight, performant fact-checking interface that operates seamlessly across websites.

## Component Architecture

### Component Organization
```
apps/extension/src/
├── components/           # Reusable UI components
│   ├── FloatingCard/    # Main verification display
│   │   ├── index.ts
│   │   ├── CardHeader.ts
│   │   ├── VerificationResults.ts
│   │   ├── SourcesList.ts
│   │   └── styles.css
│   ├── LoadingSpinner/  # Progress indicators
│   └── ErrorDisplay/    # Error state components
├── content-scripts/     # Page injection logic
│   ├── text-selection.ts
│   ├── context-menu.ts
│   └── dom-utils.ts
├── background/          # Extension background script
│   ├── service-worker.ts
│   ├── api-client.ts
│   └── message-handler.ts
├── popup/              # Extension popup UI (optional)
├── shared/             # Shared utilities
│   ├── types.ts        # Extension-specific types
│   ├── constants.ts
│   └── utils.ts
└── styles/             # Global styles
    ├── globals.css
    └── tailwind.css
```

### Component Template
```typescript
// FloatingCard component example
export class FloatingCard {
  private element: HTMLElement;
  private isVisible: boolean = false;
  private position: { x: number; y: number } = { x: 0, y: 0 };

  constructor() {
    this.element = this.createCardElement();
    this.attachEventListeners();
    this.injectStyles();
  }

  public show(data: FactCheckResponse, position: { x: number; y: number }): void {
    this.updateContent(data);
    this.setPosition(position);
    this.element.style.display = 'block';
    this.isVisible = true;
  }

  public hide(): void {
    this.element.style.display = 'none';
    this.isVisible = false;
  }

  private createCardElement(): HTMLElement {
    const card = document.createElement('div');
    card.className = 'truthtab-floating-card';
    card.innerHTML = this.getCardTemplate();
    document.body.appendChild(card);
    return card;
  }

  private makeDraggable(): void {
    // Implement drag functionality using native browser APIs
  }
}
```

## State Management Architecture

### State Structure
```typescript
// Extension state managed through Chrome APIs and custom events
interface ExtensionState {
  isActive: boolean;
  currentRequest: FactCheckRequest | null;
  userSettings: UserSettings;
  apiStatus: 'idle' | 'loading' | 'error';
}

class StateManager {
  private state: ExtensionState;
  private listeners: Map<string, Function[]> = new Map();

  public setState(updates: Partial<ExtensionState>): void {
    this.state = { ...this.state, ...updates };
    this.notifyListeners();
    // Persist settings to chrome.storage.sync
  }

  public subscribe(event: string, callback: Function): void {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, []);
    }
    this.listeners.get(event)!.push(callback);
  }
}
```

### State Management Patterns
- **Chrome Storage API** for user preferences persistence
- **Custom Events** for component communication
- **Message Passing** between content scripts and background script
- **Reactive Updates** using observer pattern for UI synchronization

## Routing Architecture

### Route Organization
```
Extension Routes (Single Page Context):
├── content-script-injection    # Injected into web pages
├── background-service         # Extension background context
├── popup-interface           # Optional extension popup
└── options-page             # Settings page (future)
```

### Protected Route Pattern
```typescript
// Extension context routing using Chrome APIs
class ExtensionRouter {
  public static initializeContentScript(): void {
    if (this.isValidContext()) {
      const textSelector = new TextSelector();
      const cardManager = new FloatingCardManager();
      const apiClient = new APIClient();

      // Initialize fact-checking functionality
    }
  }

  private static isValidContext(): boolean {
    // Check if current page supports fact-checking
    return document.body &&
           !this.isRestrictedSite() &&
           this.hasTextContent();
  }
}
```

## Frontend Services Layer

### API Client Setup
```typescript
// Centralized API communication
export class APIClient {
  private baseURL: string = 'https://truthtab-api.vercel.app';

  public async factCheck(request: FactCheckRequest): Promise<FactCheckResponse> {
    try {
      const response = await fetch(`${this.baseURL}/api/fact-check`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(request),
      });

      if (!response.ok) {
        throw new APIError(response.status, await response.text());
      }

      return await response.json() as FactCheckResponse;
    } catch (error) {
      this.handleAPIError(error);
      throw error;
    }
  }

  private handleAPIError(error: Error): void {
    // Structured error logging for debugging
    console.error('TruthTab API Error:', error);
    // Report to Vercel Analytics if needed
  }
}
```

### Service Example
```typescript
// Text selection service
export class TextSelectionService {
  private selectedText: string = '';
  private selectionContext: SelectionContext | null = null;

  public initializeSelection(): void {
    document.addEventListener('mouseup', this.handleTextSelection.bind(this));
    document.addEventListener('contextmenu', this.handleContextMenu.bind(this));
  }

  private handleTextSelection(event: MouseEvent): void {
    const selection = window.getSelection();
    if (selection && selection.toString().length > 10) {
      this.selectedText = selection.toString();
      this.selectionContext = this.extractContext(selection);
      this.showSelectionIndicator(event);
    }
  }

  private extractContext(selection: Selection): SelectionContext {
    return {
      pageURL: window.location.href,
      pageTitle: document.title,
      surroundingText: this.getSurroundingText(selection),
      publishedDate: this.extractPublishedDate(),
    };
  }
}
```

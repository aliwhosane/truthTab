# Coding Standards

## Critical Fullstack Rules
- **Type Sharing:** Always define types in packages/shared and import from there
- **API Calls:** Never make direct HTTP calls - use the APIClient service layer
- **Environment Variables:** Access only through config objects, never process.env directly
- **Error Handling:** All API routes must use the standard error handler
- **State Updates:** Use Chrome extension APIs for state management, avoid global variables

## Naming Conventions

| Element | Frontend | Backend | Example |
|---------|----------|---------|---------|
| Components | PascalCase | - | `FloatingCard.ts` |
| Services | PascalCase | PascalCase | `APIClient.ts`, `ClaimProcessor.ts` |
| API Routes | - | kebab-case | `/api/fact-check` |
| Types | PascalCase | PascalCase | `FactCheckRequest` |

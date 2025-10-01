# Technical Assumptions

## Repository Structure: Monorepo

Single repository containing Chrome extension code, backend API coordination logic, and documentation. This approach simplifies development workflow for a solo developer or small team while keeping all related components together for easier maintenance and deployment coordination.

## Service Architecture

**Serverless Microservices within Monorepo**: The system uses a hybrid approach with the Chrome extension as the primary client, coordinating with lightweight serverless functions for API orchestration. Core components include:

- **Chrome Extension** (frontend): Content scripts, floating card UI, user interactions
- **API Coordination Service** (serverless): Manages Google Gemini 2.5 Pro and Search API calls
- **Consensus Logic Service** (serverless): Processes multiple query results and determines verification consensus
- **Source Bias Service** (serverless): Integrates with media bias frameworks for source evaluation

This architecture supports the 100-user MVP scope while remaining cost-effective and maintainable.

## Testing Requirements

**Unit + Integration Testing**: Given the multi-service architecture and external API dependencies, testing strategy includes:

- **Unit Tests**: Core logic for claim processing, consensus algorithms, and UI components
- **Integration Tests**: API coordination between extension and serverless functions
- **Manual Testing Protocol**: User experience testing for floating card interactions and website compatibility
- **API Mocking**: Test environment setup for Google APIs to avoid costs during development

## Additional Technical Assumptions and Requests

- **Google API Integration**: Direct integration with Google Gemini 2.5 Pro API and Custom Search API with proper rate limiting and quota management
- **Chrome Manifest V3 Compliance**: Extension built using latest Chrome extension standards for future-proofing
- **No User Data Storage**: Privacy-first approach with no persistent user data collection or storage
- **Serverless Deployment**: Using Vercel/Netlify Functions or AWS Lambda for cost-effective scaling
- **Environment Management**: Separate development, testing, and production environments for API key management
- **Performance Monitoring**: Basic logging and error tracking for user experience optimization
- **Security**: HTTPS-only communications, secure API key management, Content Security Policy compliance

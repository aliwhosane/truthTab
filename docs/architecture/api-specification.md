# API Specification

Based on the REST API style selected in the tech stack, here's the comprehensive OpenAPI 3.0 specification for TruthTab's Vercel Edge Functions.

## REST API Specification

```yaml
openapi: 3.0.0
info:
  title: TruthTab Fact Verification API
  version: 1.0.0
  description: REST API for real-time fact-checking using AI-powered verification and consensus analysis
servers:
  - url: https://truthtab-api.vercel.app
    description: Production Vercel Edge Functions
  - url: https://truthtab-preview.vercel.app
    description: Preview deployment for testing

paths:
  /api/health:
    get:
      summary: Health check endpoint
      description: Verify API availability and external service connectivity
      responses:
        '200':
          description: API is healthy
          content:
            application/json:
              schema:
                type: object
                properties:
                  status:
                    type: string
                    example: "healthy"
                  timestamp:
                    type: string
                    format: date-time
                  services:
                    type: object
                    properties:
                      gemini:
                        type: string
                        example: "available"
                      search:
                        type: string
                        example: "available"

  /api/fact-check:
    post:
      summary: Verify selected text claims
      description: Process user-selected text, detect claims, perform consensus verification
      requestBody:
        required: true
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/FactCheckRequest'
      responses:
        '200':
          description: Successful fact verification
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/FactCheckResponse'
        '400':
          description: Invalid request
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/ApiError'
        '429':
          description: Rate limit exceeded
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/ApiError'
        '500':
          description: Internal server error
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/ApiError'

  /api/claims/detect:
    post:
      summary: Extract factual claims from text
      description: Use Gemini 2.5 Pro to identify verifiable claims within selected text
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              properties:
                selectedText:
                  type: string
                  minLength: 10
                  maxLength: 1000
                sourceUrl:
                  type: string
                  format: uri
      responses:
        '200':
          description: Claims successfully detected
          content:
            application/json:
              schema:
                type: object
                properties:
                  claims:
                    type: array
                    items:
                      $ref: '#/components/schemas/DetectedClaim'

  /api/verification/consensus:
    post:
      summary: Perform consensus verification
      description: Execute multiple search queries and analyze consensus for claim verification
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              properties:
                claim:
                  $ref: '#/components/schemas/DetectedClaim'
                requestId:
                  type: string
      responses:
        '200':
          description: Consensus analysis completed
          content:
            application/json:
              schema:
                type: object
                properties:
                  verificationStatus:
                    $ref: '#/components/schemas/VerificationStatus'
                  confidenceLevel:
                    type: number
                    minimum: 0
                    maximum: 1
                  sources:
                    type: array
                    items:
                      $ref: '#/components/schemas/VerifiedSource'

components:
  schemas:
    FactCheckRequest:
      type: object
      required:
        - selectedText
        - sourceUrl
        - requestId
      properties:
        selectedText:
          type: string
          minLength: 10
          maxLength: 1000
          description: User-selected text for verification
        sourceUrl:
          type: string
          format: uri
          description: URL where text was selected
        requestId:
          type: string
          format: uuid
          description: Unique request identifier
        timestamp:
          type: string
          format: date-time
        pageContext:
          type: object
          properties:
            title:
              type: string
            publishedDate:
              type: string
              format: date-time
            domain:
              type: string

    FactCheckResponse:
      type: object
      properties:
        requestId:
          type: string
          format: uuid
        originalClaim:
          type: string
        verificationStatus:
          $ref: '#/components/schemas/VerificationStatus'
        confidenceLevel:
          type: number
          minimum: 0
          maximum: 1
        supportingSources:
          type: array
          items:
            $ref: '#/components/schemas/VerifiedSource'
        contradictingSources:
          type: array
          items:
            $ref: '#/components/schemas/VerifiedSource'
        summary:
          type: string
          description: One-sentence verification summary
        disclaimers:
          type: array
          items:
            type: string
          description: Warnings like "Rapidly Updating Story"
        processingTimeMs:
          type: number
          description: Total processing time in milliseconds
        timestamp:
          type: string
          format: date-time

    DetectedClaim:
      type: object
      properties:
        claimText:
          type: string
        confidence:
          type: number
          minimum: 0
          maximum: 1
        claimType:
          type: string
          enum: [factual, statistical, historical, scientific, geographical]
        extractionReason:
          type: string
        originalText:
          type: string

    VerifiedSource:
      type: object
      properties:
        title:
          type: string
        url:
          type: string
          format: uri
        snippet:
          type: string
        biasInfo:
          $ref: '#/components/schemas/SourceBiasInfo'
        relevanceScore:
          type: number
          minimum: 0
          maximum: 1
        supportLevel:
          type: string
          enum: [strong, moderate, weak]

    SourceBiasInfo:
      type: object
      properties:
        domain:
          type: string
        biasLabel:
          type: string
          enum: [Left-Leaning, Center, Right-Leaning, Mixed, Unknown Bias]
        credibilityScore:
          type: number
          minimum: 0
          maximum: 1
        framework:
          type: string
          enum: [AllSides, AdFontes, Manual]
        lastUpdated:
          type: string
          format: date-time

    VerificationStatus:
      type: string
      enum: [verified, disputed, uncertain, insufficient_data]

    ApiError:
      type: object
      properties:
        error:
          type: object
          properties:
            code:
              type: string
            message:
              type: string
            details:
              type: object
            timestamp:
              type: string
              format: date-time
            requestId:
              type: string

  securitySchemes:
    ApiKeyAuth:
      type: apiKey
      in: header
      name: X-API-Key
      description: Optional API key for rate limiting (not required for MVP)

security: []  # No authentication required for MVP
```

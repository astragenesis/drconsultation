# Design Document

## Overview

The ChatGPT-powered WhatsApp chatbot is a Node.js/Express.js application that serves as a bridge between Meta's WhatsApp Business API and OpenAI's ChatGPT API. The system receives webhook events from WhatsApp, processes user messages through ChatGPT for intelligent responses, and sends replies back to users via the WhatsApp Graph API.

The architecture follows a microservice pattern with clear separation of concerns: webhook handling, message processing, AI integration, and WhatsApp API communication.

## Architecture

```mermaid
graph TD
    A[WhatsApp User] -->|Sends Message| B[Meta WhatsApp API]
    B -->|Webhook POST| C[Express.js Webhook Endpoint]
    C -->|Extract Message| D[Message Processor]
    D -->|Send to AI| E[ChatGPT API Service]
    E -->|JSON Response| D
    D -->|Format Response| F[WhatsApp API Service]
    F -->|Send Message| B
    B -->|Delivers Response| A
    
    C -->|GET Verification| G[Webhook Verifier]
    G -->|Challenge Response| B
    
    H[Configuration Manager] -->|Env Variables| C
    H -->|API Keys| E
    H -->|Tokens| F
    
    I[Conversation Store] -->|Context| D
    D -->|Update Context| I
```

## Components and Interfaces

### 1. Webhook Handler (`/src/webhook/handler.js`)

**Purpose:** Handles incoming webhook requests from Meta WhatsApp API

**Interface:**
```javascript
class WebhookHandler {
  // GET /webhook/whatsapp - Webhook verification
  async verifyWebhook(req, res)
  
  // POST /webhook/whatsapp - Process incoming messages
  async handleMessage(req, res)
  
  // Validate webhook signature
  validateSignature(payload, signature)
}
```

**Key Responsibilities:**
- Verify webhook during Meta setup (hub.challenge response)
- Validate incoming webhook signatures for security
- Extract message data from Meta's webhook payload
- Route messages to message processor

### 2. Message Processor (`/src/services/messageProcessor.js`)

**Purpose:** Core business logic for processing WhatsApp messages

**Interface:**
```javascript
class MessageProcessor {
  // Process incoming WhatsApp message
  async processMessage(messageData)
  
  // Extract user message from Meta payload
  extractMessageContent(payload)
  
  // Get conversation context for user
  async getConversationContext(phoneNumber)
  
  // Update conversation history
  async updateConversationContext(phoneNumber, message, response)
}
```

**Key Responsibilities:**
- Parse Meta webhook payload structure
- Maintain conversation context per user (phone number)
- Coordinate between ChatGPT service and WhatsApp service
- Handle error scenarios and fallback responses

### 3. ChatGPT Service (`/src/services/chatgptService.js`)

**Purpose:** Interface with OpenAI ChatGPT API

**Interface:**
```javascript
class ChatGPTService {
  // Send message to ChatGPT with context
  async generateResponse(userMessage, conversationHistory)
  
  // Build system prompt with custom instructions
  buildSystemPrompt()
  
  // Parse ChatGPT response to expected JSON format
  parseResponse(apiResponse)
}
```

**Expected Response Format:**
```json
{
  "response": "The main response text to send to user",
  "question": "The original user question/message", 
  "answer": "The AI's answer/response"
}
```

**Key Responsibilities:**
- Construct ChatGPT API requests with conversation context
- Apply custom system prompts for business logic
- Parse and validate ChatGPT responses
- Handle API errors and rate limiting

### 4. WhatsApp API Service (`/src/services/whatsappService.js`)

**Purpose:** Send messages back to users via Meta WhatsApp Graph API

**Interface:**
```javascript
class WhatsAppService {
  // Send text message to WhatsApp user
  async sendMessage(phoneNumberId, recipientPhone, messageText)
  
  // Send typing indicator
  async sendTypingIndicator(phoneNumberId, recipientPhone)
  
  // Handle API errors and retries
  handleApiError(error)
}
```

**Key Responsibilities:**
- Format messages according to Meta Graph API v22.0 specification
- Handle authentication with long-lived access tokens
- Implement retry logic for failed API calls
- Support different message types (text, media, etc.)

### 5. Configuration Manager (`/src/config/index.js`)

**Purpose:** Centralized configuration management

**Interface:**
```javascript
class Config {
  // WhatsApp API configuration
  static getWhatsAppConfig()
  
  // ChatGPT API configuration  
  static getChatGPTConfig()
  
  // Webhook security configuration
  static getWebhookConfig()
  
  // Validate required environment variables
  static validateConfig()
}
```

## Data Models

### Conversation Context
```javascript
{
  phoneNumber: "+1234567890",
  messages: [
    {
      timestamp: "2024-01-01T10:00:00Z",
      role: "user", // or "assistant"
      content: "Hello, I need help with..."
    }
  ],
  lastActivity: "2024-01-01T10:00:00Z",
  metadata: {
    userName: "John Doe", // if available from WhatsApp
    language: "en"
  }
}
```

### WhatsApp Message Payload (from Meta)
```javascript
{
  entry: [{
    changes: [{
      value: {
        metadata: {
          phone_number_id: "123456789"
        },
        messages: [{
          from: "+1234567890",
          id: "message_id",
          timestamp: "1234567890",
          text: {
            body: "User message content"
          },
          type: "text"
        }]
      }
    }]
  }]
}
```

### ChatGPT API Request
```javascript
{
  model: "gpt-3.5-turbo",
  messages: [
    {
      role: "system",
      content: "Custom system prompt..."
    },
    {
      role: "user", 
      content: "User message"
    }
  ],
  temperature: 0.7,
  max_tokens: 500
}
```

## Error Handling

### Webhook Errors
- **Invalid signature:** Return 401 Unauthorized
- **Malformed payload:** Return 400 Bad Request with error details
- **Processing timeout:** Return 200 OK immediately, process asynchronously

### ChatGPT API Errors
- **Rate limiting:** Implement exponential backoff retry
- **API unavailable:** Send fallback message to user
- **Invalid response format:** Log error, send generic helpful response
- **Timeout:** Send "Please wait, processing your request..." message

### WhatsApp API Errors
- **Invalid phone number:** Log error, don't retry
- **Rate limiting:** Queue messages for retry
- **Authentication failure:** Alert administrators, refresh tokens
- **Network errors:** Retry with exponential backoff

### Fallback Responses
```javascript
const FALLBACK_MESSAGES = {
  chatgpt_error: "I'm having trouble processing your request right now. Please try again in a moment.",
  whatsapp_error: "There was an issue sending your response. Please try again.",
  general_error: "Something went wrong. Our team has been notified and will look into it."
}
```

## Testing Strategy

### Unit Tests
- **Webhook Handler:** Test verification and message parsing
- **Message Processor:** Test message extraction and context management
- **ChatGPT Service:** Test API integration and response parsing
- **WhatsApp Service:** Test message formatting and API calls
- **Configuration:** Test environment variable validation

### Integration Tests
- **End-to-end webhook flow:** Mock Meta webhook → ChatGPT → WhatsApp response
- **ChatGPT integration:** Test with real API calls using test prompts
- **WhatsApp API integration:** Test message sending with test phone numbers
- **Error scenarios:** Test various failure modes and recovery

### Load Testing
- **Concurrent webhook requests:** Simulate multiple users messaging simultaneously
- **ChatGPT API limits:** Test rate limiting and queue management
- **Memory usage:** Monitor conversation context storage under load

### Security Testing
- **Webhook signature validation:** Test with invalid signatures
- **Input sanitization:** Test with malicious message content
- **Environment variable exposure:** Ensure secrets are not logged
- **API key rotation:** Test token refresh mechanisms

## Deployment Considerations

### Environment Variables
```bash
# WhatsApp API
WHATSAPP_ACCESS_TOKEN=your_long_lived_token
WHATSAPP_PHONE_NUMBER_ID=your_phone_number_id
WHATSAPP_WEBHOOK_VERIFY_TOKEN=your_verify_token

# ChatGPT API
OPENAI_API_KEY=your_openai_api_key
OPENAI_MODEL=gpt-3.5-turbo
CHATGPT_SYSTEM_PROMPT="Your custom system prompt here"

# Server Configuration
PORT=3000
NODE_ENV=production
LOG_LEVEL=info
```

### Scaling Considerations
- **Stateless design:** Store conversation context in external store (Redis/Database)
- **Horizontal scaling:** Multiple server instances behind load balancer
- **Queue system:** Use message queues for processing during high load
- **Caching:** Cache frequent ChatGPT responses to reduce API calls
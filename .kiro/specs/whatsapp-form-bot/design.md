# Design Document

## Overview

The WhatsApp Form Bot system extends the existing WhatsApp ChatGPT bot to support structured form interactions. The architecture follows clean separation of concerns with dedicated modules for session management, form processing, and message handling. The system uses in-memory session storage with automatic cleanup, integrates with existing Supabase services, and maintains conversation context throughout form completion workflows.

## Architecture

### High-Level Architecture

```mermaid
graph TB
    WA[WhatsApp Business API] --> WH[Webhook Handler]
    WH --> MP[Message Processor]
    MP --> FIE[Form ID Extractor]
    MP --> SM[Session Manager]
    MP --> FP[Form Processor]
    
    FP --> SB[Supabase Service]
    FP --> AI[ChatGPT API]
    
    SM --> MS[Memory Store]
    SB --> DB[(Supabase Database)]
    
    MP --> WS[WhatsApp Sender]
    WS --> WA
```

### Component Interaction Flow

1. **Message Reception**: Webhook receives WhatsApp message
2. **Form ID Detection**: FormIdExtractor analyzes message content
3. **Session Management**: SessionManager handles user session lifecycle
4. **Form Processing**: FormProcessor manages form workflow and ChatGPT integration
5. **Response Generation**: System sends appropriate responses back to WhatsApp

## Components and Interfaces

### 1. Session Manager (`src/services/sessionManager.js`)

**Purpose**: Manages user sessions with automatic cleanup and concurrent user support.

**Key Methods**:
- `createSession(phoneNumber, formId, formData)`: Initialize new form session
- `getSession(phoneNumber, formId)`: Retrieve active session
- `updateSession(sessionId, data)`: Update session data
- `destroySession(sessionId)`: Clean up session resources
- `cleanupExpiredSessions()`: Remove inactive sessions (30min timeout)

**Session Data Structure**:
```javascript
{
  sessionId: string,
  phoneNumber: string,
  formId: string,
  formData: object,
  conversationHistory: array,
  currentQuestionIndex: number,
  startTime: timestamp,
  lastActivity: timestamp,
  status: 'active' | 'completed' | 'expired'
}
```

### 2. Form Processor (`src/services/formProcessor.js`)

**Purpose**: Handles form workflow, question progression, and ChatGPT integration.

**Key Methods**:
- `initializeForm(phoneNumber, formId)`: Start new form session
- `processUserResponse(sessionId, message)`: Handle user input
- `generateChatGPTPrompt(session, questions)`: Create context-aware prompts
- `validateFormCompletion(session)`: Check if form is complete
- `submitForm(sessionId)`: Finalize form submission

### 3. Message Router (`src/services/messageRouter.js`)

**Purpose**: Routes incoming messages to appropriate handlers based on content and session state.

**Key Methods**:
- `routeMessage(phoneNumber, message)`: Determine message handling strategy
- `handleFormIdMessage(phoneNumber, formId)`: Process form initialization
- `handleSessionMessage(phoneNumber, message)`: Process in-session messages
- `handleGeneralMessage(phoneNumber, message)`: Handle non-form messages

### 4. Enhanced Webhook Handler (`src/handlers/webhookHandler.js`)

**Purpose**: Processes WhatsApp webhook events with form-aware routing.

**Key Methods**:
- `handleIncomingMessage(webhookData)`: Process webhook payload
- `extractMessageData(webhookData)`: Parse WhatsApp message structure
- `validateWebhookSignature(payload, signature)`: Security validation

### 5. Memory Store (`src/utils/memoryStore.js`)

**Purpose**: In-memory session storage with efficient concurrent access.

**Key Methods**:
- `set(key, value, ttl)`: Store session data with TTL
- `get(key)`: Retrieve session data
- `delete(key)`: Remove session data
- `cleanup()`: Remove expired entries
- `getStats()`: Monitor memory usage and session count

## Data Models

### Session Model
```javascript
class Session {
  constructor(phoneNumber, formId, formData) {
    this.sessionId = generateSessionId(phoneNumber, formId);
    this.phoneNumber = phoneNumber;
    this.formId = formId;
    this.formData = formData;
    this.conversationHistory = [];
    this.currentQuestionIndex = 0;
    this.startTime = new Date();
    this.lastActivity = new Date();
    this.status = 'active';
    this.responses = {};
  }
}
```

### Form Context Model
```javascript
class FormContext {
  constructor(form, questions) {
    this.form = form;
    this.questions = questions;
    this.totalQuestions = questions.length;
    this.metadata = {
      formType: form.type,
      evaluationMode: form.evaluation_mode,
      settings: form.settings
    };
  }
}
```

### Message Model
```javascript
class ConversationMessage {
  constructor(sender, content, timestamp, metadata = {}) {
    this.sender = sender; // 'user' | 'bot'
    this.content = content;
    this.timestamp = timestamp;
    this.metadata = metadata;
  }
}
```

## Error Handling

### Error Categories

1. **Form ID Errors**
   - Invalid format: Use FormIdExtractor.generateErrorMessage()
   - Form not found: Database validation error response
   - Database connection: Generic error with logging

2. **Session Errors**
   - Session limit reached: Inform user of capacity limits
   - Session expired: Prompt user to restart form
   - Concurrent access: Handle race conditions gracefully

3. **ChatGPT API Errors**
   - API timeout: Retry with exponential backoff
   - Rate limiting: Queue requests with delay
   - Invalid response: Fallback to structured prompts

4. **Database Errors**
   - Connection failure: Retry mechanism with circuit breaker
   - Query timeout: Graceful degradation
   - Data validation: Clear user feedback

### Error Response Strategy

```javascript
class ErrorHandler {
  static handleFormError(error, context) {
    switch(error.type) {
      case 'FORM_NOT_FOUND':
        return FormIdExtractor.generateErrorMessage(context.extraction, false);
      case 'SESSION_EXPIRED':
        return "Your form session has expired. Please send your form ID again to restart.";
      case 'SYSTEM_OVERLOAD':
        return "System is currently at capacity. Please try again in a few minutes.";
      default:
        return "An error occurred. Please try again or contact support.";
    }
  }
}
```

## Testing Strategy

### Unit Testing
- **FormIdExtractor**: Test all regex patterns with various input formats
- **SessionManager**: Test session lifecycle, cleanup, and concurrent access
- **FormProcessor**: Test form workflow and ChatGPT integration
- **MemoryStore**: Test TTL functionality and memory management

### Integration Testing
- **Supabase Integration**: Test form validation and question retrieval
- **ChatGPT Integration**: Test prompt generation and response handling
- **WhatsApp Integration**: Test message sending and webhook processing

### Load Testing
- **Concurrent Sessions**: Test 1000+ simultaneous users
- **Memory Usage**: Monitor session storage under load
- **Response Times**: Ensure sub-second response times
- **Session Cleanup**: Verify automatic cleanup under high load

### End-to-End Testing
- **Complete Form Flow**: Test full form completion workflow
- **Session Timeout**: Test 30-minute inactivity cleanup
- **Error Scenarios**: Test all error conditions and recovery
- **Multi-user Scenarios**: Test concurrent form sessions

## Performance Considerations

### Memory Management
- **Session Storage**: Use Map with WeakRef for automatic garbage collection
- **Conversation History**: Implement circular buffer for very long conversations
- **Cleanup Strategy**: Run cleanup every 5 minutes to remove expired sessions

### Scalability
- **Horizontal Scaling**: Design for stateless operation with external session store
- **Database Connection Pooling**: Optimize Supabase connection usage
- **Rate Limiting**: Implement per-user rate limiting for API calls

### Monitoring
- **Session Metrics**: Track active sessions, completion rates, timeout rates
- **Performance Metrics**: Monitor response times, memory usage, error rates
- **Business Metrics**: Track form completion rates, user engagement

## Security Considerations

### Data Protection
- **Session Data**: Encrypt sensitive form responses in memory
- **Conversation History**: Implement data retention policies
- **Phone Number Handling**: Hash phone numbers for session keys

### Access Control
- **Webhook Validation**: Verify WhatsApp webhook signatures
- **Rate Limiting**: Prevent abuse with per-user limits
- **Input Validation**: Sanitize all user inputs before processing

### Privacy
- **Data Minimization**: Store only necessary conversation data
- **Automatic Cleanup**: Ensure expired sessions are completely removed
- **Audit Logging**: Log access patterns for security monitoring
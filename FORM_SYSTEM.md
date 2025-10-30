# WhatsApp Form Bot System

## Overview

This system processes form submissions through WhatsApp messages with session management, form validation, and automatic cleanup. It supports up to 1000 concurrent users with 30-minute session timeouts.

## Architecture

### Core Components

1. **FormHandler** (`src/services/formHandler.js`)
   - Main orchestrator for form processing workflow
   - Handles form ID extraction, validation, and session management
   - Manages form completion and database storage

2. **SessionManager** (`src/services/sessionManager.js`)
   - Manages user sessions with automatic cleanup
   - Stores chat history and form responses
   - Handles concurrent user limits and timeouts

3. **FormIdExtractor** (`src/utils/formIdExtractor.js`)
   - Extracts form IDs from various message formats
   - Validates UUID format and generates error messages
   - Supports multiple input patterns

4. **SupabaseService** (`src/supabase/supabaseService.js`)
   - Database operations for forms, questions, and responses
   - User credit validation and management
   - Response storage and completion tracking

## Message Flow

### 1. Form Start Message
```
Form ID: 92b98594-8319-4138-9584-50651f6d359f
Form Name: Job Application Form
Hello! You're about to start the form:
Please send me this message so I can guide you through the questions step-by-step.
```

### 2. Processing Steps
1. **Form ID Extraction**: Extract and validate form ID from message
2. **Form Validation**: Check if form exists and has questions
3. **Credit Check**: Validate user has sufficient credits
4. **Session Creation**: Create new session with form data
5. **Welcome Message**: Send form introduction and first question

### 3. Question Flow
1. **Response Validation**: Validate user input based on question type
2. **Response Storage**: Store response in session and database
3. **Next Question**: Move to next question or complete form
4. **Chat History**: Maintain complete conversation history

## Supported Form ID Patterns

1. **Multiline Form Info** (Primary)
   ```
   Form ID: f1261046-ff7a-4716-8353-6da37cc4a561
   Form Name: Survey Form
   ```

2. **Hi Command**
   ```
   hi f1261046-ff7a-4716-8353-6da37cc4a561
   ```

3. **Form ID Label**
   ```
   Form ID: f1261046-ff7a-4716-8353-6da37cc4a561
   ```

4. **Start Command**
   ```
   start f1261046-ff7a-4716-8353-6da37cc4a561
   ```

5. **Standalone UUID**
   ```
   f1261046-ff7a-4716-8353-6da37cc4a561
   ```

## Session Management

### Features
- **Concurrent Users**: Supports up to 1000 simultaneous users
- **Session Timeout**: 30-minute inactivity timeout
- **Auto Cleanup**: Automatic cleanup every 5 minutes
- **Chat History**: Complete conversation history preserved
- **Memory Efficient**: Optimized for high concurrency

### Session Data Structure
```javascript
{
  formId: "uuid",
  formData: { form, questions },
  currentQuestionIndex: 0,
  responses: [null, null, ...],
  responseRecordId: "uuid",
  status: "active|completed",
  startedAt: "ISO timestamp",
  lastActivity: "ISO timestamp",
  userData: { name, email, phoneNumber },
  chatHistory: [{ role, content, timestamp }]
}
```

## Question Types & Validation

### Supported Types
- **text**: Basic text input
- **email**: Email validation with regex
- **phone**: Phone number validation
- **number**: Numeric input with parsing

### Validation Rules
- **Required**: All responses must be non-empty
- **Type-specific**: Email format, phone format, numeric values
- **Error Messages**: User-friendly validation errors

## Database Schema

### Tables Used
- **forms**: Form metadata and configuration
- **questions**: Form questions with types and validation
- **responses**: User responses with JSONB storage
- **users**: User credits and information

### Response Storage
```javascript
{
  form_id: "uuid",
  name: "User Name",
  email: "user@example.com",
  form_title: "Form Title",
  response: [
    { question: "Q1", answer: "A1", impact_analysis: null },
    { question: "Q2", answer: "A2", impact_analysis: null }
  ],
  status: "draft|submitted",
  metadata: { phone_number, session_started_at }
}
```

## API Endpoints

### Health Check
```
GET /health
```
Returns system status and uptime.

### Statistics
```
GET /stats
```
Returns detailed system and session statistics.

### WhatsApp Webhook
```
GET /webhook/whatsapp - Webhook verification
POST /webhook/whatsapp - Message processing
```

## Error Handling

### Form ID Errors
- **Not Found**: Clear instructions with supported formats
- **Invalid Format**: UUID validation with examples
- **Form Not Exists**: Database validation with support contact

### Session Errors
- **Expired**: Automatic cleanup with restart instructions
- **Max Users**: Capacity management with retry suggestions
- **Validation**: Type-specific error messages with retry

### System Errors
- **Database**: Graceful fallbacks with user notifications
- **WhatsApp API**: Retry logic with error logging
- **Memory**: Automatic cleanup and optimization

## Configuration

### Environment Variables
```
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
SUPABASE_SERVICE_ROLE_KEY=your_service_key
WHATSAPP_ACCESS_TOKEN=your_whatsapp_token
WHATSAPP_PHONE_NUMBER_ID=your_phone_id
```

### Session Settings
```javascript
sessionTimeout: 30 * 60 * 1000,     // 30 minutes
maxConcurrentUsers: 1000,           // User limit
cleanupInterval: 5 * 60 * 1000      // 5 minutes
```

## Testing

### Unit Tests
```bash
npm test test/formHandler.test.js
```

### Integration Tests
- Form ID extraction patterns
- Session management lifecycle
- Database operations
- WhatsApp message flow

## Monitoring

### Key Metrics
- Active sessions count
- Session completion rate
- Average session duration
- Error rates by type
- Memory usage and cleanup efficiency

### Logging
- Session creation/destruction
- Form processing steps
- Error conditions with context
- Performance metrics

## Deployment

### Production Considerations
1. **Memory Management**: Monitor session memory usage
2. **Database Connections**: Pool management for high concurrency
3. **Error Monitoring**: Comprehensive error tracking
4. **Rate Limiting**: WhatsApp API rate limit handling
5. **Backup Strategy**: Session data persistence options

### Scaling
- Horizontal scaling with session sharing
- Database read replicas for form data
- CDN for static form content
- Load balancing for webhook endpoints
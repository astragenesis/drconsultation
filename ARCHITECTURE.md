# WhatsApp Form Bot - Clean Architecture

## Overview

This project follows Clean Architecture principles with clear separation of concerns, dependency inversion, and maintainable code structure. The system processes form submissions through WhatsApp with session management, validation, and database integration.

## Architecture Layers

### 1. Core Layer (`src/core/`)
Contains enterprise business rules and entities that are independent of external concerns.

#### Constants (`src/core/constants/`)
- **Purpose**: Centralized configuration and application constants
- **Files**: `index.js`
- **Contains**: Session timeouts, validation patterns, error codes, message types

#### Models (`src/core/models/`)
- **Session.js**: Represents a user form session with all related data
- **ChatHistory.js**: Manages conversation history with efficient storage and retrieval

#### Prompts (`src/core/prompts/`)
- **SystemPrompts.js**: AI prompt templates for different contexts (form processing, errors, completion)

### 2. Domain Layer (`src/domain/`)
Contains application business rules and domain services.

#### Services (`src/domain/services/`)
- **SessionService.js**: Manages user sessions, cleanup, and concurrent user limits
- **FormProcessingService.js**: Orchestrates form workflow and business logic
- **ValidationService.js**: Validates user responses based on question types

### 3. Application Layer (`src/application/`)
Contains application-specific business rules and orchestrates domain services.

#### Services
- **FormApplicationService.js**: Main application service that coordinates all domain services

### 4. Infrastructure Layer (`src/`)
Contains external concerns like databases, APIs, and frameworks.

#### Database (`src/supabase/`)
- **SupabaseService.js**: Database operations and data persistence

#### Services (`src/services/`)
- **MessageProcessor.js**: Processes WhatsApp messages and coordinates responses
- **WhatsAppService.js**: WhatsApp API integration

#### Utils (`src/utils/`)
- **FormIdExtractor.js**: Extracts and validates form IDs from messages

#### Webhook (`src/webhook/`)
- **Handler.js**: Handles incoming WhatsApp webhooks

## Dependency Flow

```
Infrastructure → Application → Domain → Core
```

- **Core** has no dependencies
- **Domain** depends only on Core
- **Application** depends on Domain and Core
- **Infrastructure** depends on all layers

## Key Design Patterns

### 1. Dependency Injection
Services receive their dependencies through constructor injection, making them testable and loosely coupled.

```javascript
class FormProcessingService {
    constructor(supabaseService, sessionService, validationService) {
        this.supabaseService = supabaseService;
        this.sessionService = sessionService;
        this.validationService = validationService;
    }
}
```

### 2. Repository Pattern
Database operations are abstracted through service interfaces, allowing for easy testing and database switching.

### 3. Factory Pattern
Session and ChatHistory objects are created through factory methods with proper initialization.

### 4. Strategy Pattern
Validation logic varies based on question type, implemented through the ValidationService.

## Session Management

### Features
- **Concurrent Users**: Up to 1000 simultaneous users
- **Auto Cleanup**: Expired sessions cleaned every 5 minutes
- **Chat History**: Complete conversation preservation
- **Memory Efficient**: Optimized data structures

### Session Lifecycle
1. **Creation**: User sends form ID → Session created with form data
2. **Active**: User responds to questions → Responses stored and validated
3. **Completion**: All questions answered → Session marked complete
4. **Cleanup**: Inactive sessions automatically removed after 30 minutes

## Chat History Management

### Features
- **Message Limit**: Configurable maximum messages per conversation
- **Auto Trimming**: Old messages removed when limit exceeded
- **Search**: Content-based message search
- **Export/Import**: Backup and restore capabilities
- **Statistics**: Conversation analytics

### Message Structure
```javascript
{
    id: "msg_timestamp_random",
    role: "user|assistant|system",
    content: "message content",
    timestamp: "ISO timestamp",
    metadata: {
        messageIndex: 0,
        questionIndex: 1
    }
}
```

## Validation System

### Supported Types
- **Text**: Basic text with optional length constraints
- **Email**: RFC-compliant email validation
- **Phone**: International phone number formats
- **Number**: Numeric values with range validation
- **Select**: Single choice from predefined options
- **MultiSelect**: Multiple choices from predefined options

### Validation Flow
1. **Basic Validation**: Check required fields, length limits
2. **Type Validation**: Apply type-specific rules
3. **Custom Validation**: Question-specific constraints
4. **Error Generation**: User-friendly error messages

## Error Handling

### Error Categories
- **Validation Errors**: Invalid user input with helpful guidance
- **System Errors**: Technical issues with fallback responses
- **Session Errors**: Expired or invalid sessions
- **Database Errors**: Connection or query failures

### Error Response Format
```javascript
{
    success: false,
    messageType: "error",
    message: "User-friendly error message",
    error: "Technical error details",
    code: "ERROR_CODE"
}
```

## Testing Strategy

### Unit Tests
- **Core Models**: Session, ChatHistory functionality
- **Domain Services**: Business logic validation
- **Utilities**: Form ID extraction, validation rules

### Integration Tests
- **Application Service**: End-to-end workflow testing
- **Database Operations**: Mocked Supabase interactions
- **Message Processing**: Complete message flow

### Test Structure
```javascript
describe('Component Name', () => {
    let service;
    
    beforeEach(() => {
        service = new ServiceClass();
    });
    
    afterEach(() => {
        service.cleanup();
    });
    
    describe('Feature Group', () => {
        test('should do something specific', () => {
            // Test implementation
        });
    });
});
```

## Configuration Management

### Environment Variables
```bash
# Database
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
SUPABASE_SERVICE_ROLE_KEY=your_service_key

# WhatsApp
WHATSAPP_ACCESS_TOKEN=your_token
WHATSAPP_PHONE_NUMBER_ID=your_phone_id
WHATSAPP_VERIFY_TOKEN=your_verify_token

# Application
PORT=3000
NODE_ENV=production
```

### Constants Configuration
All application constants are centralized in `src/core/constants/index.js`:
- Session timeouts and limits
- Validation patterns
- Error codes and messages
- Supported question types

## Performance Considerations

### Memory Management
- **Session Cleanup**: Automatic removal of expired sessions
- **Chat History Trimming**: Configurable message limits
- **Efficient Data Structures**: Optimized for concurrent access

### Scalability
- **Horizontal Scaling**: Stateless services support load balancing
- **Database Optimization**: Indexed queries and connection pooling
- **Caching**: In-memory session storage for fast access

### Monitoring
- **Health Checks**: Comprehensive system status endpoints
- **Statistics**: Real-time session and performance metrics
- **Logging**: Structured logging with context

## API Endpoints

### Health & Monitoring
- `GET /health` - Basic health check
- `GET /health/detailed` - Detailed system status
- `GET /stats` - System statistics and metrics

### WhatsApp Integration
- `GET /webhook/whatsapp` - Webhook verification
- `POST /webhook/whatsapp` - Message processing

### Response Format
```javascript
{
    status: "OK|ERROR",
    timestamp: "ISO timestamp",
    data: { /* response data */ },
    error: "error message if applicable"
}
```

## Deployment

### Production Checklist
- [ ] Environment variables configured
- [ ] Database connections tested
- [ ] WhatsApp webhook verified
- [ ] Health checks responding
- [ ] Logging configured
- [ ] Error monitoring setup

### Docker Support
```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY src/ ./src/
EXPOSE 3000
CMD ["npm", "start"]
```

## Future Enhancements

### Planned Features
- **AI Integration**: ChatGPT for dynamic responses
- **Multi-language**: Internationalization support
- **Analytics**: Advanced form completion analytics
- **Webhooks**: Form completion notifications
- **Templates**: Reusable form templates

### Scalability Improvements
- **Redis**: Distributed session storage
- **Message Queue**: Async message processing
- **Microservices**: Service decomposition
- **CDN**: Static asset optimization

## Contributing

### Code Standards
- **ESLint**: JavaScript linting
- **Prettier**: Code formatting
- **JSDoc**: Function documentation
- **Tests**: Minimum 80% coverage

### Pull Request Process
1. Create feature branch
2. Implement changes with tests
3. Update documentation
4. Submit PR with description
5. Code review and approval
6. Merge to main branch
# WhatsApp Form Bot

A Node.js application that processes form submissions through WhatsApp with session management, validation, and Supabase integration. Supports up to 1000 concurrent users with automatic cleanup.

## Features

- **Form Processing**: Extract form IDs from multiple message formats
- **Session Management**: Handle up to 1000 concurrent users with 30-minute timeouts
- **Validation**: Type-specific validation for email, phone, number, and text fields
- **Database Integration**: Supabase integration for form storage and user management
- **Auto Cleanup**: Automatic session cleanup and memory management
- **Chat History**: Complete conversation history preservation
- **Error Handling**: User-friendly error messages and validation feedback

## Setup

1. Clone the repository
2. Install dependencies:
   ```bash
   npm install
   ```

3. Copy the environment template and configure your API keys:
   ```bash
   cp .env.example .env
   ```

4. Edit `.env` file with your actual API credentials:
   - WhatsApp Business API credentials
   - Supabase URL and service role key
   - Webhook verification token

## Running the Application

### Development
```bash
npm run dev
```

### Production
```bash
npm start
```

The server will start on port 3000 (or the port specified in your `.env` file).

## Available Endpoints

- `GET /health` - Health check endpoint
- `GET /stats` - System and session statistics
- `GET /webhook/whatsapp` - WhatsApp webhook verification
- `POST /webhook/whatsapp` - WhatsApp message processing

## Project Structure

```
├── src/
│   ├── config/          # Configuration management
│   ├── services/        # Business logic services
│   │   ├── formHandler.js       # Main form processing orchestrator
│   │   ├── sessionManager.js    # Session management with cleanup
│   │   ├── messageProcessor.js  # Message processing workflow
│   │   └── userDataCollector.js # User data collection utilities
│   ├── supabase/        # Database services
│   │   └── supabaseService.js   # Supabase integration
│   ├── utils/           # Utility functions
│   │   └── formIdExtractor.js   # Form ID extraction and validation
│   ├── webhook/         # Webhook handlers
│   └── index.js         # Main application entry point
├── test/                # Test files
├── examples/            # Usage examples and documentation
├── FORM_SYSTEM.md       # Detailed system documentation
└── package.json         # Project dependencies and scripts
```

## Form Message Format

Send messages in any of these formats to start a form:

```
Form ID: 92b98594-8319-4138-9584-50651f6d359f
Form Name: Job Application Form
Hello! You're about to start the form...
```

Or simply:
```
hi 92b98594-8319-4138-9584-50651f6d359f
```

See `examples/form-message-examples.md` for complete usage examples.

## Testing

```bash
npm test                    # Run all tests
npm test formHandler       # Run form handler tests
npm run test:watch         # Watch mode for development
```

## Documentation

- `FORM_SYSTEM.md` - Complete system architecture and API documentation
- `examples/form-message-examples.md` - Usage examples and message formats
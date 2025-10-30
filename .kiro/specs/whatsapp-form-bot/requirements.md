# Requirements Document

## Introduction

This feature enhances the WhatsApp ChatGPT bot to support form-based interactions where users can start structured form sessions by providing form IDs. The system will extract form IDs from messages, validate them against a Supabase database, manage user sessions with automatic cleanup, and guide users through form questions step-by-step. The bot will maintain full conversation history during active sessions and support up to 1000 concurrent users with proper session management and 30-minute inactivity timeouts.

## Requirements

### Requirement 1

**User Story:** As a WhatsApp user, I want to start a form session by sending a form ID in various formats, so that I can begin filling out a structured form through the chat interface.

#### Acceptance Criteria

1. WHEN a user sends a message containing a form ID THEN the system SHALL extract the form ID using the FormIdExtractor utility
2. WHEN the system extracts a form ID THEN it SHALL validate the form ID against the Supabase database
3. WHEN a valid form ID is found THEN the system SHALL fetch all questions related to that form ID
4. WHEN form questions are retrieved THEN the system SHALL initialize a new form session for the user
5. WHEN a form ID is invalid or missing THEN the system SHALL send a static error message requesting a valid form ID

### Requirement 2

**User Story:** As a WhatsApp user, I want the system to recognize form IDs in multiple message formats, so that I can start forms using natural language patterns.

#### Acceptance Criteria

1. WHEN a user sends "hi <form-id>" THEN the system SHALL extract the form ID from the hi command pattern
2. WHEN a user sends "Form ID: <form-id>" with optional WhatsApp formatting THEN the system SHALL extract the form ID from the labeled pattern
3. WHEN a user sends a standalone UUID THEN the system SHALL recognize it as a form ID
4. WHEN a user sends "start <form-id>" or "begin <form-id>" THEN the system SHALL extract the form ID from alternative command patterns
5. WHEN a user sends multiline form information containing form ID and name THEN the system SHALL extract the form ID from the multiline pattern

### Requirement 3

**User Story:** As a system administrator, I want the system to manage user sessions efficiently with automatic cleanup, so that the system can handle 1000 concurrent users without memory issues.

#### Acceptance Criteria

1. WHEN a user starts a form session THEN the system SHALL create a session identified by phone number and form ID
2. WHEN a user is inactive for 30 minutes THEN the system SHALL automatically destroy their session
3. WHEN the system manages sessions THEN it SHALL support up to 1000 concurrent active sessions
4. WHEN a session is active THEN the system SHALL maintain full conversation history without trimming
5. WHEN a session expires THEN the system SHALL clean up all associated memory and resources

### Requirement 4

**User Story:** As a WhatsApp user, I want my conversation history to be preserved during my form session, so that I can reference previous questions and answers throughout the form completion process.

#### Acceptance Criteria

1. WHEN a user is in an active form session THEN the system SHALL store all messages in the session history
2. WHEN processing user responses THEN the system SHALL include full conversation context in ChatGPT prompts
3. WHEN a user asks follow-up questions THEN the system SHALL have access to the complete conversation history
4. WHEN a session is active THEN the system SHALL NOT trim or reduce conversation history for memory optimization
5. WHEN a session ends THEN the system SHALL preserve the final conversation state in the database

### Requirement 5

**User Story:** As a developer, I want the system to follow clean architecture patterns with modular components, so that the codebase is maintainable and scalable.

#### Acceptance Criteria

1. WHEN implementing session management THEN the system SHALL create separate modules for session operations
2. WHEN creating functions THEN each function SHALL be no more than 150 lines of code
3. WHEN organizing code THEN the system SHALL use meaningful folder structures and naming conventions
4. WHEN handling form processing THEN the system SHALL separate concerns into distinct service classes
5. WHEN managing database operations THEN the system SHALL use the existing SupabaseService with additional form-specific methods

### Requirement 6

**User Story:** As a WhatsApp user, I want to receive clear feedback when form processing fails, so that I understand what went wrong and how to proceed.

#### Acceptance Criteria

1. WHEN no form ID is found in a message THEN the system SHALL send a formatted error message with examples
2. WHEN a form ID is invalid THEN the system SHALL send a specific error message indicating the form doesn't exist
3. WHEN database errors occur THEN the system SHALL send a generic error message and log detailed errors
4. WHEN session limits are reached THEN the system SHALL inform users about system capacity
5. WHEN form questions cannot be retrieved THEN the system SHALL provide appropriate error feedback

### Requirement 7

**User Story:** As a business owner, I want users to be guided through form questions step-by-step with ChatGPT assistance, so that form completion is intuitive and conversational.

#### Acceptance Criteria

1. WHEN a form session starts THEN the system SHALL pass all form questions to the ChatGPT prompt
2. WHEN ChatGPT processes form interactions THEN it SHALL have access to question metadata and validation rules
3. WHEN users provide answers THEN the system SHALL store responses in the correct question sequence
4. WHEN form completion is detected THEN the system SHALL mark the response as submitted in the database
5. WHEN users need help THEN ChatGPT SHALL provide guidance based on the form structure and requirements
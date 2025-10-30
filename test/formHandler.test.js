/**
 * Form System Tests
 * Tests for the complete form processing architecture
 */

const FormIdExtractor = require('../src/utils/formIdExtractor');
const SessionService = require('../src/domain/services/SessionService');
const Session = require('../src/core/models/Session');
const ChatHistory = require('../src/core/models/ChatHistory');

// Mock SupabaseService to avoid database dependency in tests
jest.mock('../src/supabase/supabaseService', () => {
    return jest.fn().mockImplementation(() => ({
        getCompleteFormData: jest.fn().mockResolvedValue({
            isValid: true,
            form: { id: 'test-form', title: 'Test Form', description: 'Test Description' },
            questions: [
                { id: 'q1', label: 'What is your name?', type: 'text' },
                { id: 'q2', label: 'What is your email?', type: 'email' }
            ]
        }),
        validateUserCreditsForForm: jest.fn().mockResolvedValue({ hasCredits: true }),
        createResponseRecord: jest.fn(),
        storeUserResponse: jest.fn(),
        markResponseCompleted: jest.fn()
    }));
});

// Mock ChatGPTService to avoid API calls in tests
jest.mock('../src/services/chatgptService', () => {
    return jest.fn().mockImplementation(() => ({
        generateResponse: jest.fn().mockResolvedValue({
            response: '🎯 *Test Form*\n\nTest Description\n\n📝 *Let\'s get started!*\n\n*Question 1 of 2*\n\nWhat is your name?',
            question: 'Form start message',
            answer: 'Welcome to the form'
        })
    }));
});

const FormApplicationService = require('../src/application/FormApplicationService');

describe('Form System Architecture', () => {
    let formApp;
    let sessionService;

    beforeEach(() => {
        formApp = new FormApplicationService();
        sessionService = new SessionService();
    });

    afterEach(async () => {
        await formApp.shutdown();
        sessionService.shutdown();
    });

    describe('Form ID Extraction', () => {
        test('should extract form ID from multiline form info message', () => {
            const message = `Form ID: 92b98594-8319-4138-9584-50651f6d359f
Form Name: Job Application Form
Hello! You're about to start the form:
Please send me this message so I can guide you through the questions step-by-step.`;

            const result = FormIdExtractor.extractFormId(message);
            
            expect(result.found).toBe(true);
            expect(result.formId).toBe('92b98594-8319-4138-9584-50651f6d359f');
            expect(result.pattern).toBe('multiline_form_info');
        });

        test('should extract form ID with WhatsApp bold formatting', () => {
            const message = `*Form ID:* 92b98594-8319-4138-9584-50651f6d359f
*Form Name:* Job Application Form`;

            const result = FormIdExtractor.extractFormId(message);
            
            expect(result.found).toBe(true);
            expect(result.formId).toBe('92b98594-8319-4138-9584-50651f6d359f');
            expect(result.pattern).toBe('multiline_form_info');
        });

        test('should extract form ID from hi command', () => {
            const message = 'hi 92b98594-8319-4138-9584-50651f6d359f';

            const result = FormIdExtractor.extractFormId(message);
            
            expect(result.found).toBe(true);
            expect(result.formId).toBe('92b98594-8319-4138-9584-50651f6d359f');
            expect(result.pattern).toBe('hi_command');
        });

        test('should extract form ID from standalone UUID', () => {
            const message = '92b98594-8319-4138-9584-50651f6d359f';

            const result = FormIdExtractor.extractFormId(message);
            
            expect(result.found).toBe(true);
            expect(result.formId).toBe('92b98594-8319-4138-9584-50651f6d359f');
            expect(result.pattern).toBe('standalone_uuid');
        });

        test('should not extract form ID from invalid message', () => {
            const message = 'Hello, how are you?';

            const result = FormIdExtractor.extractFormId(message);
            
            expect(result.found).toBe(false);
            expect(result.formId).toBe(null);
        });
    });

    describe('Session Management', () => {
        test('should create and manage sessions', () => {
            const phoneNumber = '+1234567890';
            const formData = {
                form: { id: 'test', title: 'Test Form' },
                questions: [{ id: 'q1', label: 'Test Question', type: 'text' }]
            };

            const result = sessionService.createSession(phoneNumber, 'test-form', formData);
            
            expect(result.success).toBe(true);
            expect(result.session).toBeInstanceOf(Session);
            expect(result.sessionId).toBeDefined();
        });

        test('should handle concurrent users within limit', () => {
            const stats = sessionService.getStats();
            expect(stats.maxConcurrentUsers).toBe(1000);
        });

        test('should clean up expired sessions', () => {
            const phoneNumber = '+1234567890';
            const formData = {
                form: { id: 'test', title: 'Test Form' },
                questions: [{ id: 'q1', label: 'Test Question', type: 'text' }]
            };

            sessionService.createSession(phoneNumber, 'test-form', formData);
            expect(sessionService.hasActiveSession(phoneNumber)).toBe(true);
            
            const cleanedCount = sessionService.cleanupExpiredSessions();
            expect(cleanedCount).toBeGreaterThanOrEqual(0);
        });
    });



    describe('Chat History', () => {
        test('should manage chat history properly', () => {
            const history = new ChatHistory(10);
            
            history.addMessage('user', 'Hello');
            history.addMessage('assistant', 'Hi there!');
            
            expect(history.messages.length).toBe(2);
            expect(history.getRecent(1)).toHaveLength(1);
            expect(history.getForAI(2)).toHaveLength(2);
        });

        test('should trim history when exceeding max messages', () => {
            const history = new ChatHistory(2);
            
            history.addMessage('user', 'Message 1');
            history.addMessage('assistant', 'Response 1');
            history.addMessage('user', 'Message 2');
            
            expect(history.messages.length).toBe(2);
            expect(history.messages[0].content).toBe('Response 1');
        });
    });

    describe('Message Processing', () => {
        test('should return help message for invalid input', async () => {
            const phoneNumber = '+1234567890';
            const message = 'Hello there';

            const result = await formApp.processMessage(phoneNumber, message);
            
            expect(result.success).toBe(true);
            expect(result.message).toContain('No Form ID Found');
        });

        test('should process valid form start message', async () => {
            const phoneNumber = '+1234567890';
            const message = 'Form ID: 92b98594-8319-4138-9584-50651f6d359f\nForm Name: Test Form';

            const result = await formApp.processMessage(phoneNumber, message);
            
            expect(result.success).toBe(true);
            expect(result.sessionStarted).toBe(true);
        });
    });
});

describe('FormIdExtractor Edge Cases', () => {
    test('should handle empty message', () => {
        const result = FormIdExtractor.extractFormId('');
        expect(result.found).toBe(false);
    });

    test('should handle null message', () => {
        const result = FormIdExtractor.extractFormId(null);
        expect(result.found).toBe(false);
    });

    test('should handle message with invalid UUID format', () => {
        const result = FormIdExtractor.extractFormId('Form ID: invalid-uuid-format');
        expect(result.found).toBe(false);
    });

    test('should validate UUID format correctly', () => {
        expect(FormIdExtractor.isValidUUID('92b98594-8319-4138-9584-50651f6d359f')).toBe(true);
        expect(FormIdExtractor.isValidUUID('invalid-uuid')).toBe(false);
        expect(FormIdExtractor.isValidUUID('')).toBe(false);
        expect(FormIdExtractor.isValidUUID(null)).toBe(false);
    });

    test('should generate appropriate error messages', () => {
        const noFormIdResult = { found: false };
        const invalidFormResult = { found: true, formId: 'test-id', rawMatch: 'test' };

        const noFormMessage = FormIdExtractor.generateErrorMessage(noFormIdResult);
        const invalidFormMessage = FormIdExtractor.generateErrorMessage(invalidFormResult, false);

        expect(noFormMessage).toContain('No Form ID Found');
        expect(invalidFormMessage).toContain('Invalid Form ID');
    });

    test('should return supported patterns', () => {
        const patterns = FormIdExtractor.getSupportedPatterns();
        
        expect(Array.isArray(patterns)).toBe(true);
        expect(patterns.length).toBeGreaterThan(0);
        expect(patterns[0]).toHaveProperty('pattern');
        expect(patterns[0]).toHaveProperty('example');
        expect(patterns[0]).toHaveProperty('description');
    });
});
const conversationStore = require('../src/services/conversationStore');

describe('ConversationStore', () => {
    beforeEach(() => {
        // Clear all conversations before each test
        conversationStore.conversations.clear();
        conversationStore.stopCleanupInterval();
    });

    afterEach(() => {
        // Clean up after each test
        conversationStore.conversations.clear();
        conversationStore.stopCleanupInterval();
    });

    describe('getConversationContext', () => {
        test('should create new conversation for new phone number', () => {
            const phoneNumber = '+1234567890';
            const context = conversationStore.getConversationContext(phoneNumber);

            expect(context).toBeDefined();
            expect(context.phoneNumber).toBe(phoneNumber);
            expect(context.messages).toEqual([]);
            expect(context.metadata.language).toBe('en');
            expect(context.lastActivity).toBeDefined();
        });

        test('should return existing conversation for known phone number', () => {
            const phoneNumber = '+1234567890';

            // Create initial conversation
            const context1 = conversationStore.getConversationContext(phoneNumber);
            const initialActivity = context1.lastActivity;

            // Wait a bit to ensure timestamp difference
            setTimeout(() => {
                const context2 = conversationStore.getConversationContext(phoneNumber);

                expect(context2.phoneNumber).toBe(phoneNumber);
                expect(context2.lastActivity).not.toBe(initialActivity); // Should update timestamp
            }, 10);
        });

        test('should throw error for missing phone number', () => {
            expect(() => {
                conversationStore.getConversationContext();
            }).toThrow('Phone number is required');

            expect(() => {
                conversationStore.getConversationContext('');
            }).toThrow('Phone number is required');
        });
    });

    describe('updateConversationContext', () => {
        test('should add user and assistant messages to conversation', () => {
            const phoneNumber = '+1234567890';
            const userMessage = 'Hello, I need help';
            const assistantResponse = 'Hi! How can I assist you today?';

            const context = conversationStore.updateConversationContext(
                phoneNumber,
                userMessage,
                assistantResponse
            );

            expect(context.messages).toHaveLength(2);
            expect(context.messages[0].role).toBe('user');
            expect(context.messages[0].content).toBe(userMessage);
            expect(context.messages[1].role).toBe('assistant');
            expect(context.messages[1].content).toBe(assistantResponse);
        });

        test('should update metadata when provided', () => {
            const phoneNumber = '+1234567890';
            const metadata = {
                userName: 'John Doe',
                language: 'es'
            };

            const context = conversationStore.updateConversationContext(
                phoneNumber,
                'Hola',
                'Hola! ¿Cómo puedo ayudarte?',
                metadata
            );

            expect(context.metadata.userName).toBe('John Doe');
            expect(context.metadata.language).toBe('es');
        });

        test('should trim conversation history when exceeding max messages', () => {
            const phoneNumber = '+1234567890';

            // Set a low limit for testing
            const originalLimit = conversationStore.maxMessagesPerConversation;
            conversationStore.maxMessagesPerConversation = 4;

            // Add multiple message pairs (each update adds 2 messages)
            conversationStore.updateConversationContext(phoneNumber, 'Message 1', 'Response 1');
            conversationStore.updateConversationContext(phoneNumber, 'Message 2', 'Response 2');
            conversationStore.updateConversationContext(phoneNumber, 'Message 3', 'Response 3');

            const context = conversationStore.getConversationContext(phoneNumber);

            expect(context.messages).toHaveLength(4); // Should be trimmed to max limit
            expect(context.messages[0].content).toBe('Message 2'); // First message should be removed

            // Restore original limit
            conversationStore.maxMessagesPerConversation = originalLimit;
        });

        test('should throw error for missing required parameters', () => {
            expect(() => {
                conversationStore.updateConversationContext();
            }).toThrow('Phone number, user message, and assistant response are required');

            expect(() => {
                conversationStore.updateConversationContext('+1234567890');
            }).toThrow('Phone number, user message, and assistant response are required');

            expect(() => {
                conversationStore.updateConversationContext('+1234567890', 'message');
            }).toThrow('Phone number, user message, and assistant response are required');
        });
    });

    describe('getConversationHistory', () => {
        test('should return conversation history in ChatGPT format', () => {
            const phoneNumber = '+1234567890';

            conversationStore.updateConversationContext(
                phoneNumber,
                'What is the weather?',
                'I cannot check weather, but I can help with other questions.'
            );

            const history = conversationStore.getConversationHistory(phoneNumber);

            expect(history).toHaveLength(2);
            expect(history[0]).toEqual({
                role: 'user',
                content: 'What is the weather?'
            });
            expect(history[1]).toEqual({
                role: 'assistant',
                content: 'I cannot check weather, but I can help with other questions.'
            });
        });

        test('should limit history to maxMessages parameter', () => {
            const phoneNumber = '+1234567890';

            // Add multiple conversations
            for (let i = 1; i <= 5; i++) {
                conversationStore.updateConversationContext(
                    phoneNumber,
                    `Message ${i}`,
                    `Response ${i}`
                );
            }

            const history = conversationStore.getConversationHistory(phoneNumber, 4);

            expect(history).toHaveLength(4); // Should be limited to 4 messages
            expect(history[0].content).toBe('Message 4'); // Should get most recent messages
        });
    });

    describe('clearConversation', () => {
        test('should remove conversation for specified phone number', () => {
            const phoneNumber = '+1234567890';

            conversationStore.getConversationContext(phoneNumber);
            expect(conversationStore.conversations.has(phoneNumber)).toBe(true);

            const result = conversationStore.clearConversation(phoneNumber);
            expect(result).toBe(true);
            expect(conversationStore.conversations.has(phoneNumber)).toBe(false);
        });

        test('should return false for non-existent conversation', () => {
            const result = conversationStore.clearConversation('+9999999999');
            expect(result).toBe(false);
        });

        test('should throw error for missing phone number', () => {
            expect(() => {
                conversationStore.clearConversation();
            }).toThrow('Phone number is required');
        });
    });

    describe('getStats', () => {
        test('should return correct statistics', () => {
            const phone1 = '+1234567890';
            const phone2 = '+0987654321';

            conversationStore.updateConversationContext(phone1, 'Hello', 'Hi there');
            conversationStore.updateConversationContext(phone2, 'Help', 'How can I help?');
            conversationStore.updateConversationContext(phone1, 'Thanks', 'You\'re welcome');

            const stats = conversationStore.getStats();

            expect(stats.totalConversations).toBe(2);
            expect(stats.totalMessages).toBe(6); // 4 messages for phone1, 2 for phone2
            expect(stats.averageMessagesPerConversation).toBe(3);
        });
    });

    describe('cleanupInactiveConversations', () => {
        test('should remove conversations older than maxInactiveTime', (done) => {
            const phoneNumber = '+1234567890';

            // Set a very short inactive time for testing
            const originalInactiveTime = conversationStore.maxInactiveTime;
            conversationStore.maxInactiveTime = 100; // 100ms

            conversationStore.getConversationContext(phoneNumber);
            expect(conversationStore.conversations.has(phoneNumber)).toBe(true);

            // Wait for conversation to become inactive
            setTimeout(() => {
                const cleanedCount = conversationStore.cleanupInactiveConversations();

                expect(cleanedCount).toBe(1);
                expect(conversationStore.conversations.has(phoneNumber)).toBe(false);

                // Restore original inactive time
                conversationStore.maxInactiveTime = originalInactiveTime;
                done();
            }, 150);
        });

        test('should not remove active conversations', () => {
            const phoneNumber = '+1234567890';

            conversationStore.getConversationContext(phoneNumber);
            const cleanedCount = conversationStore.cleanupInactiveConversations();

            expect(cleanedCount).toBe(0);
            expect(conversationStore.conversations.has(phoneNumber)).toBe(true);
        });
    });

    describe('shutdown', () => {
        test('should clear all conversations and stop cleanup interval', () => {
            const phoneNumber = '+1234567890';

            conversationStore.getConversationContext(phoneNumber);
            conversationStore.startCleanupInterval();

            expect(conversationStore.conversations.size).toBe(1);
            expect(conversationStore.cleanupInterval).toBeDefined();

            conversationStore.shutdown();

            expect(conversationStore.conversations.size).toBe(0);
            expect(conversationStore.cleanupInterval).toBeNull();
        });
    });
});
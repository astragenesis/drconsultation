const ChatGPTService = require('../src/services/chatgptService');
const Config = require('../src/config');

// Mock axios
jest.mock('axios');
const axios = require('axios');

// Mock config
jest.mock('../src/config');

describe('ChatGPTService', () => {
    let chatgptService;
    let mockAxiosInstance;

    beforeEach(() => {
        // Reset mocks
        jest.clearAllMocks();

        // Mock config
        Config.getChatGPTConfig.mockReturnValue({
            apiKey: 'sk-test-key',
            model: 'gpt-3.5-turbo',
            systemPrompt: 'You are a helpful assistant.',
            temperature: 0.7,
            maxTokens: 500,
            baseUrl: 'https://api.openai.com/v1'
        });

        // Mock axios instance
        mockAxiosInstance = {
            post: jest.fn()
        };

        axios.create.mockReturnValue(mockAxiosInstance);

        chatgptService = new ChatGPTService();
    });

    describe('constructor', () => {
        it('should initialize with correct configuration', () => {
            expect(Config.getChatGPTConfig).toHaveBeenCalled();
            expect(axios.create).toHaveBeenCalledWith({
                baseURL: 'https://api.openai.com/v1',
                headers: {
                    'Authorization': 'Bearer sk-test-key',
                    'Content-Type': 'application/json'
                },
                timeout: 30000
            });
        });
    });

    describe('generateResponse', () => {
        it('should generate response successfully with valid JSON', async () => {
            const mockResponse = {
                data: {
                    choices: [{
                        message: {
                            content: '{"response": "Hello! How can I help you?", "question": "Hello", "answer": "Hello! How can I help you?"}'
                        }
                    }]
                }
            };

            mockAxiosInstance.post.mockResolvedValue(mockResponse);

            const result = await chatgptService.generateResponse('Hello');

            expect(result).toEqual({
                response: 'Hello! How can I help you?',
                question: 'Hello',
                answer: 'Hello! How can I help you?'
            });

            expect(mockAxiosInstance.post).toHaveBeenCalledWith('/chat/completions', {
                model: 'gpt-3.5-turbo',
                messages: [
                    {
                        role: 'system',
                        content: expect.stringContaining('You are a helpful assistant.')
                    },
                    {
                        role: 'user',
                        content: 'Hello'
                    }
                ],
                temperature: 0.7,
                max_tokens: 500
            });
        });

        it('should handle conversation history', async () => {
            const mockResponse = {
                data: {
                    choices: [{
                        message: {
                            content: '{"response": "I understand you need help.", "question": "Can you help me?", "answer": "Yes, I can help you."}'
                        }
                    }]
                }
            };

            mockAxiosInstance.post.mockResolvedValue(mockResponse);

            const conversationHistory = [
                { role: 'user', content: 'Hello' },
                { role: 'assistant', content: 'Hi there!' }
            ];

            await chatgptService.generateResponse('Can you help me?', conversationHistory);

            expect(mockAxiosInstance.post).toHaveBeenCalledWith('/chat/completions', {
                model: 'gpt-3.5-turbo',
                messages: [
                    {
                        role: 'system',
                        content: expect.stringContaining('You are a helpful assistant.')
                    },
                    {
                        role: 'user',
                        content: 'Hello'
                    },
                    {
                        role: 'assistant',
                        content: 'Hi there!'
                    },
                    {
                        role: 'user',
                        content: 'Can you help me?'
                    }
                ],
                temperature: 0.7,
                max_tokens: 500
            });
        });

        it('should handle non-JSON response gracefully', async () => {
            const mockResponse = {
                data: {
                    choices: [{
                        message: {
                            content: 'This is a plain text response without JSON format.'
                        }
                    }]
                }
            };

            mockAxiosInstance.post.mockResolvedValue(mockResponse);

            const result = await chatgptService.generateResponse('Hello');

            expect(result).toEqual({
                response: 'This is a plain text response without JSON format.',
                question: 'Hello',
                answer: 'This is a plain text response without JSON format.'
            });
        });

        it('should throw error for invalid API response', async () => {
            const mockResponse = {
                data: {
                    choices: []
                }
            };

            mockAxiosInstance.post.mockResolvedValue(mockResponse);

            await expect(chatgptService.generateResponse('Hello')).rejects.toThrow('Invalid response format from ChatGPT API');
        });
    });

    describe('buildMessages', () => {
        it('should build messages with system prompt and user message', () => {
            const messages = chatgptService.buildMessages('Hello');

            expect(messages).toHaveLength(2);
            expect(messages[0].role).toBe('system');
            expect(messages[0].content).toContain('You are a helpful assistant.');
            expect(messages[1].role).toBe('user');
            expect(messages[1].content).toBe('Hello');
        });

        it('should include conversation history', () => {
            const history = [
                { role: 'user', content: 'Hi' },
                { role: 'assistant', content: 'Hello!' }
            ];

            const messages = chatgptService.buildMessages('How are you?', history);

            expect(messages).toHaveLength(4);
            expect(messages[1]).toEqual({ role: 'user', content: 'Hi' });
            expect(messages[2]).toEqual({ role: 'assistant', content: 'Hello!' });
            expect(messages[3]).toEqual({ role: 'user', content: 'How are you?' });
        });

        it('should limit conversation history to last 10 messages', () => {
            const history = Array.from({ length: 15 }, (_, i) => ({
                role: i % 2 === 0 ? 'user' : 'assistant',
                content: `Message ${i}`
            }));

            const messages = chatgptService.buildMessages('Current message', history);

            // System prompt + 10 history messages + current message = 12 total
            expect(messages).toHaveLength(12);
            expect(messages[1].content).toBe('Message 5'); // Should start from message 5 (last 10)
        });
    });

    describe('buildSystemPrompt', () => {
        it('should include base prompt and JSON instructions', () => {
            const prompt = chatgptService.buildSystemPrompt();

            expect(prompt).toContain('You are a helpful assistant.');
            expect(prompt).toContain('IMPORTANT: You must respond with valid JSON');
            expect(prompt).toContain('"response"');
            expect(prompt).toContain('"question"');
            expect(prompt).toContain('"answer"');
        });
    });

    describe('parseResponse', () => {
        it('should parse valid JSON response', () => {
            const jsonResponse = '{"response": "Test response", "question": "Test question", "answer": "Test answer"}';
            const result = chatgptService.parseResponse(jsonResponse, 'Original question');

            expect(result).toEqual({
                response: 'Test response',
                question: 'Test question',
                answer: 'Test answer'
            });
        });

        it('should handle missing fields with defaults', () => {
            const jsonResponse = '{"response": "Test response"}';
            const result = chatgptService.parseResponse(jsonResponse, 'Original question');

            expect(result).toEqual({
                response: 'Test response',
                question: 'Original question',
                answer: 'Test response'
            });
        });

        it('should handle invalid JSON with fallback', () => {
            const invalidJson = 'This is not JSON';
            const result = chatgptService.parseResponse(invalidJson, 'Original question');

            expect(result).toEqual({
                response: 'This is not JSON',
                question: 'Original question',
                answer: 'This is not JSON'
            });
        });

        it('should handle empty response field', () => {
            const jsonResponse = '{"response": "", "question": "Test", "answer": "Test"}';

            const result = chatgptService.parseResponse(jsonResponse, 'Original question');

            // Should fallback to treating the whole response as the answer
            expect(result).toEqual({
                response: '{"response": "", "question": "Test", "answer": "Test"}',
                question: 'Original question',
                answer: '{"response": "", "question": "Test", "answer": "Test"}'
            });
        });
    });

    describe('handleApiError', () => {
        it('should handle 401 authentication error', () => {
            const error = {
                response: {
                    status: 401,
                    data: { error: { message: 'Invalid API key' } }
                }
            };

            const result = chatgptService.handleApiError(error);
            expect(result.message).toContain('authentication failed');
        });

        it('should handle 429 rate limit error', () => {
            const error = {
                response: {
                    status: 429,
                    data: { error: { message: 'Rate limit exceeded' } }
                }
            };

            const result = chatgptService.handleApiError(error);
            expect(result.message).toContain('rate limit exceeded');
        });

        it('should handle 400 bad request error', () => {
            const error = {
                response: {
                    status: 400,
                    data: { error: { message: 'Invalid request format' } }
                }
            };

            const result = chatgptService.handleApiError(error);
            expect(result.message).toContain('Invalid request format');
        });

        it('should handle server errors (5xx)', () => {
            const error = {
                response: {
                    status: 500,
                    data: { error: { message: 'Internal server error' } }
                }
            };

            const result = chatgptService.handleApiError(error);
            expect(result.message).toContain('temporarily unavailable');
        });

        it('should handle timeout errors', () => {
            const error = {
                code: 'ECONNABORTED'
            };

            const result = chatgptService.handleApiError(error);
            expect(result.message).toContain('timed out');
        });

        it('should handle network errors', () => {
            const error = {
                code: 'ENOTFOUND'
            };

            const result = chatgptService.handleApiError(error);
            expect(result.message).toContain('Unable to connect');
        });

        it('should handle unknown errors', () => {
            const error = {
                message: 'Unknown error occurred'
            };

            const result = chatgptService.handleApiError(error);
            expect(result.message).toContain('Unknown error occurred');
        });
    });

    describe('getFallbackResponse', () => {
        it('should return appropriate fallback response', () => {
            const result = chatgptService.getFallbackResponse('Test message');

            expect(result).toEqual({
                response: "I'm having trouble processing your request right now. Please try again in a moment.",
                question: 'Test message',
                answer: "I'm experiencing technical difficulties and cannot provide a proper response at this time."
            });
        });
    });

    describe('testConnection', () => {
        it('should return true for successful connection', async () => {
            const mockResponse = {
                data: {
                    choices: [{
                        message: {
                            content: '{"response": "Test successful", "question": "Hello, this is a test message.", "answer": "Test successful"}'
                        }
                    }]
                }
            };

            mockAxiosInstance.post.mockResolvedValue(mockResponse);

            const result = await chatgptService.testConnection();
            expect(result).toBe(true);
        });

        it('should return false for failed connection', async () => {
            mockAxiosInstance.post.mockRejectedValue(new Error('Connection failed'));

            const result = await chatgptService.testConnection();
            expect(result).toBe(false);
        });
    });
});
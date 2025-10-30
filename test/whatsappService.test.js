const WhatsAppService = require('../src/services/whatsappService');
const axios = require('axios');
const Config = require('../src/config');

// Mock axios
jest.mock('axios');
const mockedAxios = axios;

// Mock Config
jest.mock('../src/config');

describe('WhatsAppService', () => {
    let whatsappService;
    let mockConfig;

    beforeEach(() => {
        // Reset mocks
        jest.clearAllMocks();

        // Mock configuration
        mockConfig = {
            accessToken: 'test_access_token',
            phoneNumberId: '123456789',
            apiVersion: 'v22.0',
            baseUrl: 'https://graph.facebook.com'
        };

        Config.getWhatsAppConfig.mockReturnValue(mockConfig);

        whatsappService = new WhatsAppService();
    });

    describe('constructor', () => {
        it('should initialize with correct configuration', () => {
            expect(whatsappService.config).toEqual(mockConfig);
            expect(whatsappService.baseUrl).toBe('https://graph.facebook.com/v22.0');
            expect(whatsappService.maxRetries).toBe(3);
            expect(whatsappService.retryDelay).toBe(1000);
        });
    });

    describe('sendMessage', () => {
        it('should send message successfully', async () => {
            const mockResponse = {
                data: {
                    messaging_product: 'whatsapp',
                    contacts: [{ input: '+1234567890', wa_id: '1234567890' }],
                    messages: [{ id: 'message_id_123' }]
                }
            };

            mockedAxios.post.mockResolvedValueOnce(mockResponse);

            const result = await whatsappService.sendMessage('+1234567890', 'Hello World');

            expect(mockedAxios.post).toHaveBeenCalledWith(
                'https://graph.facebook.com/v22.0/123456789/messages',
                {
                    messaging_product: 'whatsapp',
                    to: '+1234567890',
                    type: 'text',
                    text: {
                        body: 'Hello World'
                    }
                },
                {
                    headers: {
                        'Authorization': 'Bearer test_access_token',
                        'Content-Type': 'application/json'
                    },
                    timeout: 10000
                }
            );

            expect(result).toEqual(mockResponse.data);
        });

        it('should handle API errors', async () => {
            const mockError = {
                response: {
                    status: 400,
                    data: {
                        error: {
                            message: 'Invalid phone number'
                        }
                    }
                }
            };

            mockedAxios.post.mockRejectedValueOnce(mockError);

            await expect(whatsappService.sendMessage('+1234567890', 'Hello'))
                .rejects.toThrow('WhatsApp API bad request: Invalid phone number');
        });

        it('should retry on retryable errors', async () => {
            const mockError = {
                response: {
                    status: 500,
                    data: {
                        error: {
                            message: 'Internal server error'
                        }
                    }
                }
            };

            const mockSuccess = {
                data: {
                    messages: [{ id: 'message_id_123' }]
                }
            };

            // First call fails, second succeeds
            mockedAxios.post
                .mockRejectedValueOnce(mockError)
                .mockResolvedValueOnce(mockSuccess);

            // Mock sleep to avoid actual delays in tests
            jest.spyOn(whatsappService, 'sleep').mockResolvedValue();

            const result = await whatsappService.sendMessage('+1234567890', 'Hello');

            expect(mockedAxios.post).toHaveBeenCalledTimes(2);
            expect(result).toEqual(mockSuccess.data);
        });
    });

    describe('sendTypingIndicator', () => {
        it('should send typing indicator successfully', async () => {
            const mockResponse = {
                data: {
                    messages: [{ id: 'typing_id_123' }]
                }
            };

            mockedAxios.post.mockResolvedValueOnce(mockResponse);

            const result = await whatsappService.sendTypingIndicator('+1234567890');

            expect(mockedAxios.post).toHaveBeenCalledWith(
                'https://graph.facebook.com/v22.0/123456789/messages',
                {
                    messaging_product: 'whatsapp',
                    to: '+1234567890',
                    type: 'text',
                    text: {
                        body: '⏳ Processing your message...'
                    }
                },
                {
                    headers: {
                        'Authorization': 'Bearer test_access_token',
                        'Content-Type': 'application/json'
                    }
                }
            );

            expect(result).toEqual(mockResponse.data);
        });

        it('should handle typing indicator errors gracefully', async () => {
            const mockError = new Error('Network error');
            mockedAxios.post.mockRejectedValueOnce(mockError);

            const result = await whatsappService.sendTypingIndicator('+1234567890');

            expect(result).toBeNull();
        });
    });

    describe('validatePhoneNumber', () => {
        it('should validate correct phone numbers', () => {
            expect(whatsappService.validatePhoneNumber('+1234567890')).toBe(true);
            expect(whatsappService.validatePhoneNumber('1234567890')).toBe(true);
            expect(whatsappService.validatePhoneNumber('+44123456789')).toBe(true);
        });

        it('should reject invalid phone numbers', () => {
            expect(whatsappService.validatePhoneNumber('')).toBe(false);
            expect(whatsappService.validatePhoneNumber('abc')).toBe(false);
            expect(whatsappService.validatePhoneNumber('+0123456789')).toBe(false); // Can't start with 0
            expect(whatsappService.validatePhoneNumber('123456789012345678')).toBe(false); // Too long
        });
    });

    describe('formatPhoneNumber', () => {
        it('should format phone numbers correctly', () => {
            expect(whatsappService.formatPhoneNumber('1234567890')).toBe('+1234567890');
            expect(whatsappService.formatPhoneNumber('+1234567890')).toBe('+1234567890');
            expect(whatsappService.formatPhoneNumber('(123) 456-7890')).toBe('+1234567890');
            expect(whatsappService.formatPhoneNumber('123-456-7890')).toBe('+1234567890');
        });
    });

    describe('sendFormattedMessage', () => {
        it('should format phone number and send message', async () => {
            const mockResponse = {
                data: {
                    messages: [{ id: 'message_id_123' }]
                }
            };

            mockedAxios.post.mockResolvedValueOnce(mockResponse);

            const result = await whatsappService.sendFormattedMessage('(123) 456-7890', 'Hello');

            expect(mockedAxios.post).toHaveBeenCalledWith(
                expect.any(String),
                expect.objectContaining({
                    to: '+1234567890'
                }),
                expect.any(Object)
            );

            expect(result).toEqual(mockResponse.data);
        });

        it('should reject invalid phone numbers', async () => {
            await expect(whatsappService.sendFormattedMessage('invalid', 'Hello'))
                .rejects.toThrow('Invalid phone number format: invalid');
        });

        it('should reject empty messages', async () => {
            await expect(whatsappService.sendFormattedMessage('+1234567890', ''))
                .rejects.toThrow('Message text cannot be empty');
        });

        it('should truncate long messages', async () => {
            const longMessage = 'a'.repeat(5000);
            const mockResponse = {
                data: {
                    messages: [{ id: 'message_id_123' }]
                }
            };

            mockedAxios.post.mockResolvedValueOnce(mockResponse);

            await whatsappService.sendFormattedMessage('+1234567890', longMessage);

            expect(mockedAxios.post).toHaveBeenCalledWith(
                expect.any(String),
                expect.objectContaining({
                    text: {
                        body: expect.stringMatching(/^a{4093}\.\.\.$/)
                    }
                }),
                expect.any(Object)
            );
        });
    });

    describe('isRetryableError', () => {
        it('should identify retryable errors', () => {
            // Network errors (no response)
            expect(whatsappService.isRetryableError(new Error('Network error'))).toBe(true);

            // Server errors
            expect(whatsappService.isRetryableError({ response: { status: 500 } })).toBe(true);
            expect(whatsappService.isRetryableError({ response: { status: 502 } })).toBe(true);
            expect(whatsappService.isRetryableError({ response: { status: 503 } })).toBe(true);

            // Rate limiting
            expect(whatsappService.isRetryableError({ response: { status: 429 } })).toBe(true);
        });

        it('should identify non-retryable errors', () => {
            // Client errors
            expect(whatsappService.isRetryableError({ response: { status: 400 } })).toBe(false);
            expect(whatsappService.isRetryableError({ response: { status: 401 } })).toBe(false);
            expect(whatsappService.isRetryableError({ response: { status: 403 } })).toBe(false);
            expect(whatsappService.isRetryableError({ response: { status: 404 } })).toBe(false);
        });
    });

    describe('calculateRetryDelay', () => {
        it('should calculate exponential backoff delays', () => {
            expect(whatsappService.calculateRetryDelay(1)).toBe(1000);
            expect(whatsappService.calculateRetryDelay(2)).toBe(2000);
            expect(whatsappService.calculateRetryDelay(3)).toBe(4000);
        });
    });

    describe('handleApiError', () => {
        it('should format different error types', () => {
            // Network error
            const networkError = new Error('Network timeout');
            const formattedNetworkError = whatsappService.handleApiError(networkError);
            expect(formattedNetworkError.message).toBe('WhatsApp API network error: Network timeout');

            // 400 error
            const badRequestError = {
                response: {
                    status: 400,
                    data: {
                        error: {
                            message: 'Invalid request'
                        }
                    }
                }
            };
            const formattedBadRequestError = whatsappService.handleApiError(badRequestError);
            expect(formattedBadRequestError.message).toBe('WhatsApp API bad request: Invalid request');

            // 401 error
            const authError = {
                response: {
                    status: 401,
                    data: {
                        error: {
                            message: 'Invalid token'
                        }
                    }
                }
            };
            const formattedAuthError = whatsappService.handleApiError(authError);
            expect(formattedAuthError.message).toBe('WhatsApp API authentication failed: Invalid token');
        });
    });

    describe('getHealthStatus', () => {
        it('should return health status', () => {
            const health = whatsappService.getHealthStatus();

            expect(health).toEqual({
                service: 'WhatsAppService',
                status: 'healthy',
                config: {
                    phoneNumberId: '123456789',
                    apiVersion: 'v22.0',
                    baseUrl: 'https://graph.facebook.com/v22.0',
                    hasAccessToken: true
                },
                timestamp: expect.any(String)
            });
        });
    });
});
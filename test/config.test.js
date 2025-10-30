const Config = require('../src/config');

describe('Configuration Manager', () => {
    // Store original env vars to restore after tests
    const originalEnv = process.env;

    beforeEach(() => {
        // Reset modules and environment
        jest.resetModules();
        process.env = { ...originalEnv };
    });

    afterAll(() => {
        // Restore original environment
        process.env = originalEnv;
    });

    describe('validateConfig', () => {
        it('should throw error when required environment variables are missing', () => {
            // Clear required env vars
            delete process.env.WHATSAPP_ACCESS_TOKEN;
            delete process.env.WHATSAPP_PHONE_NUMBER_ID;
            delete process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN;

            delete process.env.OPENAI_API_KEY;

            expect(() => {
                Config.validateConfig();
            }).toThrow('Missing required environment variables');
        });

        it('should pass validation with all required environment variables', () => {
            // Set valid env vars
            process.env.WHATSAPP_ACCESS_TOKEN = 'valid_token_123';
            process.env.WHATSAPP_PHONE_NUMBER_ID = '1234567890';
            process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN = 'verify_token_123';
            process.env.OPENAI_API_KEY = 'sk-test123456789';

            expect(() => {
                Config.validateConfig();
            }).not.toThrow();
        });

        it('should throw error for invalid WhatsApp phone number ID format', () => {
            process.env.WHATSAPP_ACCESS_TOKEN = 'valid_token_123';
            process.env.WHATSAPP_PHONE_NUMBER_ID = 'invalid_phone_id';
            process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN = 'verify_token_123';
            process.env.OPENAI_API_KEY = 'sk-test123456789';

            expect(() => {
                Config.validateConfig();
            }).toThrow('Invalid WHATSAPP_PHONE_NUMBER_ID format');
        });

        it('should throw error for invalid OpenAI API key format', () => {
            process.env.WHATSAPP_ACCESS_TOKEN = 'valid_token_123';
            process.env.WHATSAPP_PHONE_NUMBER_ID = '1234567890';
            process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN = 'verify_token_123';
            process.env.OPENAI_API_KEY = 'invalid_key_format';

            expect(() => {
                Config.validateConfig();
            }).toThrow('Invalid OPENAI_API_KEY format');
        });
    });

    describe('getWhatsAppConfig', () => {
        beforeEach(() => {
            process.env.WHATSAPP_ACCESS_TOKEN = 'test_token';
            process.env.WHATSAPP_PHONE_NUMBER_ID = '1234567890';
            process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN = 'verify_token';
        });

        it('should return WhatsApp configuration with default values', () => {
            const config = Config.getWhatsAppConfig();

            expect(config).toEqual({
                accessToken: 'test_token',
                phoneNumberId: '1234567890',
                webhookVerifyToken: 'verify_token',
                apiVersion: 'v22.0',
                baseUrl: 'https://graph.facebook.com'
            });
        });

        it('should return WhatsApp configuration with custom values', () => {
            process.env.WHATSAPP_API_VERSION = 'v21.0';
            process.env.WHATSAPP_BASE_URL = 'https://custom.facebook.com';

            const config = Config.getWhatsAppConfig();

            expect(config.apiVersion).toBe('v21.0');
            expect(config.baseUrl).toBe('https://custom.facebook.com');
        });
    });

    describe('getChatGPTConfig', () => {
        beforeEach(() => {
            process.env.OPENAI_API_KEY = 'sk-test123456789';
        });

        it('should return ChatGPT configuration with default values', () => {
            const config = Config.getChatGPTConfig();

            expect(config).toEqual({
                apiKey: 'sk-test123456789',
                model: 'gpt-3.5-turbo',
                systemPrompt: expect.stringContaining('JSON format'),
                temperature: 0.7,
                maxTokens: 500,
                baseUrl: 'https://api.openai.com/v1'
            });
        });

        it('should return ChatGPT configuration with custom values', () => {
            process.env.OPENAI_MODEL = 'gpt-4';
            process.env.CHATGPT_TEMPERATURE = '0.9';
            process.env.CHATGPT_MAX_TOKENS = '1000';
            process.env.CHATGPT_SYSTEM_PROMPT = 'Custom prompt';

            const config = Config.getChatGPTConfig();

            expect(config.model).toBe('gpt-4');
            expect(config.temperature).toBe(0.9);
            expect(config.maxTokens).toBe(1000);
            expect(config.systemPrompt).toBe('Custom prompt');
        });
    });

    describe('getServerConfig', () => {
        it('should return server configuration with default values', () => {
            // Clear NODE_ENV to test default
            delete process.env.NODE_ENV;

            const config = Config.getServerConfig();

            expect(config).toEqual({
                port: 3000,
                nodeEnv: 'development',
                logLevel: 'info'
            });
        });

        it('should return server configuration with custom values', () => {
            process.env.PORT = '8080';
            process.env.NODE_ENV = 'production';
            process.env.LOG_LEVEL = 'debug';

            const config = Config.getServerConfig();

            expect(config.port).toBe(8080);
            expect(config.nodeEnv).toBe('production');
            expect(config.logLevel).toBe('debug');
        });
    });

    describe('maskSecret', () => {
        it('should mask long secrets correctly', () => {
            const secret = 'sk-1234567890abcdef';
            const masked = Config.maskSecret(secret);

            expect(masked).toBe('sk-1***cdef');
        });

        it('should mask short secrets', () => {
            const secret = 'short';
            const masked = Config.maskSecret(secret);

            expect(masked).toBe('***');
        });

        it('should handle empty or null secrets', () => {
            expect(Config.maskSecret('')).toBe('***');
            expect(Config.maskSecret(null)).toBe('***');
            expect(Config.maskSecret(undefined)).toBe('***');
        });
    });

    describe('getAllConfig', () => {
        beforeEach(() => {
            // Set valid env vars for all config
            process.env.WHATSAPP_ACCESS_TOKEN = 'whatsapp_token_123';
            process.env.WHATSAPP_PHONE_NUMBER_ID = '1234567890';
            process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN = 'verify_token_123';
            process.env.OPENAI_API_KEY = 'sk-openai123456789';
            process.env.PORT = '3000';
        });

        it('should return all configuration with masked secrets', () => {
            const config = Config.getAllConfig();

            expect(config).toHaveProperty('whatsapp');
            expect(config).toHaveProperty('chatgpt');
            expect(config).toHaveProperty('webhook');
            expect(config).toHaveProperty('server');

            // Check that secrets are masked
            expect(config.whatsapp.accessToken).toBe('what***_123');            expect(config.chatgpt.apiKey).toBe('sk-o***6789');
        });
    });
});
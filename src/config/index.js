require('dotenv').config();

/**
 * Configuration Manager
 * Centralized configuration management with validation
 */
class Config {
    constructor() {
        this.validateConfig();
    }

    /**
     * Get WhatsApp API configuration
     * @returns {Object} WhatsApp configuration object
     */
    static getWhatsAppConfig() {
        return {
            accessToken: process.env.WHATSAPP_ACCESS_TOKEN,
            phoneNumberId: process.env.WHATSAPP_PHONE_NUMBER_ID,
            webhookVerifyToken: process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN,
            apiVersion: process.env.WHATSAPP_API_VERSION || 'v22.0',
            baseUrl: process.env.WHATSAPP_BASE_URL || 'https://graph.facebook.com'
        };
    }

    /**
     * Get ChatGPT API configuration
     * @returns {Object} ChatGPT configuration object
     */
    static getChatGPTConfig() {
        return {
            apiKey: process.env.OPENAI_API_KEY,
            model: 'gpt-4o-mini' || 'gpt-3.5-turbo',
            systemPrompt: process.env.CHATGPT_SYSTEM_PROMPT || 'You are a helpful assistant. Please respond in JSON format with the following structure: {"response": "your response here", "question": "the user\'s question", "answer": "your answer"}',
            temperature: parseFloat(process.env.CHATGPT_TEMPERATURE) || 0.7,
            maxTokens: null,
            baseUrl: process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1'
        };
    }

    /**
     * Get webhook security configuration
     * @returns {Object} Webhook configuration object
     */
    static getWebhookConfig() {
        return {
            verifyToken: process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN,
            endpoint: process.env.WEBHOOK_ENDPOINT || '/webhook/whatsapp'
        };
    }

    /**
     * Get server configuration
     * @returns {Object} Server configuration object
     */
    static getServerConfig() {
        return {
            port: parseInt(process.env.PORT) || 3000,
            nodeEnv: process.env.NODE_ENV || 'development',
            logLevel: process.env.LOG_LEVEL || 'info'
        };
    }

    /**
     * Validate required environment variables
     * @throws {Error} If required configuration is missing
     */
    static validateConfig() {
        const requiredEnvVars = [
            'WHATSAPP_ACCESS_TOKEN',
            'WHATSAPP_PHONE_NUMBER_ID',
            'WHATSAPP_WEBHOOK_VERIFY_TOKEN',
            'OPENAI_API_KEY'
        ];

        const missingVars = [];

        for (const envVar of requiredEnvVars) {
            if (!process.env[envVar] || process.env[envVar].trim() === '') {
                missingVars.push(envVar);
            }
        }

        if (missingVars.length > 0) {
            throw new Error(
                `Missing required environment variables: ${missingVars.join(', ')}. ` +
                'Please check your .env file or environment configuration.'
            );
        }

        // Validate specific formats
        this.validateWhatsAppConfig();
        this.validateChatGPTConfig();
    }

    /**
     * Validate WhatsApp specific configuration
     * @throws {Error} If WhatsApp configuration is invalid
     */
    static validateWhatsAppConfig() {
        const config = this.getWhatsAppConfig();

        // Validate access token format (should start with specific pattern)
        if (!config.accessToken.match(/^[A-Za-z0-9_-]+$/)) {
            throw new Error('Invalid WHATSAPP_ACCESS_TOKEN format');
        }

        // Validate phone number ID (should be numeric)
        if (!config.phoneNumberId.match(/^\d+$/)) {
            throw new Error('Invalid WHATSAPP_PHONE_NUMBER_ID format - should be numeric');
        }

        // Validate webhook verify token (should be non-empty string)
        if (config.webhookVerifyToken.length < 8) {
            throw new Error('WHATSAPP_WEBHOOK_VERIFY_TOKEN should be at least 8 characters long');
        }
    }

    /**
     * Validate ChatGPT specific configuration
     * @throws {Error} If ChatGPT configuration is invalid
     */
    static validateChatGPTConfig() {
        const config = this.getChatGPTConfig();

        // Validate OpenAI API key format
        if (!config.apiKey.startsWith('sk-')) {
            throw new Error('Invalid OPENAI_API_KEY format - should start with "sk-"');
        }

        // Validate model name
        const validModels = ['gpt-3.5-turbo', 'gpt-4', 'gpt-4-turbo-preview', 'gpt-4o'];
        if (!validModels.includes(config.model)) {
            console.warn(`Warning: Using non-standard OpenAI model: ${config.model}`);
        }

        // Validate temperature range
        if (config.temperature < 0 || config.temperature > 2) {
            throw new Error('CHATGPT_TEMPERATURE must be between 0 and 2');
        }

        // Validate max tokens
        if (config.maxTokens < 1 || config.maxTokens > 4096) {
            throw new Error('CHATGPT_MAX_TOKENS must be between 1 and 4096');
        }
    }

    /**
     * Get all configuration as a single object (for debugging)
     * Note: Sensitive values are masked
     * @returns {Object} Complete configuration object with masked secrets
     */
    static getAllConfig() {
        const whatsapp = this.getWhatsAppConfig();
        const chatgpt = this.getChatGPTConfig();
        const webhook = this.getWebhookConfig();
        const server = this.getServerConfig();

        return {
            whatsapp: {
                ...whatsapp,
                accessToken: this.maskSecret(whatsapp.accessToken)
            },
            chatgpt: {
                ...chatgpt,
                apiKey: this.maskSecret(chatgpt.apiKey)
            },
            webhook: {
                ...webhook,
                verifyToken: this.maskSecret(webhook.verifyToken)
            },
            server
        };
    }

    /**
     * Mask sensitive configuration values for logging
     * @param {string} secret - The secret to mask
     * @returns {string} Masked secret
     */
    static maskSecret(secret) {
        if (!secret || secret.length < 8) {
            return '***';
        }
        return secret.substring(0, 4) + '***' + secret.substring(secret.length - 4);
    }
}

module.exports = Config;
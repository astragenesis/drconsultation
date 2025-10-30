const axios = require('axios');
const Config = require('../config');

/**
 * WhatsApp API Service
 * Handles sending messages via Meta WhatsApp Graph API v22.0
 */
class WhatsAppService {
    constructor() {
        this.config = Config.getWhatsAppConfig();
        this.baseUrl = `${this.config.baseUrl}/${this.config.apiVersion}`;
        this.maxRetries = 3;
        this.retryDelay = 1000; // 1 second base delay
    }

    /**
     * Send text message to WhatsApp user
     * @param {string} recipientPhone - Phone number of the recipient (with country code)
     * @param {string} messageText - Text message to send
     * @param {string} phoneNumberId - Optional phone number ID (uses config default if not provided)
     * @returns {Promise<Object>} API response from WhatsApp
     */
    async sendMessage(recipientPhone, messageText, phoneNumberId = null) {
        const phoneId = phoneNumberId || this.config.phoneNumberId;
        const url = `${this.baseUrl}/${phoneId}/messages`;

        const payload = {
            messaging_product: "whatsapp",
            to: recipientPhone,
            type: "text",
            text: {
                body: messageText
            }
        };

        const headers = {
            'Authorization': `Bearer ${this.config.accessToken}`,
            'Content-Type': 'application/json'
        };

        try {
            console.log(`Sending WhatsApp message to ${recipientPhone}`);
            const response = await this.makeRequestWithRetry(url, payload, headers);
            console.log(`Message sent successfully to ${recipientPhone}:`, response.data);
            return response.data;
        } catch (error) {
            console.error(`Failed to send WhatsApp message to ${recipientPhone}:`, error.message);
            throw this.handleApiError(error);
        }
    }

    /**
     * Send typing indicator to show bot is processing
     * @param {string} recipientPhone - Phone number of the recipient
     * @param {string} phoneNumberId - Optional phone number ID (uses config default if not provided)
     * @returns {Promise<Object>} API response from WhatsApp
     */
    async sendTypingIndicator(recipientPhone, phoneNumberId = null) {
        const phoneId = phoneNumberId || this.config.phoneNumberId;
        const url = `${this.baseUrl}/${phoneId}/messages`;

        const payload = {
            messaging_product: "whatsapp",
            to: recipientPhone,
            type: "text",
            text: {
                body: "⏳ Processing your message..."
            }
        };

        const headers = {
            'Authorization': `Bearer ${this.config.accessToken}`,
            'Content-Type': 'application/json'
        };

        try {
            console.log(`Sending typing indicator to ${recipientPhone}`);
            const response = await axios.post(url, payload, { headers });
            return response.data;
        } catch (error) {
            // Don't throw error for typing indicator failures, just log
            console.warn(`Failed to send typing indicator to ${recipientPhone}:`, error.message);
            return null;
        }
    }

    /**
     * Make HTTP request with retry logic and exponential backoff
     * @param {string} url - API endpoint URL
     * @param {Object} payload - Request payload
     * @param {Object} headers - Request headers
     * @param {number} attempt - Current attempt number
     * @returns {Promise<Object>} API response
     */
    async makeRequestWithRetry(url, payload, headers, attempt = 1) {
        try {
            const response = await axios.post(url, payload, {
                headers,
                timeout: 10000 // 10 second timeout
            });
            return response;
        } catch (error) {
            if (attempt >= this.maxRetries) {
                throw error;
            }

            // Check if error is retryable
            if (this.isRetryableError(error)) {
                const delay = this.calculateRetryDelay(attempt);
                console.log(`Request failed (attempt ${attempt}/${this.maxRetries}), retrying in ${delay}ms...`);

                await this.sleep(delay);
                return this.makeRequestWithRetry(url, payload, headers, attempt + 1);
            }

            throw error;
        }
    }

    /**
     * Check if an error is retryable
     * @param {Error} error - The error to check
     * @returns {boolean} True if error is retryable
     */
    isRetryableError(error) {
        if (!error.response) {
            // Network errors are retryable
            return true;
        }

        const status = error.response.status;

        // Retry on server errors and rate limiting
        if (status >= 500 || status === 429) {
            return true;
        }

        // Don't retry on client errors (400-499, except 429)
        return false;
    }

    /**
     * Calculate retry delay with exponential backoff
     * @param {number} attempt - Current attempt number
     * @returns {number} Delay in milliseconds
     */
    calculateRetryDelay(attempt) {
        // Exponential backoff: 1s, 2s, 4s, etc.
        return this.retryDelay * Math.pow(2, attempt - 1);
    }

    /**
     * Sleep for specified milliseconds
     * @param {number} ms - Milliseconds to sleep
     * @returns {Promise<void>}
     */
    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    /**
     * Handle and format API errors
     * @param {Error} error - The original error
     * @returns {Error} Formatted error
     */
    handleApiError(error) {
        if (!error.response) {
            // Network error
            return new Error(`WhatsApp API network error: ${error.message}`);
        }

        const status = error.response.status;
        const data = error.response.data;

        switch (status) {
            case 400:
                return new Error(`WhatsApp API bad request: ${data.error?.message || 'Invalid request'}`);
            case 401:
                return new Error(`WhatsApp API authentication failed: ${data.error?.message || 'Invalid access token'}`);
            case 403:
                return new Error(`WhatsApp API forbidden: ${data.error?.message || 'Insufficient permissions'}`);
            case 404:
                return new Error(`WhatsApp API not found: ${data.error?.message || 'Phone number or endpoint not found'}`);
            case 429:
                return new Error(`WhatsApp API rate limit exceeded: ${data.error?.message || 'Too many requests'}`);
            case 500:
            case 502:
            case 503:
            case 504:
                return new Error(`WhatsApp API server error: ${data.error?.message || 'Internal server error'}`);
            default:
                return new Error(`WhatsApp API error (${status}): ${data.error?.message || error.message}`);
        }
    }

    /**
     * Validate phone number format
     * @param {string} phoneNumber - Phone number to validate
     * @returns {boolean} True if valid
     */
    validatePhoneNumber(phoneNumber) {
        // WhatsApp phone numbers should include country code and be numeric
        const phoneRegex = /^\+?[1-9]\d{1,14}$/;
        return phoneRegex.test(phoneNumber);
    }

    /**
     * Format phone number for WhatsApp API
     * @param {string} phoneNumber - Raw phone number
     * @returns {string} Formatted phone number
     */
    formatPhoneNumber(phoneNumber) {
        // Remove any non-digit characters except +
        let formatted = phoneNumber.replace(/[^\d+]/g, '');

        // Ensure it starts with + if it doesn't already
        if (!formatted.startsWith('+')) {
            formatted = '+' + formatted;
        }

        return formatted;
    }

    /**
     * Send message with automatic phone number formatting and validation
     * @param {string} recipientPhone - Phone number of the recipient
     * @param {string} messageText - Text message to send
     * @returns {Promise<Object>} API response from WhatsApp
     */
    async sendFormattedMessage(recipientPhone, messageText) {
        // Format and validate phone number
        const formattedPhone = this.formatPhoneNumber(recipientPhone);

        if (!this.validatePhoneNumber(formattedPhone)) {
            throw new Error(`Invalid phone number format: ${recipientPhone}`);
        }

        // Validate message text
        if (!messageText || messageText.trim().length === 0) {
            throw new Error('Message text cannot be empty');
        }

        // WhatsApp has a 4096 character limit for text messages
        if (messageText.length > 4096) {
            console.warn(`Message too long (${messageText.length} chars), truncating to 4096 characters`);
            messageText = messageText.substring(0, 4093) + '...';
        }

        return this.sendMessage(formattedPhone, messageText);
    }

    /**
     * Get service health status
     * @returns {Object} Service health information
     */
    getHealthStatus() {
        return {
            service: 'WhatsAppService',
            status: 'healthy',
            config: {
                phoneNumberId: this.config.phoneNumberId,
                apiVersion: this.config.apiVersion,
                baseUrl: this.baseUrl,
                hasAccessToken: !!this.config.accessToken
            },
            timestamp: new Date().toISOString()
        };
    }
}

module.exports = WhatsAppService;
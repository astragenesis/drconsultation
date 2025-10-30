const OpenAI = require('openai');
const Config = require('../config');

/**
 * ChatGPT Service
 * Handles integration with OpenAI ChatGPT API using official OpenAI package
 */
class ChatGPTService {
    constructor() {
        this.config = Config.getChatGPTConfig();
        this.openai = new OpenAI({
            apiKey: this.config.apiKey,
            timeout: 30000 // 30 second timeout
        });
    }

    /**
     * Generate response from ChatGPT with conversation context
     * @param {string} userMessage - The user's message
     * @param {Array} conversationHistory - Array of previous messages
     * @param {string} customSystemPrompt - Custom system prompt (optional)
     * @returns {Promise<Object>} Parsed ChatGPT response
     */
    async generateResponse(userMessage, conversationHistory = [], customSystemPrompt = null) {
        try {
            const messages = this.buildMessages(userMessage, conversationHistory, customSystemPrompt);

            // Removed verbose logging

            const requestParams = {
                model: this.config.model,
                messages: messages,
                temperature: this.config.temperature,
                response_format: { type: "json_object" }
            };

            // // Only add max_tokens if it's not null
            // if (this.config.maxTokens !== null) {
            //     requestParams.max_tokens = this.config.maxTokens;
            // }

            // console.log('📤 OpenAI Request Params:', {
            //     model: requestParams.model,
            //     messageCount: messages.length,
            //     temperature: requestParams.temperature,
            //     maxTokens: requestParams.max_tokens || 'unlimited',
            //     responseFormat: requestParams.response_format
            // });
            console.log('📤 OpenAI Request Params:', requestParams);

            const completion = await this.openai.chat.completions.create(requestParams);

            if (!completion.choices || completion.choices.length === 0) {
                throw new Error('No response choices returned from OpenAI API');
            }

            const aiResponse = completion.choices[0].message.content;

            console.log('📥 OpenAI Response:', aiResponse);

            // Removed verbose logging
            return this.parseResponse(aiResponse, userMessage);

        } catch (error) {
            console.error('❌ OpenAI API error:', error.message);
            if (error.response) {
                console.error('❌ Error details:', error.response.data);
            }
            throw this.handleApiError(error);
        }
    }

    /**
     * Build messages array for ChatGPT API request
     * @param {string} userMessage - Current user message
     * @param {Array} conversationHistory - Previous conversation messages
     * @param {string} customSystemPrompt - Custom system prompt (optional)
     * @returns {Array} Formatted messages array
     */
    buildMessages(userMessage, conversationHistory = [], customSystemPrompt = null) {
        const messages = [];

        // Add system prompt (use custom if provided, otherwise default)
        messages.push({
            role: 'system',
            content: customSystemPrompt || this.buildSystemPrompt()
        });

        // Add conversation history (using full history)
        for (const historyMessage of conversationHistory) {
            messages.push({
                role: historyMessage.role,
                content: historyMessage.content
            });
        }

        // Only add current user message if it's not already the last message in history
        const lastMessage = conversationHistory[conversationHistory.length - 1];
        const shouldAddCurrentMessage = !lastMessage ||
            lastMessage.role !== 'user' ||
            lastMessage.content !== userMessage;

        if (shouldAddCurrentMessage) {
            messages.push({
                role: 'user',
                content: userMessage
            });
        }

        return messages;
    }





    /**
     * Build system prompt with custom instructions
     * @returns {string} Complete system prompt
     */
    buildSystemPrompt() {
        return this.config.systemPrompt;
    }

    /**
     * Parse ChatGPT response (extract response from JSON format)
     * @param {string} apiResponse - Raw response from ChatGPT
     * @param {string} originalQuestion - Original user question for context
     * @returns {Object} Parsed response object
     */
    parseResponse(apiResponse, originalQuestion) {
        try {
            // Try to parse the JSON response
            const jsonResponse = JSON.parse(apiResponse.trim());

            // Extract only the response field from the JSON
            const responseText = jsonResponse.response || '';

            return {
                response: responseText,
                question: originalQuestion,
                answer: responseText,
                questionList: jsonResponse.question_list || []
            };
        } catch (error) {
            console.warn('⚠️ Failed to parse JSON response from ChatGPT, using raw response:', error.message);
            console.warn('📄 Raw response that failed:', apiResponse);

            // Try to extract JSON if it's embedded in text
            const jsonMatch = apiResponse.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
                try {
                    // Attempting to parse extracted JSON
                    const jsonResponse = JSON.parse(jsonMatch[0]);
                    const responseText = jsonResponse.response || '';

                    return {
                        response: responseText,
                        question: originalQuestion,
                        answer: responseText,
                        questionList: jsonResponse.question_list || []
                    };
                } catch (e) {
                    console.warn('⚠️ Extracted JSON also failed to parse');
                }
            }

            // Final fallback to raw response if JSON parsing fails
            return {
                response: apiResponse.trim(),
                question: originalQuestion,
                answer: apiResponse.trim(),
                questionList: []
            };
        }
    }

    /**
     * Handle ChatGPT API errors and provide appropriate error responses
     * @param {Error} error - The error that occurred
     * @returns {Error} Processed error with appropriate message
     */
    handleApiError(error) {
        // Handle OpenAI package specific errors
        if (error.status) {
            switch (error.status) {
                case 401:
                    return new Error('OpenAI API authentication failed. Please check your API key.');

                case 429:
                    return new Error('OpenAI API rate limit exceeded. Please try again later.');

                case 400:
                    const errorMessage = error.message || 'Invalid request to OpenAI API';
                    return new Error(`OpenAI API error: ${errorMessage}`);

                case 500:
                case 502:
                case 503:
                case 504:
                    return new Error('OpenAI API is temporarily unavailable. Please try again later.');

                default:
                    return new Error(`OpenAI API error (${error.status}): ${error.message || 'Unknown error'}`);
            }
        } else if (error.code === 'ECONNABORTED') {
            // Timeout error
            return new Error('OpenAI API request timed out. Please try again.');
        } else if (error.code === 'ENOTFOUND' || error.code === 'ECONNREFUSED') {
            // Network error
            return new Error('Unable to connect to OpenAI API. Please check your internet connection.');
        } else {
            // Other errors (including OpenAI package errors)
            return new Error(`OpenAI service error: ${error.message}`);
        }
    }

    /**
     * Get fallback response for when ChatGPT API fails
     * @param {string} userMessage - Original user message
     * @returns {Object} Fallback response object
     */
    getFallbackResponse(userMessage) {
        return {
            response: "I'm having trouble processing your request right now. Please try again in a moment.",
            question: userMessage,
            answer: "I'm experiencing technical difficulties and cannot provide a proper response at this time."
        };
    }

    /**
     * Test the ChatGPT API connection
     * @returns {Promise<boolean>} True if connection is successful
     */
    async testConnection() {
        try {
            const testResponse = await this.generateResponse("Hello, this is a test message.");
            return !!(testResponse && testResponse.response);
        } catch (error) {
            console.error('ChatGPT API connection test failed:', error.message);
            return false;
        }
    }
}

module.exports = ChatGPTService;
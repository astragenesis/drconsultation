/**
 * Message Processor Service
 * Handles the core business logic for processing WhatsApp messages
 * Orchestrates the flow between Form Application Service and WhatsApp services
 */

const FormApplicationService = require('../application/FormApplicationService');
const WhatsAppService = require('./whatsappService');

class MessageProcessor {
    constructor() {
        this.formApplicationService = new FormApplicationService();
        this.whatsappService = new WhatsAppService();
    }

    /**
     * Process incoming WhatsApp message with form handling
     * Flow: webhook → Form Handler → WhatsApp response
     * @param {Object} messageData - Parsed message data from webhook
     * @returns {Promise<Object>} Processing result
     */
    async processMessage(messageData) {
        try {
            const { phoneNumber, messageContent, metadata = {} } = messageData;

            if (!phoneNumber || !messageContent) {
                throw new Error('Phone number and message content are required');
            }

            console.log(`Processing message from ${phoneNumber}: "${messageContent}"`);

            // Process message through form application service
            const formResult = await this.formApplicationService.processMessage(phoneNumber, messageContent, metadata);

            if (!formResult.success) {
                console.error(`Form processing failed for ${phoneNumber}:`, formResult.error);
                
                // Send error message to user
                try {
                    await this.whatsappService.sendFormattedMessage(phoneNumber, formResult.message);
                } catch (whatsappError) {
                    console.error('WhatsApp API error:', whatsappError.message);
                }

                return {
                    success: false,
                    phoneNumber,
                    error: formResult.error,
                    response: formResult.message,
                    timestamp: new Date().toISOString()
                };
            }

            // Send response back to user via WhatsApp
            try {
                console.log(`Sending WhatsApp response to ${phoneNumber}`);
                await this.whatsappService.sendFormattedMessage(phoneNumber, formResult.message);
                console.log(`WhatsApp message sent successfully to ${phoneNumber}`);

            } catch (whatsappError) {
                console.error('WhatsApp API error:', whatsappError.message);

                return {
                    success: false,
                    phoneNumber,
                    error: `Failed to send WhatsApp message: ${whatsappError.message}`,
                    response: formResult.message,
                    formProcessed: true
                };
            }

            return {
                success: true,
                phoneNumber,
                response: formResult.message,
                formProcessed: true,
                sessionStarted: formResult.sessionStarted || false,
                isCompleted: formResult.isCompleted || false,
                timestamp: new Date().toISOString()
            };

        } catch (error) {
            console.error('Error processing message:', error);
            return {
                success: false,
                error: error.message,
                phoneNumber: messageData.phoneNumber || 'unknown',
                timestamp: new Date().toISOString()
            };
        }
    }

    /**
     * Extract message content from Meta webhook payload
     * @param {Object} payload - Raw webhook payload from Meta
     * @returns {Object} Extracted message data
     */
    extractMessageContent(payload) {
        try {
            if (!payload.entry || !payload.entry[0] || !payload.entry[0].changes) {
                throw new Error('Invalid webhook payload structure');
            }

            const change = payload.entry[0].changes[0];
            if (!change.value || !change.value.messages || !change.value.messages[0]) {
                throw new Error('No message found in webhook payload');
            }

            const message = change.value.messages[0];
            const phoneNumberId = change.value.metadata.phone_number_id;

            return {
                phoneNumber: message.from,
                messageContent: message.text?.body || '',
                messageId: message.id,
                timestamp: message.timestamp,
                phoneNumberId,
                messageType: message.type,
                metadata: {
                    messageId: message.id,
                    timestamp: message.timestamp,
                    phoneNumberId
                }
            };

        } catch (error) {
            console.error('Error extracting message content:', error);
            throw new Error(`Failed to extract message content: ${error.message}`);
        }
    }

    /**
     * Get chat history for user
     * @param {string} phoneNumber - User's phone number
     * @param {number} limit - Maximum messages to return
     * @returns {Array} Chat history
     */
    getChatHistory(phoneNumber, limit = 20) {
        return this.formApplicationService.getChatHistory(phoneNumber, limit);
    }

    /**
     * Health check
     * @returns {Promise<Object>} Health status
     */
    async healthCheck() {
        return await this.formApplicationService.healthCheck();
    }

    /**
     * Get system statistics
     * @returns {Object} System statistics
     */
    getSystemStats() {
        return this.formApplicationService.getSystemStats();
    }

    /**
     * Get active sessions
     * @returns {Array} Active sessions
     */
    getActiveSessions() {
        return this.formApplicationService.getActiveSessions();
    }

    /**
     * Get session info for user
     * @param {string} phoneNumber - User phone number
     * @returns {Object} Session information
     */
    getSessionInfo(phoneNumber) {
        return this.formApplicationService.getSessionInfo(phoneNumber);
    }

    /**
     * Clear session for user
     * @param {string} phoneNumber - User phone number
     * @returns {Object} Clear result
     */
    clearUserSession(phoneNumber) {
        return this.formApplicationService.clearSession(phoneNumber);
    }

    /**
     * Graceful shutdown
     * @returns {Promise<Object>} Shutdown result
     */
    async shutdown() {
        return await this.formApplicationService.shutdown();
    }

    /**
     * Process multiple messages concurrently
     * @param {Array} messageDataArray - Array of message data objects
     * @returns {Promise<Array>} Array of processing results
     */
    async processMultipleMessages(messageDataArray) {
        try {
            console.log(`Processing ${messageDataArray.length} messages concurrently`);

            // Process all messages in parallel for better performance
            const processingPromises = messageDataArray.map(messageData =>
                this.processMessage(messageData).catch(error => ({
                    success: false,
                    phoneNumber: messageData.phoneNumber || 'unknown',
                    error: error.message,
                    timestamp: new Date().toISOString()
                }))
            );

            const results = await Promise.all(processingPromises);

            const successful = results.filter(r => r.success).length;
            const failed = results.filter(r => !r.success).length;

            console.log(`Batch processing complete: ${successful} successful, ${failed} failed`);

            return results;
        } catch (error) {
            console.error('Error in batch message processing:', error);
            throw new Error(`Batch processing failed: ${error.message}`);
        }
    }
}

module.exports = MessageProcessor;
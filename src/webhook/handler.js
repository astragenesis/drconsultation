const Config = require('../config');
const MessageProcessor = require('../services/messageProcessor');

/**
 * WebhookHandler class for handling Meta WhatsApp webhook requests
 * Handles both verification (GET) and message processing (POST) endpoints
 */
class WebhookHandler {
    constructor() {
        this.config = Config.getWebhookConfig();
        this.whatsappConfig = Config.getWhatsAppConfig();
        this.messageProcessor = new MessageProcessor();
        
        // Message deduplication - store processed message IDs
        this.processedMessages = new Set();
        
        // Clean up old message IDs every hour to prevent memory leaks
        setInterval(() => {
            this.processedMessages.clear();
            console.log('Cleared processed messages cache');
        }, 60 * 60 * 1000); // 1 hour
    }

    /**
     * Handle GET request for webhook verification
     * Meta sends this during webhook setup to verify the endpoint
     * 
     * @param {Object} req - Express request object
     * @param {Object} res - Express response object
     * @returns {void}
     */
    async verifyWebhook(req, res) {
        try {
            console.log('Webhook verification request received:', {
                query: req.query,
                headers: {
                    'user-agent': req.get('user-agent'),
                    'x-forwarded-for': req.get('x-forwarded-for')
                }
            });

            // Extract verification parameters from query string
            const mode = req.query['hub.mode'];
            const token = req.query['hub.verify_token'];
            const challenge = req.query['hub.challenge'];

            // Validate that all required parameters are present
            if (!mode || !token || !challenge) {
                console.error('Missing required verification parameters:', {
                    mode: !!mode,
                    token: !!token,
                    challenge: !!challenge
                });

                return res.status(400).json({
                    error: 'Bad Request',
                    message: 'Missing required verification parameters'
                });
            }

            // Verify the mode is 'subscribe'
            if (mode !== 'subscribe') {
                console.error('Invalid hub.mode:', mode);
                return res.status(400).json({
                    error: 'Bad Request',
                    message: 'Invalid hub.mode. Expected "subscribe"'
                });
            }

            // Verify the token matches our configured verify token
            if (token !== this.config.verifyToken) {
                console.error('Token verification failed:', {
                    received: Config.maskSecret(token),
                    expected: Config.maskSecret(this.config.verifyToken)
                });

                return res.status(403).json({
                    error: 'Forbidden',
                    message: 'Invalid verify token'
                });
            }

            // Verification successful - return the challenge
            console.log('Webhook verification successful, returning challenge');
            return res.status(200).send(challenge);

        } catch (error) {
            console.error('Error during webhook verification:', error);
            return res.status(500).json({
                error: 'Internal Server Error',
                message: 'Failed to process webhook verification'
            });
        }
    }

    /**
     * Handle POST request for incoming webhook messages
     * Processes WhatsApp webhook events and extracts message data
     * 
     * @param {Object} req - Express request object
     * @param {Object} res - Express response object
     * @returns {void}
     */
    async handleMessage(req, res) {
        try {
            console.log('Webhook message received:', JSON.stringify(req.body, null, 2));

            // Immediately respond to WhatsApp to prevent retries
            res.status(200).json({ status: 'received' });

            // Extract messages from webhook payload
            const messages = this.extractMessages(req.body);

            if (messages.length === 0) {
                console.log('No messages found in webhook payload');
                return;
            }

            // Process each message through the message processor
            const processingResults = [];

            for (const messageData of messages) {
                console.log('Processing message:', {
                    from: messageData.from,
                    messageId: messageData.messageId,
                    type: messageData.type,
                    content: messageData.content
                });

                // Check for duplicate messages
                if (this.processedMessages.has(messageData.messageId)) {
                    console.log(`Skipping duplicate message: ${messageData.messageId}`);
                    processingResults.push({
                        success: true,
                        phoneNumber: messageData.from,
                        messageId: messageData.messageId,
                        status: 'duplicate_skipped'
                    });
                    continue;
                }

                // Mark message as processed
                this.processedMessages.add(messageData.messageId);

                // Only process text messages for now
                if (messageData.type === 'text' && messageData.content) {
                    try {
                        // Convert webhook message format to processor format
                        const processorInput = {
                            phoneNumber: messageData.from,
                            messageContent: messageData.content,
                            metadata: {
                                messageId: messageData.messageId,
                                timestamp: messageData.timestamp,
                                phoneNumberId: messageData.phoneNumberId,
                                displayPhoneNumber: messageData.displayPhoneNumber
                            }
                        };

                        // Process message through the orchestration flow
                        const result = await this.messageProcessor.processMessage(processorInput);
                        processingResults.push(result);

                        if (result.success) {
                            console.log(`Message processed successfully for ${messageData.from}`);
                        } else {
                            console.error(`Message processing failed for ${messageData.from}:`, result.error);
                        }

                    } catch (processingError) {
                        console.error(`Error processing message from ${messageData.from}:`, processingError);
                        processingResults.push({
                            success: false,
                            phoneNumber: messageData.from,
                            error: processingError.message
                        });
                    }
                } else {
                    console.log(`Skipping non-text message type: ${messageData.type}`);
                    processingResults.push({
                        success: false,
                        phoneNumber: messageData.from,
                        error: `Unsupported message type: ${messageData.type}`
                    });
                }
            }

            // Log processing results (response already sent)
            const successfulProcessing = processingResults.filter(r => r.success).length;
            const failedProcessing = processingResults.filter(r => !r.success).length;

            console.log('Processing completed:', {
                messagesReceived: messages.length,
                messagesProcessed: successfulProcessing,
                messagesFailed: failedProcessing,
                duplicatesSkipped: processingResults.filter(r => r.status === 'duplicate_skipped').length
            });

        } catch (error) {
            console.error('Error handling webhook message:', error);
            // Response already sent, just log the error
        }
    }



    /**
     * Extract messages from Meta WhatsApp webhook payload
     * Parses the complex nested structure to extract user messages and metadata
     * 
     * @param {Object} payload - The webhook payload from Meta
     * @returns {Array} Array of message objects with extracted data
     */
    extractMessages(payload) {
        const messages = [];

        try {
            // Validate payload structure
            if (!payload || !payload.entry || !Array.isArray(payload.entry)) {
                console.warn('Invalid payload structure: missing or invalid entry array');
                return messages;
            }

            // Process each entry in the payload
            for (const entry of payload.entry) {
                if (!entry.changes || !Array.isArray(entry.changes)) {
                    console.warn('Invalid entry structure: missing or invalid changes array');
                    continue;
                }

                // Process each change in the entry
                for (const change of entry.changes) {
                    if (!change.value) {
                        console.warn('Invalid change structure: missing value');
                        continue;
                    }

                    const value = change.value;

                    // Extract metadata (phone number ID, etc.)
                    const metadata = {
                        phoneNumberId: value.metadata?.phone_number_id,
                        displayPhoneNumber: value.metadata?.display_phone_number
                    };

                    // Process messages if they exist
                    if (value.messages && Array.isArray(value.messages)) {
                        for (const message of value.messages) {
                            const extractedMessage = this.extractMessageData(message, metadata);
                            if (extractedMessage) {
                                messages.push(extractedMessage);
                            }
                        }
                    }

                    // Process status updates if they exist (for message delivery status)
                    if (value.statuses && Array.isArray(value.statuses)) {
                        console.log('Received message status updates:', value.statuses.length);
                        // Status updates don't need processing for this task
                    }
                }
            }

        } catch (error) {
            console.error('Error extracting messages from payload:', error);
        }

        return messages;
    }

    /**
     * Extract individual message data from Meta message object
     * Handles different message types and extracts relevant content
     * 
     * @param {Object} message - Individual message object from Meta payload
     * @param {Object} metadata - Metadata from the webhook (phone number ID, etc.)
     * @returns {Object|null} Extracted message data or null if invalid
     */
    extractMessageData(message, metadata) {
        try {
            // Validate required fields
            if (!message.from || !message.id || !message.timestamp) {
                console.warn('Invalid message: missing required fields (from, id, timestamp)');
                return null;
            }

            // Base message data
            const messageData = {
                messageId: message.id,
                from: message.from,
                timestamp: message.timestamp,
                type: message.type,
                phoneNumberId: metadata.phoneNumberId,
                displayPhoneNumber: metadata.displayPhoneNumber,
                content: null,
                rawMessage: message
            };

            // Extract content based on message type
            switch (message.type) {
                case 'text':
                    if (message.text && message.text.body) {
                        messageData.content = message.text.body;
                    } else {
                        console.warn('Text message missing body content');
                        return null;
                    }
                    break;

                case 'image':
                    messageData.content = {
                        mediaId: message.image?.id,
                        mimeType: message.image?.mime_type,
                        sha256: message.image?.sha256,
                        caption: message.image?.caption || null
                    };
                    break;

                case 'audio':
                    messageData.content = {
                        mediaId: message.audio?.id,
                        mimeType: message.audio?.mime_type,
                        sha256: message.audio?.sha256
                    };
                    break;

                case 'video':
                    messageData.content = {
                        mediaId: message.video?.id,
                        mimeType: message.video?.mime_type,
                        sha256: message.video?.sha256,
                        caption: message.video?.caption || null
                    };
                    break;

                case 'document':
                    messageData.content = {
                        mediaId: message.document?.id,
                        mimeType: message.document?.mime_type,
                        sha256: message.document?.sha256,
                        filename: message.document?.filename,
                        caption: message.document?.caption || null
                    };
                    break;

                case 'location':
                    messageData.content = {
                        latitude: message.location?.latitude,
                        longitude: message.location?.longitude,
                        name: message.location?.name,
                        address: message.location?.address
                    };
                    break;

                case 'contacts':
                    messageData.content = {
                        contacts: message.contacts || []
                    };
                    break;

                default:
                    console.warn(`Unsupported message type: ${message.type}`);
                    messageData.content = `Unsupported message type: ${message.type}`;
                    break;
            }

            // Add context information if available
            if (message.context) {
                messageData.context = {
                    messageId: message.context.id,
                    from: message.context.from
                };
            }

            return messageData;

        } catch (error) {
            console.error('Error extracting message data:', error);
            return null;
        }
    }


}

module.exports = WebhookHandler;
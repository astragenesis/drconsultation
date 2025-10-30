/**
 * Chat History Model
 * Manages conversation history with efficient storage and retrieval
 */

class ChatHistory {
    constructor(maxMessages = 50) {
        this.messages = [];
        this.maxMessages = maxMessages;
        this.metadata = {
            createdAt: new Date().toISOString(),
            totalMessages: 0,
            lastActivity: new Date().toISOString()
        };
    }

    /**
     * Add message to history
     * @param {string} role - Message role (user/assistant/system)
     * @param {string} content - Message content
     * @param {Object} metadata - Additional metadata
     */
    addMessage(role, content, metadata = {}) {
        const message = {
            id: this.generateMessageId(),
            role,
            content,
            timestamp: new Date().toISOString(),
            metadata: {
                ...metadata,
                messageIndex: this.metadata.totalMessages
            }
        };

        this.messages.push(message);
        this.metadata.totalMessages++;
        this.metadata.lastActivity = message.timestamp;

        // Trim history if it exceeds max messages
        if (this.messages.length > this.maxMessages) {
            const removed = this.messages.splice(0, this.messages.length - this.maxMessages);
            console.log(`Trimmed ${removed.length} old messages from chat history`);
        }

        return message;
    }

    /**
     * Generate unique message ID
     * @returns {string} Message ID
     */
    generateMessageId() {
        return `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }

    /**
     * Get recent messages
     * @param {number} limit - Maximum number of messages
     * @returns {Array} Recent messages
     */
    getRecent(limit = 10) {
        return this.messages.slice(-limit);
    }

    /**
     * Get messages for AI context (formatted for ChatGPT)
     * @param {number} limit - Maximum number of messages
     * @returns {Array} Messages in AI format
     */
    getForAI(limit = 10) {
        return this.getRecent(limit).map(msg => ({
            role: msg.role,
            content: msg.content
        }));
    }

    /**
     * Get messages by role
     * @param {string} role - Message role to filter by
     * @param {number} limit - Maximum number of messages
     * @returns {Array} Filtered messages
     */
    getByRole(role, limit = null) {
        const filtered = this.messages.filter(msg => msg.role === role);
        return limit ? filtered.slice(-limit) : filtered;
    }

    /**
     * Get messages in date range
     * @param {Date} startDate - Start date
     * @param {Date} endDate - End date
     * @returns {Array} Messages in range
     */
    getByDateRange(startDate, endDate) {
        return this.messages.filter(msg => {
            const msgDate = new Date(msg.timestamp);
            return msgDate >= startDate && msgDate <= endDate;
        });
    }

    /**
     * Search messages by content
     * @param {string} query - Search query
     * @param {boolean} caseSensitive - Case sensitive search
     * @returns {Array} Matching messages
     */
    search(query, caseSensitive = false) {
        const searchTerm = caseSensitive ? query : query.toLowerCase();

        return this.messages.filter(msg => {
            const content = caseSensitive ? msg.content : msg.content.toLowerCase();
            return content.includes(searchTerm);
        });
    }

    /**
     * Get conversation statistics
     * @returns {Object} Statistics
     */
    getStats() {
        const userMessages = this.getByRole('user').length;
        const assistantMessages = this.getByRole('assistant').length;
        const systemMessages = this.getByRole('system').length;

        return {
            totalMessages: this.messages.length,
            userMessages,
            assistantMessages,
            systemMessages,
            averageMessageLength: this.getAverageMessageLength(),
            conversationDuration: this.getConversationDuration(),
            lastActivity: this.metadata.lastActivity,
            createdAt: this.metadata.createdAt
        };
    }

    /**
     * Get average message length
     * @returns {number} Average length
     */
    getAverageMessageLength() {
        if (this.messages.length === 0) return 0;

        const totalLength = this.messages.reduce((sum, msg) => sum + msg.content.length, 0);
        return Math.round(totalLength / this.messages.length);
    }

    /**
     * Get conversation duration in minutes
     * @returns {number} Duration in minutes
     */
    getConversationDuration() {
        if (this.messages.length === 0) return 0;

        const firstMessage = this.messages[0];
        const lastMessage = this.messages[this.messages.length - 1];

        const start = new Date(firstMessage.timestamp);
        const end = new Date(lastMessage.timestamp);

        return Math.round((end - start) / (1000 * 60)); // Convert to minutes
    }

    /**
     * Clear all messages
     */
    clear() {
        this.messages = [];
        this.metadata.totalMessages = 0;
        this.metadata.lastActivity = new Date().toISOString();
    }

    /**
     * Export history for backup/analysis
     * @returns {Object} Exportable data
     */
    export() {
        return {
            messages: this.messages,
            metadata: this.metadata,
            stats: this.getStats(),
            exportedAt: new Date().toISOString()
        };
    }

    /**
     * Import history from backup
     * @param {Object} data - Imported data
     */
    import(data) {
        if (data.messages && Array.isArray(data.messages)) {
            this.messages = data.messages;
        }

        if (data.metadata) {
            this.metadata = { ...this.metadata, ...data.metadata };
        }
    }

    /**
     * Get formatted conversation for display
     * @param {number} limit - Maximum messages to include
     * @returns {string} Formatted conversation
     */
    getFormattedConversation(limit = 20) {
        const recent = this.getRecent(limit);

        return recent.map(msg => {
            const time = new Date(msg.timestamp).toLocaleTimeString();
            const role = msg.role.charAt(0).toUpperCase() + msg.role.slice(1);
            return `[${time}] ${role}: ${msg.content}`;
        }).join('\n');
    }

    /**
     * Serialize for JSON storage
     * @returns {Object} Serializable data
     */
    toJSON() {
        return {
            messages: this.messages,
            maxMessages: this.maxMessages,
            metadata: this.metadata
        };
    }

    /**
     * Create from serialized data
     * @param {Object} data - Serialized data
     * @returns {ChatHistory} ChatHistory instance
     */
    static fromJSON(data) {
        const history = new ChatHistory(data.maxMessages);
        history.messages = data.messages || [];
        history.metadata = data.metadata || history.metadata;
        return history;
    }
}

module.exports = ChatHistory;
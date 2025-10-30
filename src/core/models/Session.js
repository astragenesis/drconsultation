/**
 * Session Model
 * Represents a user form session with all related data
 */

const { SESSION_STATUS } = require('../constants');

class Session {
    constructor(phoneNumber, formId, formData, initialData = {}) {
        this.phoneNumber = phoneNumber;
        this.formId = formId;
        this.formData = formData;
        this.currentQuestionIndex = 0;
        this.responses = new Array(formData.questions.length).fill(null);
        this.responseRecordId = null;
        this.status = SESSION_STATUS.ACTIVE;
        this.startedAt = new Date().toISOString();
        this.lastActivity = new Date().toISOString();
        this.completedAt = null;
        this.userData = {
            name: initialData.name || null,
            email: initialData.email || null,
            phoneNumber
        };
        this.chatHistory = [];
        this.metadata = {
            userAgent: initialData.userAgent || 'WhatsApp',
            sessionId: this.generateSessionId(),
            formVersion: formData.form.version || '1.0'
        };
    }

    /**
     * Generate unique session ID
     * @returns {string} Session ID
     */
    generateSessionId() {
        return `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }

    /**
     * Update last activity timestamp
     */
    updateActivity() {
        this.lastActivity = new Date().toISOString();
    }

    /**
     * Add message to chat history
     * @param {string} role - Message role (user/assistant)
     * @param {string} content - Message content
     * @param {Object} metadata - Additional metadata
     */
    addMessage(role, content, metadata = {}) {
        this.chatHistory.push({
            role,
            content,
            timestamp: new Date().toISOString(),
            questionIndex: this.currentQuestionIndex,
            ...metadata
        });
        this.updateActivity();
    }

    /**
     * Set response for current question
     * @param {any} response - User response
     * @returns {boolean} Success status
     */
    setCurrentResponse(response) {
        if (this.currentQuestionIndex >= 0 && this.currentQuestionIndex < this.responses.length) {
            this.responses[this.currentQuestionIndex] = response;
            this.updateActivity();
            return true;
        }
        return false;
    }

    /**
     * Move to next question
     * @returns {Object} Navigation result
     */
    moveToNext() {
        this.currentQuestionIndex++;
        this.updateActivity();
        
        return {
            isCompleted: this.currentQuestionIndex >= this.formData.questions.length,
            currentQuestion: this.getCurrentQuestion(),
            questionIndex: this.currentQuestionIndex,
            totalQuestions: this.formData.questions.length
        };
    }

    /**
     * Get current question
     * @returns {Object|null} Current question or null if completed
     */
    getCurrentQuestion() {
        if (this.currentQuestionIndex >= 0 && this.currentQuestionIndex < this.formData.questions.length) {
            return this.formData.questions[this.currentQuestionIndex];
        }
        return null;
    }

    /**
     * Mark session as completed
     */
    complete() {
        this.status = SESSION_STATUS.COMPLETED;
        this.completedAt = new Date().toISOString();
        this.updateActivity();
    }

    /**
     * Mark session as expired
     */
    expire() {
        this.status = SESSION_STATUS.EXPIRED;
        this.updateActivity();
    }

    /**
     * Check if session is expired based on timeout
     * @param {number} timeoutMs - Timeout in milliseconds
     * @returns {boolean} True if expired
     */
    isExpired(timeoutMs) {
        const now = new Date();
        const lastActivity = new Date(this.lastActivity);
        return (now - lastActivity) > timeoutMs;
    }

    /**
     * Get session progress
     * @returns {Object} Progress information
     */
    getProgress() {
        const answeredQuestions = this.responses.filter(r => r !== null).length;
        const totalQuestions = this.formData.questions.length;
        
        return {
            current: this.currentQuestionIndex + 1,
            total: totalQuestions,
            answered: answeredQuestions,
            remaining: totalQuestions - answeredQuestions,
            percentage: Math.round((answeredQuestions / totalQuestions) * 100)
        };
    }

    /**
     * Get recent chat history
     * @param {number} limit - Maximum number of messages
     * @returns {Array} Recent messages
     */
    getRecentHistory(limit = 10) {
        return this.chatHistory.slice(-limit);
    }

    /**
     * Get session summary
     * @returns {Object} Session summary
     */
    getSummary() {
        const progress = this.getProgress();
        
        return {
            sessionId: this.metadata.sessionId,
            phoneNumber: this.phoneNumber,
            formId: this.formId,
            formTitle: this.formData.form.title,
            status: this.status,
            progress,
            startedAt: this.startedAt,
            lastActivity: this.lastActivity,
            completedAt: this.completedAt,
            totalMessages: this.chatHistory.length,
            userData: this.userData
        };
    }

    /**
     * Serialize session for storage
     * @returns {Object} Serializable session data
     */
    toJSON() {
        return {
            phoneNumber: this.phoneNumber,
            formId: this.formId,
            formData: this.formData,
            currentQuestionIndex: this.currentQuestionIndex,
            responses: this.responses,
            responseRecordId: this.responseRecordId,
            status: this.status,
            startedAt: this.startedAt,
            lastActivity: this.lastActivity,
            completedAt: this.completedAt,
            userData: this.userData,
            chatHistory: this.chatHistory,
            metadata: this.metadata
        };
    }

    /**
     * Create session from serialized data
     * @param {Object} data - Serialized session data
     * @returns {Session} Session instance
     */
    static fromJSON(data) {
        const session = new Session(data.phoneNumber, data.formId, data.formData, data.userData);
        
        // Restore all properties
        Object.assign(session, data);
        
        return session;
    }
}

module.exports = Session;
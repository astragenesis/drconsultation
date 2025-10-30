/**
 * Session Service
 * Domain service for managing user sessions
 */

const Session = require('../../core/models/Session');
const { SESSION, ERROR_CODES } = require('../../core/constants');

class SessionService {
    constructor() {
        this.sessions = new Map();
        this.cleanupInterval = null;
        this.startCleanup();
    }

    /**
     * Create new session
     * @param {string} phoneNumber - User phone number
     * @param {string} formId - Form ID
     * @param {Object} formData - Complete form data
     * @param {Object} initialData - Initial user data
     * @returns {Object} Creation result
     */
    createSession(phoneNumber, formId, formData, initialData = {}) {
        try {
            // Check concurrent user limit
            if (this.sessions.size >= SESSION.MAX_CONCURRENT_USERS && !this.sessions.has(phoneNumber)) {
                return {
                    success: false,
                    error: 'Maximum concurrent users reached',
                    code: ERROR_CODES.MAX_USERS_REACHED
                };
            }

            // Create new session
            const session = new Session(phoneNumber, formId, formData, initialData);
            this.sessions.set(phoneNumber, session);

            console.log(`Session created: ${session.metadata.sessionId} for ${phoneNumber}`);

            return {
                success: true,
                session,
                sessionId: session.metadata.sessionId
            };
        } catch (error) {
            console.error('Error creating session:', error);
            return {
                success: false,
                error: error.message,
                code: ERROR_CODES.SYSTEM_ERROR
            };
        }
    }

    /**
     * Get active session
     * @param {string} phoneNumber - User phone number
     * @returns {Session|null} Session or null if not found/expired
     */
    getSession(phoneNumber) {
        const session = this.sessions.get(phoneNumber);
        
        if (!session) {
            return null;
        }

        // Check if expired
        if (session.isExpired(SESSION.TIMEOUT)) {
            session.expire();
            this.sessions.delete(phoneNumber);
            console.log(`Session expired and removed: ${phoneNumber}`);
            return null;
        }

        session.updateActivity();
        return session;
    }

    /**
     * Update session with response
     * @param {string} phoneNumber - User phone number
     * @param {any} response - User response
     * @returns {Object} Update result
     */
    updateSessionResponse(phoneNumber, response) {
        try {
            const session = this.getSession(phoneNumber);
            
            if (!session) {
                return {
                    success: false,
                    error: 'Session not found or expired',
                    code: ERROR_CODES.SESSION_EXPIRED
                };
            }

            const success = session.setCurrentResponse(response);
            
            if (!success) {
                return {
                    success: false,
                    error: 'Invalid question index',
                    code: ERROR_CODES.SYSTEM_ERROR
                };
            }

            return {
                success: true,
                session,
                questionIndex: session.currentQuestionIndex
            };
        } catch (error) {
            console.error('Error updating session response:', error);
            return {
                success: false,
                error: error.message,
                code: ERROR_CODES.SYSTEM_ERROR
            };
        }
    }

    /**
     * Move session to next question
     * @param {string} phoneNumber - User phone number
     * @returns {Object} Navigation result
     */
    moveToNextQuestion(phoneNumber) {
        try {
            const session = this.getSession(phoneNumber);
            
            if (!session) {
                return {
                    success: false,
                    error: 'Session not found or expired',
                    code: ERROR_CODES.SESSION_EXPIRED
                };
            }

            const result = session.moveToNext();
            
            return {
                success: true,
                session,
                ...result
            };
        } catch (error) {
            console.error('Error moving to next question:', error);
            return {
                success: false,
                error: error.message,
                code: ERROR_CODES.SYSTEM_ERROR
            };
        }
    }

    /**
     * Add message to session chat history
     * @param {string} phoneNumber - User phone number
     * @param {string} role - Message role
     * @param {string} content - Message content
     * @param {Object} metadata - Additional metadata
     * @returns {boolean} Success status
     */
    addChatMessage(phoneNumber, role, content, metadata = {}) {
        const session = this.getSession(phoneNumber);
        
        if (!session) {
            return false;
        }

        session.addMessage(role, content, metadata);
        return true;
    }

    /**
     * Complete session
     * @param {string} phoneNumber - User phone number
     * @returns {Object} Completion result
     */
    completeSession(phoneNumber) {
        try {
            const session = this.getSession(phoneNumber);
            
            if (!session) {
                return {
                    success: false,
                    error: 'Session not found or expired',
                    code: ERROR_CODES.SESSION_EXPIRED
                };
            }

            session.complete();
            
            console.log(`Session completed: ${session.metadata.sessionId}`);

            return {
                success: true,
                session,
                completedAt: session.completedAt
            };
        } catch (error) {
            console.error('Error completing session:', error);
            return {
                success: false,
                error: error.message,
                code: ERROR_CODES.SYSTEM_ERROR
            };
        }
    }

    /**
     * Destroy session
     * @param {string} phoneNumber - User phone number
     * @returns {boolean} Success status
     */
    destroySession(phoneNumber) {
        try {
            const session = this.sessions.get(phoneNumber);
            const deleted = this.sessions.delete(phoneNumber);
            
            if (deleted && session) {
                console.log(`Session destroyed: ${session.metadata.sessionId}`);
            }
            
            return deleted;
        } catch (error) {
            console.error('Error destroying session:', error);
            return false;
        }
    }

    /**
     * Check if user has active session
     * @param {string} phoneNumber - User phone number
     * @returns {boolean} True if active session exists
     */
    hasActiveSession(phoneNumber) {
        return this.getSession(phoneNumber) !== null;
    }

    /**
     * Get all active sessions
     * @returns {Array} Array of active sessions
     */
    getActiveSessions() {
        const activeSessions = [];
        
        for (const [phoneNumber, session] of this.sessions) {
            if (!session.isExpired(SESSION.TIMEOUT)) {
                activeSessions.push(session);
            }
        }
        
        return activeSessions;
    }

    /**
     * Get session statistics
     * @returns {Object} Statistics
     */
    getStats() {
        const now = new Date();
        let activeSessions = 0;
        let completedSessions = 0;
        let totalMessages = 0;
        let totalResponseTime = 0;

        for (const [phoneNumber, session] of this.sessions) {
            if (!session.isExpired(SESSION.TIMEOUT)) {
                if (session.status === 'completed') {
                    completedSessions++;
                } else {
                    activeSessions++;
                }
            }

            totalMessages += session.chatHistory.length;
            
            if (session.completedAt) {
                const duration = new Date(session.completedAt) - new Date(session.startedAt);
                totalResponseTime += duration;
            }
        }

        const completedCount = completedSessions + this.getCompletedSessionsCount();
        const avgResponseTime = completedCount > 0 ? totalResponseTime / completedCount : 0;

        return {
            totalSessions: this.sessions.size,
            activeSessions,
            completedSessions,
            totalMessages,
            averageMessagesPerSession: this.sessions.size > 0 ? 
                Math.round(totalMessages / this.sessions.size) : 0,
            averageResponseTimeMinutes: Math.round(avgResponseTime / (1000 * 60)),
            maxConcurrentUsers: SESSION.MAX_CONCURRENT_USERS,
            sessionTimeoutMinutes: SESSION.TIMEOUT / (60 * 1000),
            memoryUsage: this.getMemoryUsage()
        };
    }

    /**
     * Get completed sessions count (approximation)
     * @returns {number} Completed sessions count
     */
    getCompletedSessionsCount() {
        return Array.from(this.sessions.values())
            .filter(session => session.status === 'completed').length;
    }

    /**
     * Get memory usage estimation
     * @returns {Object} Memory usage info
     */
    getMemoryUsage() {
        let totalMemory = 0;
        
        for (const session of this.sessions.values()) {
            // Rough estimation of session memory usage
            const sessionData = JSON.stringify(session.toJSON());
            totalMemory += sessionData.length;
        }

        return {
            totalSessionsMemoryBytes: totalMemory,
            totalSessionsMemoryMB: Math.round(totalMemory / (1024 * 1024) * 100) / 100,
            averageSessionMemoryBytes: this.sessions.size > 0 ? 
                Math.round(totalMemory / this.sessions.size) : 0
        };
    }

    /**
     * Clean up expired sessions
     * @returns {number} Number of cleaned sessions
     */
    cleanupExpiredSessions() {
        let cleanedCount = 0;
        
        for (const [phoneNumber, session] of this.sessions) {
            if (session.isExpired(SESSION.TIMEOUT)) {
                session.expire();
                this.sessions.delete(phoneNumber);
                cleanedCount++;
            }
        }

        if (cleanedCount > 0) {
            console.log(`Cleaned up ${cleanedCount} expired sessions`);
        }

        return cleanedCount;
    }

    /**
     * Start automatic cleanup
     */
    startCleanup() {
        this.cleanupInterval = setInterval(() => {
            this.cleanupExpiredSessions();
        }, SESSION.CLEANUP_INTERVAL);
    }

    /**
     * Stop automatic cleanup
     */
    stopCleanup() {
        if (this.cleanupInterval) {
            clearInterval(this.cleanupInterval);
            this.cleanupInterval = null;
        }
    }

    /**
     * Graceful shutdown
     */
    shutdown() {
        this.stopCleanup();
        
        // Save session summaries before clearing
        const summaries = Array.from(this.sessions.values()).map(session => session.getSummary());
        
        this.sessions.clear();
        
        console.log(`Session service shutdown complete. ${summaries.length} sessions were active.`);
        
        return summaries;
    }
}

module.exports = SessionService;
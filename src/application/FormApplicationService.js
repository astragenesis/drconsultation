/**
 * Form Application Service
 * Application layer orchestrating form processing workflow
 */

const SupabaseService = require('../supabase/supabaseService');
const SessionService = require('../domain/services/SessionService');
const AIFormProcessingService = require('../domain/services/AIFormProcessingService');
const ChatGPTService = require('../services/chatgptService');

class FormApplicationService {
    constructor() {
        // Initialize services
        this.supabaseService = new SupabaseService();
        this.sessionService = new SessionService();
        this.chatGPTService = new ChatGPTService();
        
        // Initialize AI form processing service with dependencies
        this.formProcessingService = new AIFormProcessingService(
            this.supabaseService,
            this.sessionService,
            this.chatGPTService
        );
    }

    /**
     * Process incoming WhatsApp message
     * @param {string} phoneNumber - User's phone number
     * @param {string} message - Message content
     * @param {Object} metadata - Additional message metadata
     * @returns {Promise<Object>} Processing result
     */
    async processMessage(phoneNumber, message, metadata = {}) {
        try {
            console.log(`[FormApp] Processing message from ${phoneNumber}: "${message}"`);

            // Validate inputs
            if (!phoneNumber || !message) {
                throw new Error('Phone number and message are required');
            }

            // Process through form service
            const result = await this.formProcessingService.processMessage(phoneNumber, message);

            // Log result
            console.log(`[FormApp] Processing result for ${phoneNumber}:`, {
                success: result.success,
                messageType: result.messageType,
                sessionStarted: result.sessionStarted,
                isCompleted: result.isCompleted
            });

            return {
                ...result,
                phoneNumber,
                timestamp: new Date().toISOString(),
                metadata
            };

        } catch (error) {
            console.error(`[FormApp] Error processing message for ${phoneNumber}:`, error);
            
            return {
                success: false,
                phoneNumber,
                message: "❌ *System Error*\n\nSorry, there was a technical issue. Please try again in a moment.\n\n💬 If the problem persists, contact support!",
                error: error.message,
                timestamp: new Date().toISOString()
            };
        }
    }

    /**
     * Get session information for user
     * @param {string} phoneNumber - User's phone number
     * @returns {Object} Session information
     */
    getSessionInfo(phoneNumber) {
        try {
            const session = this.sessionService.getSession(phoneNumber);
            
            if (!session) {
                return {
                    hasSession: false,
                    session: null
                };
            }

            return {
                hasSession: true,
                session: session.getSummary(),
                progress: session.getProgress(),
                recentHistory: session.getRecentHistory(5)
            };

        } catch (error) {
            console.error(`[FormApp] Error getting session info for ${phoneNumber}:`, error);
            return {
                hasSession: false,
                session: null,
                error: error.message
            };
        }
    }

    /**
     * Get chat history for user
     * @param {string} phoneNumber - User's phone number
     * @param {number} limit - Maximum messages to return
     * @returns {Array} Chat history
     */
    getChatHistory(phoneNumber, limit = 20) {
        try {
            const session = this.sessionService.getSession(phoneNumber);
            
            if (!session) {
                return [];
            }

            return session.getRecentHistory(limit);

        } catch (error) {
            console.error(`[FormApp] Error getting chat history for ${phoneNumber}:`, error);
            return [];
        }
    }

    /**
     * Clear session for user
     * @param {string} phoneNumber - User's phone number
     * @returns {Object} Clear result
     */
    clearSession(phoneNumber) {
        try {
            const destroyed = this.sessionService.destroySession(phoneNumber);
            
            console.log(`[FormApp] Session cleared for ${phoneNumber}: ${destroyed}`);

            return {
                success: destroyed,
                message: destroyed ? 'Session cleared successfully' : 'No active session found'
            };

        } catch (error) {
            console.error(`[FormApp] Error clearing session for ${phoneNumber}:`, error);
            return {
                success: false,
                error: error.message
            };
        }
    }

    /**
     * Get system statistics
     * @returns {Object} System statistics
     */
    getSystemStats() {
        try {
            const sessionStats = this.sessionService.getStats();
            
            return {
                timestamp: new Date().toISOString(),
                sessions: sessionStats,
                system: {
                    uptime: process.uptime(),
                    memory: process.memoryUsage(),
                    nodeVersion: process.version,
                    platform: process.platform
                }
            };

        } catch (error) {
            console.error('[FormApp] Error getting system stats:', error);
            return {
                timestamp: new Date().toISOString(),
                error: error.message
            };
        }
    }

    /**
     * Get active sessions summary
     * @returns {Array} Active sessions
     */
    getActiveSessions() {
        try {
            const activeSessions = this.sessionService.getActiveSessions();
            
            return activeSessions.map(session => ({
                phoneNumber: session.phoneNumber,
                formId: session.formId,
                formTitle: session.formData.form.title,
                progress: session.getProgress(),
                startedAt: session.startedAt,
                lastActivity: session.lastActivity,
                status: session.status
            }));

        } catch (error) {
            console.error('[FormApp] Error getting active sessions:', error);
            return [];
        }
    }



    /**
     * Health check
     * @returns {Object} Health status
     */
    async healthCheck() {
        try {
            const stats = this.getSystemStats();
            
            // Test database connection
            let dbStatus = 'unknown';
            try {
                // Simple query to test connection
                await this.supabaseService.getUserCredits('test-user-id');
                dbStatus = 'connected';
            } catch (dbError) {
                dbStatus = 'error';
                console.error('[FormApp] Database health check failed:', dbError.message);
            }

            return {
                status: 'healthy',
                timestamp: new Date().toISOString(),
                services: {
                    sessions: 'active',
                    database: dbStatus,
                    validation: 'active',
                    formProcessing: 'active'
                },
                stats: stats.sessions
            };

        } catch (error) {
            console.error('[FormApp] Health check failed:', error);
            return {
                status: 'unhealthy',
                timestamp: new Date().toISOString(),
                error: error.message
            };
        }
    }

    /**
     * Graceful shutdown
     * @returns {Promise<Object>} Shutdown result
     */
    async shutdown() {
        try {
            console.log('[FormApp] Starting graceful shutdown...');

            // Get final stats
            const finalStats = this.getSystemStats();
            
            // Shutdown session service
            const sessionSummaries = this.sessionService.shutdown();
            
            console.log('[FormApp] Graceful shutdown completed');

            return {
                success: true,
                timestamp: new Date().toISOString(),
                finalStats,
                activeSessions: sessionSummaries.length,
                message: 'Application shutdown successfully'
            };

        } catch (error) {
            console.error('[FormApp] Error during shutdown:', error);
            return {
                success: false,
                timestamp: new Date().toISOString(),
                error: error.message
            };
        }
    }
}

module.exports = FormApplicationService;
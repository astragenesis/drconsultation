/**
 * Application Constants
 * Centralized configuration and constants
 */

module.exports = {
    // Session Configuration
    SESSION: {
        TIMEOUT: 30 * 60 * 1000, // 30 minutes
        MAX_CONCURRENT_USERS: 1000,
        CLEANUP_INTERVAL: 5 * 60 * 1000, // 5 minutes
        MAX_CHAT_HISTORY: 50
    },



    // Message Types
    MESSAGE_TYPES: {
        FORM_START: 'form_start',
        FORM_RESPONSE: 'form_response',
        FORM_COMPLETE: 'form_complete',
        ERROR: 'error',
        HELP: 'help'
    },



    // Session Status
    SESSION_STATUS: {
        ACTIVE: 'active',
        COMPLETED: 'completed',
        EXPIRED: 'expired',
        ERROR: 'error'
    },

    // Error Codes
    ERROR_CODES: {
        FORM_NOT_FOUND: 'FORM_NOT_FOUND',
        INVALID_FORM_ID: 'INVALID_FORM_ID',
        SESSION_EXPIRED: 'SESSION_EXPIRED',
        MAX_USERS_REACHED: 'MAX_USERS_REACHED',
        VALIDATION_ERROR: 'VALIDATION_ERROR',
        DATABASE_ERROR: 'DATABASE_ERROR',
        SYSTEM_ERROR: 'SYSTEM_ERROR'
    },


};
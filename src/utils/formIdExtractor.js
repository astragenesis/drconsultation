/**
 * Form ID Extractor Utility
 * Handles extraction and validation of form IDs from various message formats
 */

class FormIdExtractor {
    /**
     * Extract form ID from user message using multiple patterns
     * @param {string} message - User's message
     * @returns {Object} Extraction result with form ID and metadata
     */
    static extractFormId(message) {
        if (!message || typeof message !== 'string') {
            return {
                found: false,
                formId: null,
                pattern: null,
                rawMatch: null
            };
        }

        // Normalize message for processing
        const normalizedMessage = message.trim();
        
        // Pattern 1: Form message with multiple fields (your specific format) - CHECK FIRST
        // Updated to handle WhatsApp bold formatting with asterisks (*Form ID:*)
        const multilinePattern = /\*?Form\s*ID:\*?\s*([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})[\s\S]*\*?Form\s*Name:/i;
        let match = normalizedMessage.match(multilinePattern);
        if (match) {
            return {
                found: true,
                formId: match[1],
                pattern: 'multiline_form_info',
                rawMatch: match[0],
                description: 'Form ID found in multiline form information'
            };
        }

        // Pattern 2: "hi <form-id>" or "Hi <form-id>" (case insensitive)
        const hiPattern = /^hi\s+([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})$/i;
        match = normalizedMessage.match(hiPattern);
        if (match) {
            return {
                found: true,
                formId: match[1],
                pattern: 'hi_command',
                rawMatch: match[0],
                description: 'Form ID found after "hi" command'
            };
        }

        // Pattern 3: "start <form-id>" or "begin <form-id>" (alternative commands)
        const startPattern = /^(start|begin)\s+([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})$/i;
        match = normalizedMessage.match(startPattern);
        if (match) {
            return {
                found: true,
                formId: match[2],
                pattern: 'start_command',
                rawMatch: match[0],
                description: `Form ID found after "${match[1].toLowerCase()}" command`
            };
        }

        // Pattern 4: "Form ID: <form-id>" (case insensitive)
        // Updated to handle WhatsApp bold formatting with asterisks (*Form ID:*)
        const formIdPattern = /\*?Form\s*ID:\*?\s*([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})/i;
        match = normalizedMessage.match(formIdPattern);
        if (match) {
            return {
                found: true,
                formId: match[1],
                pattern: 'form_id_label',
                rawMatch: match[0],
                description: 'Form ID found with "Form ID:" label (with optional formatting)'
            };
        }

        // Pattern 5: Standalone UUID (anywhere in the message) - CHECK LAST
        const uuidPattern = /^([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})$/i;
        match = normalizedMessage.match(uuidPattern);
        if (match) {
            return {
                found: true,
                formId: match[1],
                pattern: 'standalone_uuid',
                rawMatch: match[0],
                description: 'Standalone UUID found in message'
            };
        }

        return {
            found: false,
            formId: null,
            pattern: null,
            rawMatch: null,
            description: 'No form ID pattern matched'
        };
    }

    /**
     * Validate if a string is a valid UUID format
     * @param {string} uuid - String to validate
     * @returns {boolean} True if valid UUID format
     */
    static isValidUUID(uuid) {
        if (!uuid || typeof uuid !== 'string') {
            return false;
        }
        
        const uuidRegex = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
        return uuidRegex.test(uuid);
    }

    /**
     * Generate user-friendly error messages based on extraction results
     * @param {Object} extractionResult - Result from extractFormId
     * @param {boolean} formExists - Whether the form exists in database
     * @returns {string} User-friendly error message
     */
    static generateErrorMessage(extractionResult, formExists = null) {
        if (!extractionResult.found) {
            return `❌ *No Form ID Found*

I couldn't find a valid form ID in your message. Please send your message in one of these formats:

📋 *Option 1:* \`hi <form-id>\`
📋 *Option 2:* \`Form ID: <form-id>\`
📋 *Option 3:* Just send the form ID directly

💡 *Example:* \`hi f1261046-ff7a-4716-8353-6da37cc4a561\`

Need help finding your form ID? Contact support! 💬`;
        }

        if (formExists === false) {
            return `❌ *Invalid Form ID*

The form ID \`${extractionResult.formId}\` is not valid or doesn't exist.

🔍 *What you sent:* ${extractionResult.rawMatch}
📋 *Pattern detected:* ${extractionResult.description}

Please check your form ID and try again, or contact support if you believe this is an error. 💬

💡 *Tip:* Make sure you're using the exact form ID provided to you.`;
        }

        // This shouldn't normally be called, but just in case
        return `❌ *Form Processing Error*

There was an issue processing your form request. Please try again or contact support. 💬`;
    }

    /**
     * Get all supported patterns for documentation/help
     * @returns {Array} Array of supported pattern descriptions
     */
    static getSupportedPatterns() {
        return [
            {
                pattern: 'hi_command',
                example: 'hi f1261046-ff7a-4716-8353-6da37cc4a561',
                description: 'Classic command format'
            },
            {
                pattern: 'form_id_label',
                example: 'Form ID: f1261046-ff7a-4716-8353-6da37cc4a561',
                description: 'Labeled format'
            },
            {
                pattern: 'standalone_uuid',
                example: 'f1261046-ff7a-4716-8353-6da37cc4a561',
                description: 'Just the form ID'
            },
            {
                pattern: 'start_command',
                example: 'start f1261046-ff7a-4716-8353-6da37cc4a561',
                description: 'Alternative start command'
            },
            {
                pattern: 'multiline_form_info',
                example: 'Form ID: f1261046-ff7a-4716-8353-6da37cc4a561\nForm Name: Movie Review Form',
                description: 'Complete form information'
            }
        ];
    }
}

module.exports = FormIdExtractor;

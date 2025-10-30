/**
 * AI Form Processing Service
 * Uses ChatGPT to handle form processing through system prompts
 */

const FormIdExtractor = require('../../utils/formIdExtractor');
const SystemPrompts = require('../../core/prompts/systemPrompts');
const { ERROR_CODES, MESSAGE_TYPES } = require('../../core/constants');

class AIFormProcessingService {
    constructor(supabaseService, sessionService, chatGPTService) {
        this.supabaseService = supabaseService;
        this.sessionService = sessionService;
        this.chatGPTService = chatGPTService;
    }

    /**
     * Process incoming message using AI
     * @param {string} phoneNumber - User phone number
     * @param {string} message - User message
     * @returns {Promise<Object>} Processing result
     */
    async processMessage(phoneNumber, message) {
        try {
            // Check for existing session
            const existingSession = this.sessionService.getSession(phoneNumber);

            if (existingSession) {
                return await this.handleFormResponseWithAI(phoneNumber, message, existingSession);
            }

            // No session - check for form ID
            const extractionResult = FormIdExtractor.extractFormId(message);

            if (!extractionResult.found) {
                return this.generateHelpResponse();
            }

            // Start new form session
            return await this.startFormSession(phoneNumber, extractionResult.formId, message);

        } catch (error) {
            console.error('Error processing message with AI:', error);
            return this.generateErrorResponse(ERROR_CODES.SYSTEM_ERROR, error.message);
        }
    }

    /**
     * Start new form session
     * @param {string} phoneNumber - User phone number
     * @param {string} formId - Form ID
     * @param {string} originalMessage - Original message
     * @returns {Promise<Object>} Session start result
     */
    async startFormSession(phoneNumber, formId, originalMessage) {
        try {
            // Validate form and get data
            const formResult = await this.supabaseService.getCompleteFormData(formId);

            if (!formResult.isValid) {
                return this.generateErrorResponse(
                    ERROR_CODES.FORM_NOT_FOUND,
                    'Form not found',
                    { formId }
                );
            }

            // Validate form has questions
            if (!formResult.questions || formResult.questions.length === 0) {
                return this.generateErrorResponse(
                    ERROR_CODES.INVALID_FORM_ID,
                    'Form has no questions configured'
                );
            }

            // Check user credits
            const creditsResult = await this.supabaseService.validateUserCreditsForForm(formId);
            if (!creditsResult.hasCredits) {
                return this.generateErrorResponse(
                    ERROR_CODES.SYSTEM_ERROR,
                    'Insufficient credits for form processing'
                );
            }

            // Create session
            const sessionResult = this.sessionService.createSession(
                phoneNumber,
                formId,
                formResult
            );

            if (!sessionResult.success) {
                return this.generateErrorResponse(
                    sessionResult.code,
                    sessionResult.error
                );
            }

            // Add initial message to history
            this.sessionService.addChatMessage(phoneNumber, 'user', originalMessage);

            // Generate AI response for form start
            const aiResult = await this.generateAIResponse(
                phoneNumber,
                originalMessage,
                sessionResult.session
            );
            const aiResponse = typeof aiResult === 'string' ? aiResult : aiResult.response;

            // Add AI response to history
            this.sessionService.addChatMessage(phoneNumber, 'assistant', aiResponse);

            return {
                success: true,
                messageType: MESSAGE_TYPES.FORM_START,
                message: aiResponse,
                sessionStarted: true,
                formId: formId,
                totalQuestions: formResult.questions.length,
                sessionId: sessionResult.sessionId
            };

        } catch (error) {
            console.error('Error starting form session with AI:', error);
            return this.generateErrorResponse(ERROR_CODES.SYSTEM_ERROR, error.message);
        }
    }

    /**
     * Handle form response using AI
     * @param {string} phoneNumber - User phone number
     * @param {string} message - User response
     * @param {Object} session - Active session
     * @returns {Promise<Object>} Response handling result
     */
    async handleFormResponseWithAI(phoneNumber, message, session) {
        try {
            // Add user message to history
            this.sessionService.addChatMessage(phoneNumber, 'user', message);

            // Generate AI response
            const aiResult = await this.generateAIResponse(phoneNumber, message, session);
            const aiResponse = typeof aiResult === 'string' ? aiResult : aiResult.response;

            // Parse AI response for actions using the full result
            const actionResult = this.parseAIResponseForActions(aiResult, session);

            // Update session based on AI response actions
            if (actionResult.shouldUpdateResponse) {
                this.sessionService.updateSessionResponse(
                    phoneNumber,
                    actionResult.responseValue
                );

                // Store in database if response record exists
                if (session.responseRecordId) {
                    await this.supabaseService.storeUserResponse(
                        session.responseRecordId,
                        session.currentQuestionIndex,
                        actionResult.responseValue
                    );
                }
            }

            if (actionResult.shouldMoveNext) {
                const nextResult = this.sessionService.moveToNextQuestion(phoneNumber);

                if (nextResult.isCompleted) {
                    await this.handleFormCompletion(phoneNumber, session);
                }
            }

            // Add AI response to history
            this.sessionService.addChatMessage(phoneNumber, 'assistant', aiResponse);

            return {
                success: true,
                messageType: actionResult.isCompleted ? MESSAGE_TYPES.FORM_COMPLETE : MESSAGE_TYPES.FORM_RESPONSE,
                message: aiResponse, // This should be the string response text
                questionAnswered: actionResult.shouldMoveNext ? session.currentQuestionIndex : null,
                isCompleted: actionResult.isCompleted,
                totalQuestions: session.formData.questions.length
            };

        } catch (error) {
            console.error('Error handling form response with AI:', error);
            return this.generateErrorResponse(ERROR_CODES.SYSTEM_ERROR, error.message);
        }
    }

    /**
     * Generate AI response using ChatGPT
     * @param {string} phoneNumber - User phone number
     * @param {string} userMessage - User's message
     * @param {Object} session - Session data
     * @returns {Promise<string>} AI response
     */
    async generateAIResponse(phoneNumber, userMessage, session) {
        try {
            // Get chat history
            const chatHistory = session.chatHistory;

            // Generate system prompt with all form questions
            const systemPrompt = SystemPrompts.getFormProcessingPrompt(
                session.formData,
                chatHistory,
                {
                    currentQuestionIndex: session.currentQuestionIndex,
                    responses: session.responses
                }
            );

            // Get AI response
            const aiResult = await this.chatGPTService.generateResponse(
                userMessage,
                chatHistory,
                systemPrompt
            );

            return aiResult || { response: "I'm having trouble processing your request. Please try again.", questionList: [] };

        } catch (error) {
            console.error('❌ [AI] Error generating AI response:', error);
            return { response: "I'm experiencing technical difficulties. Please try again or contact support.", questionList: [] };
        }
    }

    /**
     * Parse AI response for actions (extract from AI result object)
     * @param {Object|string} aiResult - AI result object or response text
     * @param {Object} session - Session data
     * @returns {Object} Action result
     */
    parseAIResponseForActions(aiResult, session) {
        try {
            let questionList = [];
            
            // Handle both object and string responses
            if (typeof aiResult === 'object' && aiResult.questionList) {
                questionList = aiResult.questionList;
            } else if (typeof aiResult === 'string') {
                // Try to parse as JSON
                const jsonResponse = JSON.parse(aiResult);
                questionList = jsonResponse.question_list || [];
            }
            
            if (questionList && Array.isArray(questionList)) {
                const currentQuestionIndex = session.currentQuestionIndex;
                
                // Check if current question has been answered
                if (currentQuestionIndex < questionList.length) {
                    const currentQuestion = questionList[currentQuestionIndex];
                    
                    // If the current question has an answer, we should move to next
                    if (currentQuestion.answer && currentQuestion.answer.trim() !== '') {
                        console.log(`✅ Question ${currentQuestionIndex + 1} answered: "${currentQuestion.answer}"`);
                        
                        // Check if this is the last question
                        const isCompleted = currentQuestionIndex >= questionList.length - 1;
                        
                        return {
                            shouldUpdateResponse: true,
                            shouldMoveNext: true,
                            isCompleted: isCompleted,
                            responseValue: currentQuestion.answer.trim()
                        };
                    }
                }
            }
        } catch (error) {
            console.warn('⚠️ Could not parse AI response as JSON for action extraction:', error.message);
        }

        // Default: no action needed
        return {
            shouldUpdateResponse: false,
            shouldMoveNext: false,
            isCompleted: false,
            responseValue: null
        };
    }

    /**
     * Handle form completion
     * @param {string} phoneNumber - User phone number
     * @param {Object} session - Session data
     * @returns {Promise<void>} Completion result
     */
    async handleFormCompletion(phoneNumber, session) {
        try {
            // Complete session
            this.sessionService.completeSession(phoneNumber);

            // Create/update database record if needed
            if (!session.responseRecordId) {
                const createResult = await this.supabaseService.createResponseRecord(
                    phoneNumber,
                    session.formId,
                    session.userData.name || 'WhatsApp User',
                    session.userData.email || '',
                    session.formData.form.title,
                    session.formData.questions
                );

                if (createResult.success) {
                    // Store responses if any were captured
                    for (let i = 0; i < session.responses.length; i++) {
                        if (session.responses[i] !== null) {
                            await this.supabaseService.storeUserResponse(
                                createResult.responseRecord.id,
                                i,
                                session.responses[i]
                            );
                        }
                    }

                    // Mark as completed
                    await this.supabaseService.markResponseCompleted(
                        createResult.responseRecord.id
                    );
                }
            }

        } catch (error) {
            console.error('Error handling form completion:', error);
        }
    }

    /**
     * Generate help response
     * @returns {Object} Help response
     */
    generateHelpResponse() {
        return {
            success: true,
            messageType: MESSAGE_TYPES.HELP,
            message: FormIdExtractor.generateErrorMessage({ found: false })
        };
    }

    /**
     * Generate error response
     * @param {string} errorCode - Error code
     * @param {string} errorMessage - Error message
     * @param {Object} context - Additional context
     * @returns {Object} Error response
     */
    generateErrorResponse(errorCode, errorMessage, context = {}) {
        const errorMessages = {
            [ERROR_CODES.FORM_NOT_FOUND]: FormIdExtractor.generateErrorMessage({ found: true, formId: context.formId }, false),
            [ERROR_CODES.MAX_USERS_REACHED]: "❌ *Service Busy*\n\nOur service is currently at capacity. Please try again in a few minutes.\n\n💬 Thank you for your patience!",
            [ERROR_CODES.SESSION_EXPIRED]: "❌ *Session Expired*\n\nYour form session has timed out due to inactivity. Please start over by sending your form ID again.\n\n💬 Need help? Contact support!",
            [ERROR_CODES.SYSTEM_ERROR]: "❌ *System Error*\n\nSorry, there was a technical issue. Please try again in a moment.\n\n💬 If the problem persists, contact support!"
        };

        return {
            success: false,
            messageType: MESSAGE_TYPES.ERROR,
            message: errorMessages[errorCode] || errorMessages[ERROR_CODES.SYSTEM_ERROR],
            error: errorMessage,
            code: errorCode
        };
    }
}

module.exports = AIFormProcessingService;
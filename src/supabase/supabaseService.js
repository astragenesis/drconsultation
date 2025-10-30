/**
 * Supabase Service
 * Handles all database operations with Supabase
 */

const { createClient } = require('@supabase/supabase-js');

class SupabaseService {
    constructor() {
        this.supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
        this.supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

        if (!this.supabaseUrl || !this.supabaseServiceKey) {
            throw new Error('Missing Supabase configuration. Please check your environment variables.');
        }

        // Use service role key for server-side operations
        this.supabase = createClient(this.supabaseUrl, this.supabaseServiceKey);
    }

    /**
     * Validate if a form ID exists and is valid
     * @param {string} formId - UUID of the form to validate
     * @returns {Promise<Object>} Form validation result
     */
    async validateFormId(formId) {
        try {
            const { data, error } = await this.supabase
                .from('forms')
                .select('id, title, description, type, evaluation_mode, settings')
                .eq('id', formId)
                .single();

            if (error || !data) {
                return {
                    isValid: false,
                    error: 'Form not found',
                    form: null
                };
            }

            return {
                isValid: true,
                form: data,
                error: null
            };
        } catch (error) {
            console.error('Error validating form ID:', error);
            return {
                isValid: false,
                error: 'Database error while validating form',
                form: null
            };
        }
    }

    /**
     * Get all questions for a specific form ID
     * @param {string} formId - UUID of the form
     * @returns {Promise<Object>} Questions data
     */
    async getFormQuestions(formId) {
        try {
            const { data, error } = await this.supabase
                .from('questions')
                .select('*')
                .eq('form_id', formId)
                .order('order', { ascending: true });

            if (error) {
                throw new Error(`Database error: ${error.message}`);
            }

            return {
                success: true,
                questions: data || [],
                count: data ? data.length : 0
            };
        } catch (error) {
            console.error('Error fetching form questions:', error);
            return {
                success: false,
                questions: [],
                count: 0,
                error: error.message
            };
        }
    }

    /**
     * Get a specific question by ID
     * @param {string} questionId - UUID of the question
     * @returns {Promise<Object>} Question data
     */
    async getQuestionById(questionId) {
        try {
            const { data, error } = await this.supabase
                .from('questions')
                .select('*')
                .eq('id', questionId)
                .single();

            if (error || !data) {
                return {
                    success: false,
                    question: null,
                    error: 'Question not found'
                };
            }

            return {
                success: true,
                question: data,
                error: null
            };
        } catch (error) {
            console.error('Error fetching question:', error);
            return {
                success: false,
                question: null,
                error: error.message
            };
        }
    }

    /**
     * Create response record with name and email and initialize response array
     * @param {string} phoneNumber - User's phone number
     * @param {string} formId - Form ID
     * @param {string} name - User's name
     * @param {string} email - User's email
     * @param {string} formTitle - Form title
     * @param {Array} questions - All form questions
     * @returns {Promise<Object>} Response record result
     */
    async createResponseRecord(phoneNumber, formId, name, email, formTitle, questions) {
        try {
            // Create response array with ONLY the form questions (no name/email)
            const responseArray = questions.map(question => ({
                answer: null,
                question: question.label,
                impact_analysis: null
            }));

            // Create new response record
            const { data: newResponse, error: insertError } = await this.supabase
                .from('responses')
                .insert({
                    form_id: formId,
                    name: name,  // Store in separate column
                    email: email, // Store in separate column
                    form_title: formTitle,
                    response: responseArray, // Store as JSONB object, not string
                    status: 'draft',
                    submission_type: 'whatsapp',
                    is_draft: false,
                    metadata: {
                        phone_number: phoneNumber,
                        session_started_at: new Date().toISOString()
                    }
                })
                .select()
                .single();

            if (insertError) {
                throw new Error(`Failed to create response record: ${insertError.message}`);
            }

            return {
                success: true,
                responseRecord: newResponse,
                error: null
            };
        } catch (error) {
            console.error('Error creating response record:', error);
            return {
                success: false,
                responseRecord: null,
                error: error.message
            };
        }
    }

    /**
     * Get active response record for user and form
     * @param {string} phoneNumber - User's phone number  
     * @param {string} formId - Form ID
     * @returns {Promise<Object>} Response record result
     */
    async getActiveResponseRecord(phoneNumber, formId) {
        try {
            const { data: existingResponse, error: selectError } = await this.supabase
                .from('responses')
                .select('*')
                .eq('form_id', formId)
                .contains('metadata', { phone_number: phoneNumber })
                .eq('status', 'draft')
                .order('submitted_at', { ascending: false })
                .limit(1)
                .single();

            if (selectError && selectError.code !== 'PGRST116') {
                throw new Error(`Database error: ${selectError.message}`);
            }

            return {
                success: true,
                responseRecord: existingResponse || null,
                error: null
            };
        } catch (error) {
            console.error('Error getting active response record:', error);
            return {
                success: false,
                responseRecord: null,
                error: error.message
            };
        }
    }

    /**
     * Store user response to a question in array format
     * @param {string} responseId - Response record ID
     * @param {number} questionIndex - Question index in the array (direct index, no offset)
     * @param {any} answer - User's response
     * @returns {Promise<Object>} Storage result
     */
    async storeUserResponse(responseId, questionIndex, answer) {
        try {
            console.log(`[DEBUG] storeUserResponse called with:`);
            console.log(`  - responseId: ${responseId}`);
            console.log(`  - questionIndex: ${questionIndex}`);
            console.log(`  - answer: ${answer}`);

            // Get current response record
            const { data: currentRecord, error: selectError } = await this.supabase
                .from('responses')
                .select('response')
                .eq('id', responseId)
                .single();

            if (selectError) {
                throw new Error(`Failed to get current response: ${selectError.message}`);
            }

            // Parse the response array (it's stored as JSON string)
            let responseArray;
            try {
                responseArray = typeof currentRecord.response === 'string'
                    ? JSON.parse(currentRecord.response)
                    : currentRecord.response;
            } catch (parseError) {
                throw new Error(`Failed to parse response array: ${parseError.message}`);
            }

            console.log(`[DEBUG] Response array length: ${responseArray.length}`);
            console.log(`[DEBUG] Response array structure:`, JSON.stringify(responseArray, null, 2));

            if (!Array.isArray(responseArray)) {
                throw new Error('Response is not in array format');
            }

            // Update the answer at the specified index (direct index, no offset needed)
            if (questionIndex >= responseArray.length || questionIndex < 0) {
                console.error(`[DEBUG] Index out of bounds!`);
                console.error(`  - Attempted index: ${questionIndex}`);
                console.error(`  - Array length: ${responseArray.length}`);
                console.error(`  - Valid range: 0 to ${responseArray.length - 1}`);
                throw new Error(`Question index ${questionIndex} is out of bounds (array length: ${responseArray.length})`);
            }

            responseArray[questionIndex].answer = answer;

            // Update the response record
            const { data: updatedRecord, error: updateError } = await this.supabase
                .from('responses')
                .update({
                    response: responseArray, // Store as JSONB object, not string
                    submitted_at: new Date().toISOString()
                })
                .eq('id', responseId)
                .select()
                .single();

            if (updateError) {
                throw new Error(`Failed to update response: ${updateError.message}`);
            }

            console.log(`Response stored successfully at index ${questionIndex}`);

            return {
                success: true,
                responseRecord: updatedRecord,
                error: null
            };
        } catch (error) {
            console.error('Error storing user response:', error);
            return {
                success: false,
                responseRecord: null,
                error: error.message
            };
        }
    }

    /**
     * Mark response as completed when form is finished
     * @param {string} responseId - Response record ID
     * @returns {Promise<Object>} Completion result
     */
    async markResponseCompleted(responseId) {
        try {
            const { data: updatedRecord, error: updateError } = await this.supabase
                .from('responses')
                .update({
                    status: 'submitted',
                    submitted_at: new Date().toISOString()
                })
                .eq('id', responseId)
                .select()
                .single();

            if (updateError) {
                throw new Error(`Failed to mark response as completed: ${updateError.message}`);
            }

            return {
                success: true,
                responseRecord: updatedRecord,
                error: null
            };
        } catch (error) {
            console.error('Error marking response as completed:', error);
            return {
                success: false,
                responseRecord: null,
                error: error.message
            };
        }
    }

    /**
     * Get response record by ID with all answers
     * @param {string} responseId - Response record ID
     * @returns {Promise<Object>} Response data with answers
     */
    async getResponseById(responseId) {
        try {
            const { data: responseRecord, error } = await this.supabase
                .from('responses')
                .select('*')
                .eq('id', responseId)
                .single();

            if (error || !responseRecord) {
                return {
                    success: false,
                    responseRecord: null,
                    error: 'Response record not found'
                };
            }

            return {
                success: true,
                responseRecord: responseRecord,
                error: null
            };
        } catch (error) {
            console.error('Error fetching response record:', error);
            return {
                success: false,
                responseRecord: null,
                error: error.message
            };
        }
    }

    /**
     * Get user information by form ID
     * @param {string} formId - UUID of the form
     * @returns {Promise<Object>} User data from forms table
     */
    async getUserByFormId(formId) {
        try {
            const { data, error } = await this.supabase
                .from('forms')
                .select('user_id')
                .eq('id', formId)
                .single();

            if (error || !data) {
                return {
                    success: false,
                    user: null,
                    error: 'Form not found or no user associated'
                };
            }

            return {
                success: true,
                user: data,
                error: null
            };
        } catch (error) {
            console.error('Error getting user by form ID:', error);
            return {
                success: false,
                user: null,
                error: error.message
            };
        }
    }

    /**
     * Get user credits by user_id
     * @param {string} userId - User's unique identifier
     * @returns {Promise<Object>} User credits data
     */
    async getUserCredits(userId) {
        try {
            const { data, error } = await this.supabase
                .from('users')
                .select('id, user_id, name, email, credits')
                .eq('user_id', userId)
                .single();

            if (error || !data) {
                return {
                    success: false,
                    user: null,
                    credits: 0,
                    error: 'User not found'
                };
            }

            return {
                success: true,
                user: data,
                credits: data.credits || 0,
                error: null
            };
        } catch (error) {
            console.error('Error getting user credits:', error);
            return {
                success: false,
                user: null,
                credits: 0,
                error: error.message
            };
        }
    }

    /**
     * Update user credits (deduct tokens cost)
     * @param {string} userId - User's unique identifier
     * @param {number} creditAmount - Amount to deduct (positive number)
     * @param {Object} tokenInfo - Token usage information for logging
     * @returns {Promise<Object>} Update result
     */
    async deductUserCredits(userId, creditAmount, tokenInfo = {}) {
        try {
            // First get current credits
            const userResult = await this.getUserCredits(userId);
            if (!userResult.success) {
                return userResult;
            }

            const currentCredits = userResult.credits;
            const newCredits = currentCredits - creditAmount; // Allow negative credits

            // Update user credits
            const { data, error } = await this.supabase
                .from('users')
                .update({
                    credits: newCredits
                })
                .eq('user_id', userId)
                .select()
                .single();

            if (error) {
                throw new Error(`Failed to update user credits: ${error.message}`);
            }

            console.log(`Credits updated for user ${userId}: ${currentCredits} -> ${newCredits} (deducted: ${creditAmount})`,
                tokenInfo.inputTokens ? `Input tokens: ${tokenInfo.inputTokens}` : '',
                tokenInfo.outputTokens ? `Output tokens: ${tokenInfo.outputTokens}` : '');

            return {
                success: true,
                user: data,
                previousCredits: currentCredits,
                newCredits: newCredits,
                deductedAmount: creditAmount,
                error: null
            };
        } catch (error) {
            console.error('Error deducting user credits:', error);
            return {
                success: false,
                user: null,
                error: error.message
            };
        }
    }

    /**
     * Check if user has sufficient credits and get user info by form ID
     * @param {string} formId - UUID of the form
     * @param {number} minimumCredits - Minimum credits required (default: 1)
     * @returns {Promise<Object>} Credit validation result
     */
    async validateUserCreditsForForm(formId, minimumCredits = 1) {
        try {
            // First get user_id from form
            const userFormResult = await this.getUserByFormId(formId);
            if (!userFormResult.success) {
                return {
                    hasCredits: false,
                    user: null,
                    credits: 0,
                    error: userFormResult.error
                };
            }

            // Then get user credits
            const userCreditsResult = await this.getUserCredits(userFormResult.user.user_id);
            if (!userCreditsResult.success) {
                return {
                    hasCredits: false,
                    user: null,
                    credits: 0,
                    error: userCreditsResult.error
                };
            }

            const hasCredits = userCreditsResult.credits > 0;

            return {
                hasCredits: hasCredits,
                user: userCreditsResult.user,
                credits: userCreditsResult.credits,
                minimumRequired: minimumCredits,
                error: hasCredits ? null : 'Insufficient credits'
            };
        } catch (error) {
            console.error('Error validating user credits for form:', error);
            return {
                hasCredits: false,
                user: null,
                credits: 0,
                error: error.message
            };
        }
    }

    /**
     * Get form with all its questions
     * @param {string} formId - UUID of the form
     * @returns {Promise<Object>} Complete form data
     */
    async getCompleteFormData(formId) {
        try {
            // First validate the form
            const formValidation = await this.validateFormId(formId);
            if (!formValidation.isValid) {
                return formValidation;
            }

            // Get all questions
            const questionsResult = await this.getFormQuestions(formId);
            if (!questionsResult.success) {
                return {
                    isValid: false,
                    error: 'Failed to fetch form questions',
                    form: null,
                    questions: []
                };
            }

            return {
                isValid: true,
                form: formValidation.form,
                questions: questionsResult.questions,
                totalQuestions: questionsResult.count,
                error: null
            };
        } catch (error) {
            console.error('Error getting complete form data:', error);
            return {
                isValid: false,
                error: error.message,
                form: null,
                questions: []
            };
        }
    }
}

module.exports = SupabaseService;

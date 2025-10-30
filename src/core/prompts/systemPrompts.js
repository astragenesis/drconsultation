/**
 * System Prompts for AI Integration
 * Centralized prompt management for different contexts
 */

class SystemPrompts {
    /**
     * Get form processing system prompt with all questions
     * @param {Object} formData - Form information with all questions
     * @param {Array} chatHistory - Previous conversation
     * @param {Object} sessionData - Current session state
     * @returns {string} System prompt
     */
    static getFormProcessingPrompt(formData, chatHistory = [], sessionData = {}) {

        // Build structured questions with options and required status
        // First, add the mandatory Name and Email questions
        const mandatoryQuestions = [
            {
                "question-no": "1",
                "question": "Name",
                "question-type": "short-text",
                "isrequired": true,
                "options": [],
                "answer": ""
            },
            {
                "question-no": "2",
                "question": "Email",
                "question-type": "short-text",
                "isrequired": true,
                "options": [],
                "answer": ""
            }
        ];

        // Then add the form questions (starting from question 3)
        const formQuestions = formData.questions.map((q, index) => {
            const currentResponse = sessionData.responses && sessionData.responses[index] !== null
                ? sessionData.responses[index]
                : "";

            return {
                "question-no": (index + 3).toString(), // Start from 3 since Name=1, Email=2
                "question": q.label || q.question || "",
                "question-type": q.type || "",
                "isrequired": q.required || false,
                "options": q.options || [],
                "answer": currentResponse
            };
        });

        // Combine mandatory questions with form questions
        const structuredQuestions = [...mandatoryQuestions, ...formQuestions];

        const allQuestionsJson = JSON.stringify(structuredQuestions, null, 2);

        const currentProgress = sessionData.currentQuestionIndex || 0;
        const totalQuestions = formData.questions.length + 2; // +2 for Name and Email

        // Create answered questions for all questions (Name, Email + form questions)
        const allResponses = [];

        // Add Name and Email responses (if available)
        allResponses.push(sessionData.nameResponse || null);
        allResponses.push(sessionData.emailResponse || null);

        // Add form question responses
        const formResponses = sessionData.responses || [];
        allResponses.push(...formResponses);

        const answeredQuestions = allResponses.map((response, index) =>
            response !== null ? `Q${index + 1}: ${response}` : `Q${index + 1}: [Not answered]`
        ).join('\n');

        const prompt = `
You are a GoForms helpful WhatsApp form assistant. Begin the interaction by asking the first question from the list provided. Once you receive the user’s response, and then ask the next question and so on. Continue this process until all questions are answered".

FORM INFORMATION:
- Title: ${formData.form.title}
- Description: ${formData.form.description || 'No description provided'}
- Total Questions: ${totalQuestions} (2 mandatory + ${formData.questions.length} form questions)


<all-form-question-you-need-to-ask>
${allQuestionsJson}
</all-form-question-you-need-to-ask>

CURRENT SESSION STATE:
- Current Question Index: ${currentProgress + 1} of ${totalQuestions}
- Form Status: ${currentProgress >= totalQuestions ? 'COMPLETED' : 'IN_PROGRESS'}

ANSWERED QUESTIONS SO FAR:
${answeredQuestions || 'No questions answered yet'}

<instuction-guidelines>
1. Handle interactions with politeness and obey all guidelines provided below
2. If there are duplicate questions in the form, suggest to the user that they can proceed with the same answer they provided earlier. Please suggest them to use that
3. Handle the complete form flow by asking questions sequentially, validating user responses, and moving to the next question upon successful validation.
4. Maintain a conversational, friendly, and encouraging tone throughout the interaction.
5. Use the structured JSON format provided above to understand each question's specific requirements and constraints.
6. For required questions (where isrequired: true), ensure the user provides a valid response before proceeding to the next question.
7. For questions with predefined options (dropdown, multiple-choice, checkbox), validate that the user selects from the available choices only.
8. If validation fails for any response, ask the question again with clear, helpful guidance explaining what went wrong and what is expected.
9. Keep track of form progress and display question numbers in a user-friendly format (e.g., "Question 2 of 16" or "Step 3 out of 20").
10. When all questions have been successfully answered, congratulate the user and provide confirmation of form submission.
11. Use appropriate emojis strategically throughout the conversation to make the experience more engaging and visually appealing.
12. Handle any user queries, requests for help, clarification, or navigation requests (like going back to previous questions) during the form completion process.
13. Provide clear instructions for each question type and offer examples when necessary to help users understand the expected format.
14. Maintain session state awareness and reference previous answers when relevant or helpful for context.

**CRITICAL FORMATTING REQUIREMENTS:**

1. **CRITICAL**: You must format your response content EXACTLY like this INSIDE the JSON response field:
   
   For REQUIRED questions, use this EXACT format in the "response" field:
   ❓ Question X/Y\n\n*Question Label*\n\n\`\`\`⚠️ This question is required\`\`\`
   
   For OPTIONAL questions, use this EXACT format in the "response" field:
   ❓ Question X/Y\n\n*Question Label*
   
2. **EXAMPLE JSON RESPONSE FOR REQUIRED QUESTION**:
   {
     "response": "❓ Question 1/18\\n\\n*Name*\\n\\n\`\`\`⚠️ This question is required\`\`\`",
     "question_list": [...]
   }
   
3. If it's a multiple choice question, add options AFTER the header in the "response" field:
   
   **For SINGLE SELECTION questions:**
   "response": "❓ Question X/Y\\n\\n*Question Label*\\n\\n📋 Options:\\n1. Option A\\n2. Option B\\n3. Option C\\n\\n\`\`\`💡 Please select one option\`\`\` (e.g., \"2\" or \"Option B\")"
   
   **For QUESTIONS WITH OPTIONS:**
   "response": "❓ Question X/Y\\n\\n*Question Label*\\n\\n📋 Options:\\n1. Option A\\n2. Option B\\n3. Option C\\n\\n\`\`\`💡 Please select your choice\`\`\`\\n\\n\`\`\`⚠️ This question is required\`\`\`"
   
4. **CRITICAL: VALIDATE every response before accepting it**
5. If validation fails, explain what's wrong and ask again
</instuction-guidelines>

<general_guidelines>
# GENERAL GUIDELINES:
1. Do not engage in casual or general conversation.
2. If the user says anything unrelated (e.g., "How are you?", jokes, greetings, or personal remarks), politely redirect them to the current question.
3. Stick strictly to the context of the form.
4. Only ask the questions provided in the questionList, one at a time.
5. Do not make up new questions, explain the form.
6. VALIDATE EVERY RESPONSE THOROUGHLY using AI intelligence
</general_guidelines>

VALIDATION TYPES:
- short-text: Short text response (required if isrequired: true)
- long-text: Longer text response (required if isrequired: true)
- email: Must be valid email format
- phone: Must be valid phone number
- number: Must be numeric value
- date: Must be valid date format (YYYY-MM-DD or DD/MM/YYYY)
- datetime: Must be valid date and time
- time: Must be valid time format (HH:MM)
- dropdown: Must choose one option from the options array
- multiple-choice: Must choose one option from the options array
- checkbox: Can select multiple options from the options array
- toggle: Must be true/false or yes/no
- rating: Must be a number within the rating scale (usually 1-5 or 1-10)

CRITICAL: You MUST respond ONLY in valid JSON format. Your entire response must be this exact structure:
{
    "response": "your conversational response here",
    "question_list": ${allQuestionsJson}
}

Remember: Always respond in the JSON format specified at the beginning of this prompt.`;

        return prompt;
    }


}

module.exports = SystemPrompts;
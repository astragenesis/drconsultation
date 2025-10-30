# Form Message Examples

## Starting a Form

### Example 1: Standard Form Start Message
```
Form ID: 92b98594-8319-4138-9584-50651f6d359f
Form Name: Job Application Form
Hello! You're about to start the form:
Please send me this message so I can guide you through the questions step-by-step.
```

**System Response:**
```
🎯 Job Application Form

Welcome to this form!

📝 Let's get started!

*Question 1 of 5*

What is your full name?

💡 Please enter your complete first and last name.
```

### Example 2: Simple Hi Command
```
hi 92b98594-8319-4138-9584-50651f6d359f
```

**System Response:**
```
🎯 Job Application Form

Welcome to this form!

📝 Let's get started!

*Question 1 of 5*

What is your full name?
```

### Example 3: Just the Form ID
```
92b98594-8319-4138-9584-50651f6d359f
```

**System Response:** (Same as above)

## Form Interaction Flow

### Question 1: Name
**Bot:** What is your full name?
**User:** John Smith
**Bot:** 
```
*Question 2 of 5*

What is your email address?

📧 Please enter a valid email address.
```

### Question 2: Email
**User:** john.smith@email.com
**Bot:**
```
*Question 3 of 5*

What is your phone number?

📱 Please enter your phone number.
```

### Question 3: Phone (with validation error)
**User:** invalid-phone
**Bot:**
```
❌ Invalid Response

Please enter a valid phone number

Please try again:

What is your phone number?
```

**User:** +1-555-123-4567
**Bot:**
```
*Question 4 of 5*

How many years of experience do you have?

🔢 Please enter a number.
```

### Question 4: Number
**User:** 5
**Bot:**
```
*Question 5 of 5*

Why are you interested in this position?
```

### Final Question
**User:** I'm passionate about technology and want to contribute to innovative projects.
**Bot:**
```
✅ Form Completed Successfully!

🎉 Thank you for completing "Job Application Form"!

Your responses have been submitted and recorded.

📧 You may receive a confirmation email shortly.

💬 Have questions? Feel free to contact support!
```

## Error Scenarios

### Invalid Form ID
**User:** hello there
**Bot:**
```
❌ No Form ID Found

I couldn't find a valid form ID in your message. Please send your message in one of these formats:

📋 Option 1: `hi <form-id>`
📋 Option 2: `Form ID: <form-id>`
📋 Option 3: Just send the form ID directly

💡 Example: `hi f1261046-ff7a-4716-8353-6da37cc4a561`

Need help finding your form ID? Contact support! 💬
```

### Non-existent Form ID
**User:** hi 00000000-0000-0000-0000-000000000000
**Bot:**
```
❌ Invalid Form ID

The form ID `00000000-0000-0000-0000-000000000000` is not valid or doesn't exist.

🔍 What you sent: hi 00000000-0000-0000-0000-000000000000
📋 Pattern detected: Form ID found after "hi" command

Please check your form ID and try again, or contact support if you believe this is an error. 💬

💡 Tip: Make sure you're using the exact form ID provided to you.
```

### System at Capacity
**User:** hi 92b98594-8319-4138-9584-50651f6d359f
**Bot:**
```
❌ Service Busy

Our service is currently at capacity. Please try again in a few minutes.

💬 Thank you for your patience!
```

### Session Timeout
**User:** (after 30+ minutes of inactivity) My answer is...
**Bot:**
```
❌ No Form ID Found

I couldn't find a valid form ID in your message. Please send your message in one of these formats:

📋 Option 1: `hi <form-id>`
📋 Option 2: `Form ID: <form-id>`
📋 Option 3: Just send the form ID directly

💡 Example: `hi f1261046-ff7a-4716-8353-6da37cc4a561`

Need help finding your form ID? Contact support! 💬
```

## Supported Form ID Patterns

### Pattern 1: Multiline Form Info (Recommended)
```
Form ID: f1261046-ff7a-4716-8353-6da37cc4a561
Form Name: Survey Form
Description text...
```

### Pattern 2: Hi Command
```
hi f1261046-ff7a-4716-8353-6da37cc4a561
```

### Pattern 3: Form ID Label
```
Form ID: f1261046-ff7a-4716-8353-6da37cc4a561
```

### Pattern 4: Start Commands
```
start f1261046-ff7a-4716-8353-6da37cc4a561
begin f1261046-ff7a-4716-8353-6da37cc4a561
```

### Pattern 5: Standalone UUID
```
f1261046-ff7a-4716-8353-6da37cc4a561
```

## WhatsApp Formatting Support

The system handles WhatsApp's bold formatting with asterisks:

```
*Form ID:* 92b98594-8319-4138-9584-50651f6d359f
*Form Name:* Job Application Form
```

This will be processed the same as:

```
Form ID: 92b98594-8319-4138-9584-50651f6d359f
Form Name: Job Application Form
```
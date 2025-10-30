# WhatsApp Interactive Messages Examples

## 1. Button Response (Yes/No Question)

```json
{
  "messaging_product": "whatsapp",
  "to": "917378646221",
  "type": "interactive",
  "interactive": {
    "type": "button",
    "body": {
      "text": "Do you want to proceed?"
    },
    "action": {
      "buttons": [
        {
          "type": "reply",
          "reply": {
            "id": "yes",
            "title": "Yes"
          }
        },
        {
          "type": "reply",
          "reply": {
            "id": "no",
            "title": "No"
          }
        }
      ]
    }
  }
}
```

## 2. List Response (Multiple Choice Question)

```json
{
  "messaging_product": "whatsapp",
  "to": "RECIPIENT_PHONE_NUMBER",
  "type": "interactive",
  "interactive": {
    "type": "list",
    "header": {
      "type": "text",
      "text": "Question"
    },
    "body": {
      "text": "What is your favorite programming language?"
    },
    "footer": {
      "text": "Please select one option."
    },
    "action": {
      "button": "Choose",
      "sections": [
        {
          "title": "Languages",
          "rows": [
            {
              "id": "option1",
              "title": "JavaScript"
            },
            {
              "id": "option2",
              "title": "Python"
            },
            {
              "id": "option3",
              "title": "Java"
            },
            {
              "id": "option4",
              "title": "C++"
            }
          ]
        }
      ]
    }
  }
}
```

## API Configuration

### Endpoint
```
POST https://graph.facebook.com/v18.0/114010714912529/messages
```

### Authentication
```
Authorization: Bearer EAAYlZAxNjx1IBO5Lqesm4X0ZBoksmnu9YNpfJZCKWaI41pwWuoX2ZBNnGzQe1y3QrsZBHiWBETB0DCU0mnRMOT97KI1bcncjLv7pSm4TnNa9Cc5agSeN9MnPFNs9DvT6ZC9Q5ZCOgVKYxQQxZCvkjoeKmREybxbPvL05ZB4gGB2uMM8vzaKAOevYpDfaZBukU2UzTatgZDZD
```

### Content Type
```
Content-Type: application/json
```

## Usage Notes

- **Button Type**: Use for simple yes/no or binary choice questions
- **List Type**: Use for multiple choice questions, dropdowns, or rating questions
- Replace `RECIPIENT_PHONE_NUMBER` with the actual recipient's phone number
- Ensure the bearer token is valid and has the necessary permissions
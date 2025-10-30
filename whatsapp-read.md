## WhatsApp Webhook Integration (Meta Cloud API)

This guide explains exactly how Meta (Facebook) triggers our WhatsApp webhook and how the webhook is handled in this codebase.

Relevant code:

- `bot/views/whatsapp/webhook.py` — webhook endpoint and handlers
- `bot/views/credentials/utils.py` — tenant token encryption/decryption
- `bot/models/credentials.py` — `WhatsAppCredential` stores `webhook_verify_token`
- `bot/models/flow.py` — `Flow.whatsapp_phone_details` for routing by `phone_number_id`
- `bot/services/whatsapp/bot.py` — replies sent back to WhatsApp Cloud API
- Routes in `bot/urls.py`

### Endpoints

- Verification and inbound messages: `POST|GET /api/whatsapp/webhook/?token=<ENCRYPTED_TOKEN>`
- Helper to fetch callback URL and verify token: `GET /api/whatsapp/webhook-details/`

The `token` query parameter is an encrypted tenant identifier used for multi-tenant DB routing.

### How Meta triggers the webhook

1) Verification (performed in Meta Developer Portal when configuring webhook)

Meta issues a GET request like:

````

### How to obtain the callback URL and verify token

1) Ensure WhatsApp credentials are saved in the tenant DB via `POST /api/whatsapp/credentials/` (see fields in `WhatsAppCredential`)
2) Call `GET /api/whatsapp/webhook-details/`

Response:

```json
{
  "webhook_callback_url": "<api_url_host>/api/whatsapp/webhook/?token=<ENCRYPTED_TOKEN>",
  "webhook_verify_token": "<string>",
  "tenant_database": "<db_alias>"
}
```

Use these two values to configure Meta:

- Callback URL = your host + `webhook_callback_url`
- Verify Token = `webhook_verify_token`

Subscribe to the `messages` field in the WhatsApp product.

### Sample verification request (curl)

```bash
curl -i \
  "https://<your-host>/api/whatsapp/webhook/?hub.mode=subscribe&hub.challenge=12345&hub.verify_token=<VERIFY_TOKEN>&token=<ENCRYPTED_TOKEN>"
```

Expected: HTTP 200 with body `12345`.

### Sample inbound message payload (simplified)

```json
{
  "entry": [
    {
      "changes": [
        {
          "value": {
            "metadata": {"phone_number_id": "<id_from_meta>"},
            "messages": [
              {
                "from": "+15550123",
                "text": {"body": "hello"}
              }
            ]
          }
        }
      ]
    }
  ]
}
```

POST it to:

```bash
curl -X POST "https://<your-host>/api/whatsapp/webhook/?token=<ENCRYPTED_TOKEN>" \
  -H "Content-Type: application/json" \
  -d @payload.json
```

### How responses are sent to WhatsApp

`bot/services/whatsapp/bot.py` constructs the AI response and sends it back via the WhatsApp Cloud API:

- Uses `send_message(...)` or other helpers
- Endpoint pattern: `POST https://graph.facebook.com/v22.0/{phone_number_id}/messages`
- Auth: tenant’s `long_lived_token` from `WhatsAppCredential`

### Facebook Graph API endpoints used (with JSON formats)

Below are the WhatsApp message endpoints used by this codebase, with example request JSON payloads.

1) Send text message

- Endpoint: `POST https://graph.facebook.com/v22.0/{phone_number_id}/messages`
- Headers: `Authorization: Bearer <LONG_LIVED_TOKEN>`, `Content-Type: application/json`
- Body:

```json
{
  "messaging_product": "whatsapp",
  "recipient_type": "individual",
  "to": "+15550123",
  "type": "text",
  "text": { "body": "Hello there!" }
}
```

Referenced in: `bot/services/whatsapp/bot.py::send_message`

> Version notes: messages use Graph API v22.0 in this codebase. Align versions as needed per your Meta App configuration.





### more  requirement is that we need to also integrate chatgpt 
the message that come from facebook will firstsent to the gpt then 
it will return the json reponse 
i will write prompt my self 
json {
  response :"",
  question:"",
  answer:""
}
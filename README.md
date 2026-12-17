# TASK_MANAGER_APP

## Public API

Other applications call `/api/v1` with an API key:

```http
Authorization: Bearer tm_your_key
```

Create and revoke keys in the app under Settings → API. Each key is limited to 120 requests per minute, and usage from the last 24 hours is shown next to the key.

- Interactive reference: `/docs`
- OpenAPI document: `/api/v1/openapi.json`


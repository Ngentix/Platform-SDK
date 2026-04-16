# Getting Started with Ngentix Platform SDK

This guide will help you get up and running with the Ngentix Platform SDK in under 10 minutes.

## Prerequisites

- **Python**: 3.10 or higher (for Python SDK)
- **Node.js**: 18.0 or higher (for TypeScript/JavaScript SDK)
- A Ngentix API key (sign up at [ngentix.ai](https://ngentix.ai))

## Installation

### Python

```bash
pip install ngentix
```

### TypeScript/JavaScript

```bash
npm install @ngentix/sdk
# or
yarn add @ngentix/sdk
# or
pnpm add @ngentix/sdk
```

## Your First Request

### Python

```python
from ngentix import Client

# Initialize the client
client = Client(api_key='ngx_your_api_key_here')

# Check platform health
health = client.health()
print(f"Platform status: {health}")

# Get your usage information
usage = client.usage()
print(f"Credits remaining: {usage.credits_remaining}")
```

### TypeScript

```typescript
import { Client } from '@ngentix/sdk';

// Initialize the client
const client = new Client({ apiKey: 'ngx_your_api_key_here' });

// Check platform health
const health = await client.health();
console.log(`Platform status: ${health}`);

// Get your usage information
const usage = await client.usage();
console.log(`Credits remaining: ${usage.creditsRemaining}`);
```

## Understanding the Four Namespaces

The SDK provides four namespaces that cover all platform capabilities:

### 1. `connect` — System Connectivity

Connect to external systems, read and write entities, and subscribe to events.

```python
# Python
invoices = client.connect('quickbooks').get('invoice', filters={'status': 'unpaid'})
```

```typescript
// TypeScript
const invoices = await client.connect('quickbooks').get('invoice', { 
  filters: { status: 'unpaid' } 
});
```

### 2. `context` — User Context & Memory

Access and manage per-user context and long-term memory.

```python
# Python
context = client.context.get(user_id='u_abc123')
prompt_ctx = client.context.for_prompt(user_id='u_abc123', topic='invoice processing')
```

```typescript
// TypeScript
const context = await client.context.get({ userId: 'u_abc123' });
const promptCtx = await client.context.forPrompt({ 
  userId: 'u_abc123', 
  topic: 'invoice processing' 
});
```

### 3. `execute` — Workflow Execution

Run PEG workflows, monitor execution, and access audit trails.

```python
# Python
result = client.execute.run('invoice-to-qbo', inputs={'email_id': 'email_123'})
print(f"Status: {result.status}")
print(f"Outputs: {result.outputs}")
```

```typescript
// TypeScript
const result = await client.execute.run('invoice-to-qbo', { 
  inputs: { emailId: 'email_123' } 
});
console.log(`Status: ${result.status}`);
console.log(`Outputs: ${result.outputs}`);
```

### 4. `extract` — Document Extraction

Extract structured data from unstructured documents using Onyx.

```python
# Python
extraction = client.extract.document(
    source='invoice.pdf',
    entity_type='invoice',
    confidence_threshold=0.95
)
print(f"Extracted invoice: {extraction.entity}")
```

```typescript
// TypeScript
const extraction = await client.extract.document({
  source: 'invoice.pdf',
  entityType: 'invoice',
  confidenceThreshold: 0.95,
});
console.log(`Extracted invoice: ${extraction.entity}`);
```

## Next Steps

- Run the [Reference Demo](../examples) (Email to QuickBooks)
- Explore the [API Documentation](./API.md)
- Learn about [Error Handling](./API.md#error-handling)
- Set up [Connector Credentials](./API.md#connector-credentials)

## Getting Help

- 📖 [Full Documentation](https://docs.ngentix.ai)
- 💬 [Community Discord](https://discord.gg/ngentix)
- 📧 Email: support@ngentix.ai
- 🐛 [Report Issues](https://github.com/ngentix/platform-sdk/issues)

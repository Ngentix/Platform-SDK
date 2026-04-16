# Ngentix Platform SDK - API Reference

Complete API reference for the Ngentix Platform SDK.

## Client Initialization

### Python

```python
from ngentix import Client

client = Client(
    api_key='ngx_...',              # Required: Your API key
    base_url=None,                  # Optional: Custom API endpoint
    timeout=30,                     # Optional: Request timeout in seconds
    max_retries=3,                  # Optional: Max retry attempts
    log_level=logging.INFO,         # Optional: Logging level
    on_operation=None               # Optional: Operation event handler
)
```

### TypeScript

```typescript
import { Client } from '@ngentix/sdk';

const client = new Client({
  apiKey: 'ngx_...',               // Required: Your API key
  baseUrl: undefined,              // Optional: Custom API endpoint
  timeout: 30000,                  // Optional: Request timeout in ms
  maxRetries: 3,                   // Optional: Max retry attempts
  onOperation: undefined           // Optional: Operation event handler
});
```

## Core Methods

### `client.usage()`

Get current usage and credit information.

**Returns:** `UsageInfo` object

```python
usage = client.usage()
print(usage.credits_used)
print(usage.credits_remaining)
print(usage.tier)  # 'developer' | 'startup' | 'enterprise'
```

### `client.health()`

Check platform health status.

**Returns:** Health status object

```python
health = client.health()
```

## Connect Namespace

System connectivity - read, write, sync entities across connected systems.

### Ontology Discovery

```python
# Get all entity types
schema = client.connect.ontology()

# Inspect specific entity
invoice_schema = client.connect.ontology.entity('invoice')
```

### Reading Entities

```python
# From specific system
invoices = client.connect('quickbooks').get('invoice', filters={'status': 'unpaid'})

# Across all systems
all_vendors = client.connect.get('vendor')

# Paginated
page = client.connect('quickbooks').get('invoice', page=1, page_size=50)
print(page.items, page.total, page.has_next)

# Iterator (transparent pagination)
for invoice in client.connect('quickbooks').iter('invoice'):
    process(invoice)
```

### Writing Entities

```python
# Write to single system
result = client.connect('quickbooks').put('invoice', {
    'vendor_id': 'v_123',
    'amount': 4500.00,
    'due_date': '2026-05-01'
})

# Write to multiple systems
result = client.connect(['quickbooks', 'procore']).put('invoice', entity)
```

### Syncing

```python
# One-time sync
sync = client.connect.sync('invoice', source='procore', target='quickbooks')

# Continuous sync rule
client.connect.sync_rule(
    entity='vendor',
    source='salesforce',
    target='quickbooks',
    schedule='*/15 * * * *'  # every 15 minutes
)
```

### Event Subscriptions

```python
@client.connect.on('invoice.created')
def handle_new_invoice(event):
    print(event.entity)   # normalized entity
    print(event.source)   # source system
    print(event.raw)      # raw payload
```

### Connector Credentials

```python
# Set credentials
client.connect.credentials.set('quickbooks', {
    'client_id': '...',
    'client_secret': '...',
    'refresh_token': '...'
})

# Check status
status = client.connect('quickbooks').status()
```

## Context Namespace

User context and long-term memory from the Context Graph.

### Reading Context

```python
# Get user context
ctx = client.context.get(user_id='u_abc123')

# Query for topic
vendor_prefs = client.context.query(user_id='u_abc123', topic='vendor preferences')

# Entity-specific context
vendor_ctx = client.context.entity(
    user_id='u_abc123',
    entity_type='vendor',
    entity_id='v_456'
)
```

### Writing Context

```python
# Record decision
client.context.record(user_id='u_abc123', event={
    'type': 'decision',
    'entity': 'invoice',
    'action': 'approved',
    'entity_id': 'inv_789'
})

# Set preference
client.context.set_preference(user_id='u_abc123', key='approval_threshold', value=5000)
```

### Prompt Injection

```python
# Get formatted context for LLM
prompt_context = client.context.for_prompt(
    user_id='u_abc123',
    topic='invoice processing',
    max_tokens=800
)

system_prompt = f'''
You are a financial assistant.
{prompt_context}
Help the user with their request.
'''
```

## Execute Namespace

PEG workflow execution, monitoring, and audit trails.

### Running Workflows

```python
# Synchronous execution
result = client.execute.run('invoice-to-qbo', inputs={'email_id': 'email_123'})
print(result.status)    # 'completed' | 'failed' | 'partial'
print(result.outputs)
print(result.proof)     # audit trail

# Asynchronous execution
run = client.execute.run_async('invoice-to-qbo', inputs={'email_id': 'email_123'})

@run.on('step.completed')
def on_step(step):
    print(f'Step {step.name} completed')

result = run.wait()  # blocks until complete
```

### Listing & Inspecting PEGs

```python
# List all PEGs
pegs = client.execute.list()

# Get specific PEG
peg = client.execute.get('invoice-to-qbo')
print(peg.steps)
print(peg.connectors)
print(peg.schema)
```

### Proof of Work

```python
# Get cryptographic proof
proof = client.execute.proof(run_id='run_abc')
print(proof.steps)
print(proof.verified)
print(proof.entities_read)
print(proof.entities_written)
```

### Cost Estimation

```python
# Estimate before running
estimate = client.execute.estimate('invoice-to-qbo', inputs={...})
print(estimate.credits)
```

## Extract Namespace

Document extraction via Onyx - convert unstructured documents to ontology entities.

### Document Extraction

```python
# From file path
result = client.extract.document(
    source='invoice.pdf',
    entity_type='invoice',
    confidence_threshold=0.95
)
print(result.entity)
print(result.confidence)
print(result.raw_text)

# From URL
result = client.extract.document(
    source='https://example.com/invoice.pdf',
    entity_type='invoice'
)

# From bytes
with open('invoice.pdf', 'rb') as f:
    result = client.extract.document(
        source=f.read(),
        entity_type='invoice'
    )
```

### Email Extraction

```python
# Extract from email
result = client.extract.email(
    email_id='email_123',
    extract_attachments=True
)

# Filter entities
invoices = [e for e in result.entities if e.type == 'invoice']
for invoice in invoices:
    print(invoice.data)
    print(invoice.confidence)
```

### Batch Extraction

```python
# Process multiple documents
batch = client.extract.batch(
    sources=['invoice1.pdf', 'invoice2.pdf', 'invoice3.pdf'],
    entity_type='invoice'
)

results = batch.wait()  # blocks until complete
for result in results:
    print(result.source, result.entity)
```

## Error Handling

All errors inherit from `NgentixError`:

```python
from ngentix.errors import (
    NgentixError,
    ConnectorError,
    OntologyError,
    CredentialError,
    ExecutionError,
    ExtractionError,
    RateLimitError,
    ValidationError,
    NetworkError,
    TimeoutError,
)

try:
    invoices = client.connect('quickbooks').get('invoice')
except ConnectorError as e:
    print(f"Connector error: {e.system} - {e.message}")
except RateLimitError as e:
    print(f"Rate limited. Retry after {e.retry_after}s")
except NgentixError as e:
    print(f"SDK error: {e.message}")
```

## Observability

```python
import logging
from ngentix import Client, set_log_level

# Set log level
set_log_level(logging.DEBUG)

# Custom operation handler
def operation_handler(event):
    print(f"{event['operation']}: {event['duration_ms']}ms, {event['credits_used']} credits")

client = Client(api_key='...', on_operation=operation_handler)
```

## Rate Limits & Pagination

The SDK automatically handles pagination and respects rate limits:

```python
# Automatic pagination with iterator
for invoice in client.connect('quickbooks').iter('invoice', page_size=100):
    process(invoice)

# Manual pagination
page = 1
while True:
    result = client.connect('quickbooks').get('invoice', page=page, page_size=50)
    process(result.items)
    if not result.has_next:
        break
    page += 1
```

## TypeScript Differences

TypeScript uses async/await and options objects:

```typescript
// Python-style positional args
client.context.get(user_id='u_123')

// TypeScript options object
await client.context.get({ userId: 'u_123' })
```

All methods are async in TypeScript:

```typescript
const result = await client.execute.run('invoice-to-qbo', { inputs: {...} });
```


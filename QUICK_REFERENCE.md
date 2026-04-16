# Ngentix Platform SDK - Quick Reference

One-page reference for the most common SDK operations.

## Installation

```bash
# Python
pip install ngentix

# TypeScript/JavaScript
npm install @ngentix/sdk
```

## Initialization

```python
# Python
from ngentix import Client
client = Client(api_key='ngx_...')
```

```typescript
// TypeScript
import { Client } from '@ngentix/sdk';
const client = new Client({ apiKey: 'ngx_...' });
```

## Connect — System Connectivity

```python
# Read entities
invoices = client.connect('quickbooks').get('invoice', filters={'status': 'unpaid'})

# Write entity
result = client.connect('quickbooks').put('invoice', {...})

# Sync between systems
client.connect.sync('invoice', source='procore', target='quickbooks')

# Subscribe to events
@client.connect.on('invoice.created')
def handle_invoice(event):
    print(event.entity)

# Get ontology
schema = client.connect.ontology()
invoice_schema = client.connect.ontology.entity('invoice')
```

## Context — User Memory

```python
# Get user context
ctx = client.context.get(user_id='u_123')

# Query for topic
prefs = client.context.query(user_id='u_123', topic='vendor preferences')

# For LLM prompt
prompt_ctx = client.context.for_prompt(user_id='u_123', topic='invoices', max_tokens=800)

# Record decision
client.context.record(user_id='u_123', event={
    'type': 'decision',
    'entity': 'invoice',
    'action': 'approved'
})

# Set preference
client.context.set_preference(user_id='u_123', key='threshold', value=5000)
```

## Execute — PEG Workflows

```python
# Run synchronously
result = client.execute.run('invoice-to-qbo', inputs={'email_id': 'e_123'})
print(result.status, result.outputs)

# Run asynchronously
run = client.execute.run_async('invoice-to-qbo', inputs={...})
result = run.wait()

# List PEGs
pegs = client.execute.list()

# Get proof
proof = client.execute.proof(run_id='run_123')

# Estimate cost
estimate = client.execute.estimate('invoice-to-qbo', inputs={...})
```

## Extract — Document Extraction

```python
# Extract from document
result = client.extract.document(
    source='invoice.pdf',
    entity_type='invoice',
    confidence_threshold=0.95
)

# Extract from email
result = client.extract.email(email_id='e_123', extract_attachments=True)
invoices = [e for e in result.entities if e.type == 'invoice']

# Batch extraction
batch = client.extract.batch(
    sources=['inv1.pdf', 'inv2.pdf'],
    entity_type='invoice'
)
results = batch.wait()
```

## Error Handling

```python
from ngentix.errors import ConnectorError, RateLimitError, NgentixError

try:
    invoices = client.connect('quickbooks').get('invoice')
except ConnectorError as e:
    print(f"Connection failed: {e.system} - {e.message}")
except RateLimitError as e:
    print(f"Rate limited. Retry after {e.retry_after}s")
except NgentixError as e:
    print(f"SDK error: {e.message}")
```

## Pagination

```python
# Automatic (iterator)
for invoice in client.connect('quickbooks').iter('invoice'):
    process(invoice)

# Manual
page = client.connect('quickbooks').get('invoice', page=1, page_size=50)
print(f"Total: {page.total}, Has next: {page.has_next}")
```

## Usage & Health

```python
# Check usage
usage = client.usage()
print(f"Credits used: {usage.credits_used}")
print(f"Credits remaining: {usage.credits_remaining}")
print(f"Tier: {usage.tier}")

# Check health
health = client.health()
```

## TypeScript Differences

All methods are async and use options objects:

```typescript
// Python
client.context.get(user_id='u_123')

// TypeScript
await client.context.get({ userId: 'u_123' })
```

## Observability

```python
import logging
from ngentix import set_log_level

set_log_level(logging.DEBUG)

def operation_handler(event):
    print(f"{event['operation']}: {event['duration_ms']}ms")

client = Client(api_key='...', on_operation=operation_handler)
```

## Common Patterns

### Email to QuickBooks Invoice

```python
emails = client.connect('gmail').get('email', filters={'has_attachment': True})

for email in emails.items:
    extraction = client.extract.email(email_id=email['id'])
    invoices = [e for e in extraction.entities if e.type == 'invoice']
    
    for invoice in invoices:
        result = client.connect('quickbooks').put('invoice', invoice.data)
        print(f"Created: {result['id']}")
```

### Context-Aware Agent

```python
user_context = client.context.for_prompt(
    user_id='u_123',
    topic='invoice approval',
    max_tokens=800
)

system_prompt = f"You are a financial assistant.\n\n{user_context}\n\nHelp the user."
```

### Workflow with Monitoring

```python
run = client.execute.run_async('complex-workflow', inputs={...})

@run.on('step.completed')
def on_step(step):
    print(f"Completed: {step.name}")

result = run.wait()
proof = client.execute.proof(run_id=result.run_id)
```

---

**Full Documentation**: https://docs.ngentix.ai

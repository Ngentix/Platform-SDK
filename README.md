# Ngentix Platform SDK

The official SDK for the Ngentix Platform — a unified, developer-facing interface that exposes the full Ngentix capability stack through a single coherent abstraction.

## Overview

The Ngentix Platform SDK provides access to:

- **`ngentix.connect`** — System connectivity. Read, write, sync entities. Subscribe to events.
- **`ngentix.context`** — Per-user context and long-term memory. Reads and writes the Context Graph.
- **`ngentix.execute`** — PEG workflow execution. Run, schedule, monitor, and audit multi-step operations.
- **`ngentix.extract`** — Document extraction via Onyx. Normalize unstructured content into ontology entities.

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

## Quick Start

### Python

```python
from ngentix import Client

# Initialize the client
client = Client(api_key='ngx_...')

# Access all namespaces
invoices = client.connect('quickbooks').get('invoice', filters={'status': 'unpaid'})
context = client.context.get(user_id='u_abc123')
result = client.execute.run('invoice-to-qbo', inputs={...})
extraction = client.extract.document(source='invoice.pdf', entity_type='invoice')
```

### TypeScript

```typescript
import { Client } from '@ngentix/sdk'

// Initialize the client
const client = new Client({ apiKey: 'ngx_...' })

// Access all namespaces
const invoices = await client.connect('quickbooks').get('invoice', { filters: { status: 'unpaid' } })
const context = await client.context.get({ userId: 'u_abc123' })
const result = await client.execute.run('invoice-to-qbo', { inputs: {...} })
const extraction = await client.extract.document({ source: 'invoice.pdf', entityType: 'invoice' })
```

## Reference Demo — Email to QuickBooks Invoice

See the [examples](./examples) directory for the complete reference implementation.

## Documentation

- [API Documentation](./docs/API.md)
- [Getting Started Guide](./docs/GETTING_STARTED.md)
- [Migration Guide](./docs/MIGRATION.md)
- [Examples](./examples)

## Requirements

- **Python**: 3.10+
- **TypeScript**: 4.9+ / Node 18+

## License

MIT License — See [LICENSE](./LICENSE) for details.

## Support

- Documentation: https://docs.ngentix.ai
- Issues: https://github.com/ngentix/platform-sdk/issues
- Email: support@ngentix.ai

---

*Ngentix, Inc. · ngentix.ai*

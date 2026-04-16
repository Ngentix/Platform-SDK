# Changelog

All notable changes to the Ngentix Platform SDK will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0] - 2026-04-16

### Added

#### Core Features
- Initial release of the Ngentix Platform SDK
- Python SDK (3.10+) and TypeScript SDK (Node 18+)
- Single `Client` class as unified entry point
- Four main namespaces: `connect`, `context`, `execute`, `extract`

#### Connect Namespace
- System connectivity for reading/writing entities across connected systems
- Ontology discovery and runtime schema fetching
- Connector credential management
- Entity read operations with filtering and pagination
- Entity write operations with automatic field mapping
- Transparent pagination with iterator interface
- Bidirectional sync between systems
- Scheduled sync rules
- Event subscription system for cross-system events
- Multi-system operations (write to multiple systems in one call)

#### Context Namespace
- User context retrieval from Context Graph
- Topic-based context querying
- Entity-specific context access
- Decision and event recording
- Preference management (get/set)
- LLM prompt context formatting with token budget constraints

#### Execute Namespace
- PEG workflow execution (synchronous and asynchronous)
- Workflow monitoring and status tracking
- Event subscriptions for workflow steps
- PEG listing and inspection
- Cryptographic proof-of-work records
- Cost estimation before execution

#### Extract Namespace
- Document extraction from PDFs, images, HTML
- Email extraction (body and attachments)
- Batch document processing
- Confidence threshold support
- Multiple input sources (file path, URL, bytes/Buffer)

#### Cross-Cutting Features
- Comprehensive error hierarchy (10 error types)
- Automatic pagination handling
- Operation metering and credit tracking
- Structured observability events
- Configurable logging
- Request timeout and retry configuration
- TLS 1.2+ for all network communication

### Documentation
- Complete API reference
- Getting started guide
- Reference demo (Email to QuickBooks invoice)
- Code examples for Python and TypeScript
- Inline code documentation and type hints

### Testing
- Unit test suite for client initialization
- Namespace validation tests
- Error handling tests

## [Unreleased]

### Planned for v1.1.0
- HTTP retry logic implementation
- Webhook delivery option for event subscriptions
- Enhanced batch operations
- Improved error recovery strategies
- Additional example workflows
- Performance optimizations

---

## Version Support

### Python
- **Supported versions**: 3.10, 3.11, 3.12
- **Dependencies**: httpx, pydantic, python-dateutil

### TypeScript/JavaScript
- **Supported versions**: Node 18+, TypeScript 4.9+
- **Dependencies**: cross-fetch, zod

## Migration Guides

No migrations required for initial release.

For future major version upgrades, see the [Migration Guide](./docs/MIGRATION.md).

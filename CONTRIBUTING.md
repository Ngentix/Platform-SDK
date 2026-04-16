# Contributing to Ngentix Platform SDK

Thank you for your interest in contributing to the Ngentix Platform SDK! This document provides guidelines and information for contributors.

## Code of Conduct

We are committed to providing a welcoming and inclusive environment. Please be respectful and professional in all interactions.

## How to Contribute

### Reporting Bugs

1. Check if the bug has already been reported in [Issues](https://github.com/ngentix/platform-sdk/issues)
2. If not, create a new issue with:
   - Clear, descriptive title
   - Detailed description of the bug
   - Steps to reproduce
   - Expected vs actual behavior
   - SDK version, language/runtime version, OS
   - Code samples (if applicable)

### Suggesting Features

1. Check existing feature requests in [Issues](https://github.com/ngentix/platform-sdk/issues)
2. Create a new issue with the `enhancement` label
3. Describe the feature and its use case
4. Explain why it would be valuable to users

### Pull Requests

1. Fork the repository
2. Create a new branch for your changes: `git checkout -b feature/your-feature-name`
3. Make your changes following our coding standards
4. Add or update tests as needed
5. Update documentation
6. Ensure all tests pass
7. Submit a pull request

## Development Setup

### Python SDK

```bash
cd python
python -m venv venv
source venv/bin/activate  # or `venv\Scripts\activate` on Windows
pip install -e ".[dev]"
```

### TypeScript SDK

```bash
cd typescript
npm install
npm run dev  # watch mode for development
```

## Testing

### Python

```bash
cd python
pytest
pytest --cov=ngentix  # with coverage
```

### TypeScript

```bash
cd typescript
npm test
npm run test:coverage  # with coverage
```

## Code Style

### Python
- Follow PEP 8
- Use type hints for all function signatures
- Maximum line length: 100 characters
- Use `black` for formatting: `black .`
- Use `isort` for imports: `isort .`
- Run `mypy` for type checking: `mypy ngentix`

### TypeScript
- Follow the existing code style
- Use TypeScript strict mode
- Maximum line length: 100 characters
- Run ESLint: `npm run lint`
- Format with the project's formatter

## Documentation

- Update docstrings/JSDoc comments for any new or changed functionality
- Update the API reference in `docs/API.md`
- Add examples for significant features
- Update the CHANGELOG.md

## Commit Messages

Use clear, descriptive commit messages:

```
feat: add support for webhook event delivery
fix: correct pagination bug in connect.iter()
docs: update API reference for context.forPrompt()
test: add tests for error handling
chore: update dependencies
```

Prefix types:
- `feat`: New feature
- `fix`: Bug fix
- `docs`: Documentation changes
- `test`: Test additions or changes
- `chore`: Maintenance tasks
- `refactor`: Code refactoring
- `perf`: Performance improvements

## Release Process

Releases are managed by the Ngentix team. The process includes:

1. Version bump following semantic versioning
2. Update CHANGELOG.md
3. Create git tag
4. Publish to PyPI (Python) and npm (TypeScript)
5. Create GitHub release with release notes

## Questions?

- Check the [documentation](https://docs.ngentix.ai)
- Ask in [Discussions](https://github.com/ngentix/platform-sdk/discussions)
- Email: support@ngentix.ai

## License

By contributing, you agree that your contributions will be licensed under the MIT License.

"""
Internal utilities and shared functionality for the Ngentix SDK.
Not part of the public API.
"""

from typing import Dict, Any, Optional, Callable, Tuple
import logging
import random
import time

import httpx


SDK_VERSION = '1.0.0'
DEFAULT_BASE_URL = 'https://api.ngentix.ai'
DEFAULT_API_VERSION = 'v1'
_RETRYABLE_STATUS_CODES = {408, 429, 502, 503, 504}


class Config:
    """SDK configuration"""

    def __init__(self, api_key: str, base_url: Optional[str] = None, timeout: int = 30,
                 max_retries: int = 3, log_level: int = logging.INFO,
                 api_version: str = DEFAULT_API_VERSION):
        self.api_key = api_key
        self.base_url = (base_url or DEFAULT_BASE_URL).rstrip('/')
        self.timeout = timeout
        self.max_retries = max_retries
        self.log_level = log_level
        self.api_version = api_version

        # Internal handlers
        self.operation_handler: Optional[Callable] = None


class HTTPClient:
    """Internal HTTP client for making API requests against the Ngentix platform."""

    def __init__(self, config: Config, transport: Optional[httpx.BaseTransport] = None):
        self.config = config
        self.logger = logging.getLogger('ngentix.http')
        self.logger.setLevel(config.log_level)

        client_kwargs: Dict[str, Any] = {
            'base_url': config.base_url,
            'timeout': httpx.Timeout(config.timeout),
            'headers': {
                'Authorization': f'Bearer {config.api_key}',
                'User-Agent': f'ngentix-python-sdk/{SDK_VERSION}',
                'Accept': 'application/json',
            },
        }
        if transport is not None:
            client_kwargs['transport'] = transport

        self._client = httpx.Client(**client_kwargs)

    def close(self) -> None:
        """Release underlying network resources."""
        self._client.close()

    def __enter__(self) -> 'HTTPClient':
        return self

    def __exit__(self, exc_type: Any, exc_val: Any, exc_tb: Any) -> None:
        self.close()

    def _build_path(self, path: str) -> str:
        if not path.startswith('/'):
            path = '/' + path
        version = self.config.api_version
        if version and not path.startswith(f'/{version}/') and path != f'/{version}':
            return f'/{version}{path}'
        return path

    def _compute_backoff(self, attempt: int, retry_after: Optional[float]) -> float:
        if retry_after is not None:
            return max(0.0, retry_after)
        base = min(0.5 * (2 ** attempt), 10.0)
        return base + random.uniform(0.0, base * 0.25)

    def _parse_retry_after(self, value: Optional[str]) -> Optional[float]:
        if not value:
            return None
        try:
            return float(value)
        except (TypeError, ValueError):
            return None

    def request(self, method: str, path: str, data: Optional[Dict[str, Any]] = None,
                params: Optional[Dict[str, Any]] = None,
                headers: Optional[Dict[str, str]] = None,
                files: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
        """Make an HTTP request to the Ngentix API with retries and typed errors."""

        url_path = self._build_path(path)

        request_kwargs: Dict[str, Any] = {'params': params}
        if headers:
            request_kwargs['headers'] = headers
        if files is not None:
            request_kwargs['files'] = files
            if data is not None:
                request_kwargs['data'] = data
        elif data is not None:
            request_kwargs['json'] = data

        last_exc: Optional[Exception] = None
        for attempt in range(self.config.max_retries + 1):
            self.logger.debug('%s %s (attempt %d)', method, url_path, attempt + 1)
            try:
                response = self._client.request(method, url_path, **request_kwargs)
            except httpx.TimeoutException as exc:
                last_exc = exc
                if attempt >= self.config.max_retries:
                    from ..errors import TimeoutError as NgxTimeoutError
                    raise NgxTimeoutError(
                        f'Request to {url_path} timed out after {self.config.timeout}s'
                    ) from exc
                time.sleep(self._compute_backoff(attempt, None))
                continue
            except httpx.HTTPError as exc:
                last_exc = exc
                if attempt >= self.config.max_retries:
                    from ..errors import NetworkError
                    raise NetworkError(f'Network error contacting {url_path}: {exc}') from exc
                time.sleep(self._compute_backoff(attempt, None))
                continue

            if response.status_code in _RETRYABLE_STATUS_CODES and attempt < self.config.max_retries:
                retry_after = self._parse_retry_after(response.headers.get('Retry-After'))
                time.sleep(self._compute_backoff(attempt, retry_after))
                continue

            return _handle_response(response)

        # Should be unreachable; raised inside loop on final attempt
        from ..errors import NetworkError
        raise NetworkError(f'Exhausted retries contacting {url_path}: {last_exc}')

    def get(self, path: str, params: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
        return self.request('GET', path, params=params)

    def post(self, path: str, data: Optional[Dict[str, Any]] = None,
             files: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
        return self.request('POST', path, data=data, files=files)

    def put(self, path: str, data: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
        return self.request('PUT', path, data=data)

    def delete(self, path: str) -> Dict[str, Any]:
        return self.request('DELETE', path)


def _extract_error_body(response: httpx.Response) -> Tuple[str, Optional[str], Optional[str], Dict[str, Any]]:
    """Return (message, code, error_type, details) parsed from a platform error body."""
    try:
        body = response.json()
    except ValueError:
        body = None

    if isinstance(body, dict):
        err = body.get('error')
        if isinstance(err, dict):
            return (
                str(err.get('message') or f'HTTP {response.status_code}'),
                err.get('code'),
                err.get('type'),
                err.get('details') or {},
            )
        if 'message' in body:
            return (str(body['message']), body.get('code'), body.get('type'), body.get('details') or {})

    return (f'HTTP {response.status_code}: {response.reason_phrase or "error"}', None, None, {})


def _raise_for_response(response: httpx.Response) -> None:
    """Map a non-2xx response to a typed SDK exception."""
    from ..errors import (
        ConnectorError, CredentialError, ExecutionError, ExtractionError,
        NetworkError, NgentixError, OntologyError, RateLimitError, ValidationError,
    )
    from ..errors import TimeoutError as NgxTimeoutError

    status = response.status_code
    message, code, err_type, details = _extract_error_body(response)

    typed_map: Dict[str, Any] = {
        'connector_error': (ConnectorError, {'system': details.get('system')}),
        'ontology_error': (OntologyError, {'entity_type': details.get('entity_type')}),
        'credential_error': (CredentialError, {'system': details.get('system')}),
        'execution_error': (ExecutionError, {'peg_id': details.get('peg_id'), 'run_id': details.get('run_id')}),
        'extraction_error': (ExtractionError, {'source': details.get('source')}),
        'rate_limit_error': (RateLimitError, {}),
        'validation_error': (ValidationError, {'field': details.get('field')}),
    }

    if err_type and err_type in typed_map:
        cls, extras = typed_map[err_type]
        if cls is RateLimitError:
            retry_after = response.headers.get('Retry-After')
            try:
                extras['retry_after'] = int(retry_after) if retry_after is not None else None
            except (TypeError, ValueError):
                extras['retry_after'] = None
        raise cls(message, code=code, details=details, **extras)

    if status in (400, 422):
        raise ValidationError(message, field=details.get('field'), code=code, details=details)
    if status in (401, 403):
        raise CredentialError(message, system=details.get('system'), code=code, details=details)
    if status == 408:
        raise NgxTimeoutError(message, code=code, details=details)
    if status == 429:
        retry_after_raw = response.headers.get('Retry-After')
        try:
            retry_after = int(retry_after_raw) if retry_after_raw is not None else None
        except (TypeError, ValueError):
            retry_after = None
        raise RateLimitError(message, retry_after=retry_after, code=code, details=details)
    if 500 <= status < 600:
        raise NetworkError(message, code=code, details=details)

    raise NgentixError(message, code=code, details=details)


def _handle_response(response: httpx.Response) -> Dict[str, Any]:
    if response.status_code >= 400:
        _raise_for_response(response)

    if response.status_code == 204 or not response.content:
        return {'status': 'success', 'data': {}}

    try:
        body = response.json()
    except ValueError:
        return {'status': 'success', 'data': {}}

    if isinstance(body, dict) and 'data' in body:
        return body

    return {'status': 'success', 'data': body}


class OperationContext:
    """Tracks context for SDK operations for observability"""
    
    def __init__(self, operation: str, config: Config):
        self.operation = operation
        self.config = config
        self.start_time = time.time()
        self.credits_used = 0
    
    def __enter__(self):
        return self
    
    def __exit__(self, exc_type, exc_val, exc_tb):
        duration_ms = (time.time() - self.start_time) * 1000
        
        if self.config.operation_handler:
            event = {
                'operation': self.operation,
                'duration_ms': duration_ms,
                'credits_used': self.credits_used,
                'success': exc_type is None
            }
            self.config.operation_handler(event)


def validate_api_key(api_key: str) -> None:
    """Validate API key format"""
    if not api_key:
        from ..errors import CredentialError
        raise CredentialError("API key is required")
    
    if not api_key.startswith('ngx_'):
        from ..errors import CredentialError
        raise CredentialError("Invalid API key format. Must start with 'ngx_'")


__all__ = ['Config', 'HTTPClient', 'OperationContext', 'validate_api_key']

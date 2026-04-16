"""
Ngentix Platform SDK

The official Python SDK for the Ngentix Platform — a unified, developer-facing 
interface that exposes the full Ngentix capability stack through a single coherent abstraction.

Usage:
    from ngentix import Client
    
    client = Client(api_key='ngx_...')
    
    # All namespaces available immediately
    client.connect   # system connectivity
    client.context   # user context & memory
    client.execute   # PEG workflow engine
    client.extract   # document extraction (Onyx)
"""

from typing import Optional, Callable, Dict, Any
import logging

from .internal import Config, HTTPClient, validate_api_key
from .connect import Connect
from .context import Context
from .execute import Execute
from .extract import Extract
from .errors import *

__version__ = '1.0.0'


class UsageInfo:
    """Current SDK usage and credit information"""
    
    def __init__(self, data: Dict[str, Any]):
        self.credits_used = data.get('credits_used', 0)
        self.credits_remaining = data.get('credits_remaining', 0)
        self.tier = data.get('tier', 'developer')
        self.period_start = data.get('period_start')
        self.period_end = data.get('period_end')


class Client:
    """
    Main Ngentix Platform SDK Client.
    
    This is the only import a developer needs. Subsystem instantiation, service 
    discovery, and transport negotiation happen internally and are never exposed.
    
    Args:
        api_key: Your Ngentix API key (starts with 'ngx_')
        base_url: Optional custom base URL (defaults to production API)
        timeout: Request timeout in seconds (default: 30)
        max_retries: Maximum number of retries for failed requests (default: 3)
        log_level: Logging level (default: logging.INFO)
        on_operation: Optional callback for operation events (observability)
    
    Example:
        >>> client = Client(api_key='ngx_...')
        >>> invoices = client.connect('quickbooks').get('invoice')
        >>> context = client.context.get(user_id='u_123')
        >>> result = client.execute.run('invoice-to-qbo', inputs={...})
    """
    
    def __init__(self, api_key: str, base_url: Optional[str] = None,
                 timeout: int = 30, max_retries: int = 3,
                 log_level: int = logging.INFO,
                 api_version: str = 'v1',
                 on_operation: Optional[Callable] = None):

        # Validate API key
        validate_api_key(api_key)

        # Initialize configuration
        self._config = Config(
            api_key=api_key,
            base_url=base_url,
            timeout=timeout,
            max_retries=max_retries,
            log_level=log_level,
            api_version=api_version,
        )
        self._config.operation_handler = on_operation
        
        # Initialize HTTP client
        self._http = HTTPClient(self._config)
        
        # Initialize namespaces
        self.connect = Connect(self._http)
        self.context = Context(self._http)
        self.execute = Execute(self._http)
        self.extract = Extract(self._http)
    
    def usage(self) -> UsageInfo:
        """
        Get current usage and credit information.
        
        Returns:
            UsageInfo with credits used, remaining, and tier information
        """
        response = self._http.get('/usage')
        return UsageInfo(response.get('data', {}))
    
    def health(self) -> Dict[str, Any]:
        """
        Check platform health status.

        Returns:
            Health status information
        """
        response = self._http.get('/health')
        return response.get('data', {})

    def close(self) -> None:
        """Release underlying network resources."""
        self._http.close()

    def __enter__(self) -> 'Client':
        return self

    def __exit__(self, exc_type: Any, exc_val: Any, exc_tb: Any) -> None:
        self.close()


def set_log_level(level: int) -> None:
    """
    Set the SDK log level globally.
    
    Args:
        level: Logging level (e.g., logging.DEBUG, logging.INFO)
    
    Example:
        >>> import logging
        >>> from ngentix import set_log_level
        >>> set_log_level(logging.DEBUG)
    """
    logging.getLogger('ngentix').setLevel(level)


__all__ = [
    'Client',
    'UsageInfo',
    'set_log_level',
    # Re-export errors
    'NgentixError',
    'ConnectorError',
    'OntologyError',
    'CredentialError',
    'ExecutionError',
    'ExtractionError',
    'RateLimitError',
    'ValidationError',
    'NetworkError',
    'TimeoutError',
]

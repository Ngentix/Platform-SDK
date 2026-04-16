"""
Ngentix Platform SDK - Error Hierarchy

All SDK operations raise typed exceptions from a single hierarchy.
Developers should never need to inspect HTTP status codes or parse error strings.
"""

from typing import Optional, Dict, Any


class NgentixError(Exception):
    """Base class for all Ngentix SDK errors"""
    
    def __init__(self, message: str, code: Optional[str] = None, details: Optional[Dict[str, Any]] = None):
        super().__init__(message)
        self.message = message
        self.code = code
        self.details = details or {}
    
    def __str__(self) -> str:
        if self.code:
            return f"[{self.code}] {self.message}"
        return self.message


class ConnectorError(NgentixError):
    """System connectivity failures"""
    
    def __init__(self, message: str, system: Optional[str] = None, code: Optional[str] = None, 
                 details: Optional[Dict[str, Any]] = None):
        super().__init__(message, code, details)
        self.system = system


class OntologyError(NgentixError):
    """Entity type / schema mismatch"""
    
    def __init__(self, message: str, entity_type: Optional[str] = None, code: Optional[str] = None,
                 details: Optional[Dict[str, Any]] = None):
        super().__init__(message, code, details)
        self.entity_type = entity_type


class CredentialError(NgentixError):
    """Authentication / authorization failures"""
    
    def __init__(self, message: str, system: Optional[str] = None, code: Optional[str] = None,
                 details: Optional[Dict[str, Any]] = None):
        super().__init__(message, code, details)
        self.system = system


class ExecutionError(NgentixError):
    """PEG workflow execution failures"""
    
    def __init__(self, message: str, peg_id: Optional[str] = None, run_id: Optional[str] = None,
                 code: Optional[str] = None, details: Optional[Dict[str, Any]] = None):
        super().__init__(message, code, details)
        self.peg_id = peg_id
        self.run_id = run_id


class ExtractionError(NgentixError):
    """Onyx extraction failures"""
    
    def __init__(self, message: str, source: Optional[str] = None, code: Optional[str] = None,
                 details: Optional[Dict[str, Any]] = None):
        super().__init__(message, code, details)
        self.source = source


class RateLimitError(NgentixError):
    """Operation quota exceeded"""
    
    def __init__(self, message: str, retry_after: Optional[int] = None, code: Optional[str] = None,
                 details: Optional[Dict[str, Any]] = None):
        super().__init__(message, code, details)
        self.retry_after = retry_after


class ValidationError(NgentixError):
    """Input validation failures"""
    
    def __init__(self, message: str, field: Optional[str] = None, code: Optional[str] = None,
                 details: Optional[Dict[str, Any]] = None):
        super().__init__(message, code, details)
        self.field = field


class NetworkError(NgentixError):
    """Network communication failures"""
    pass


class TimeoutError(NgentixError):
    """Operation timeout"""
    pass


__all__ = [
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

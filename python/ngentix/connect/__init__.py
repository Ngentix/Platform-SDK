"""
Ngentix Connect Namespace - System Connectivity

The connect namespace provides read, write, and sync access to any system 
connected to Ngentix. Developers work against entity types from the shared ontology.
"""

from typing import Dict, Any, Optional, List, Callable, Iterator, Union
from ..internal import HTTPClient, Config
from ..errors import ConnectorError, ValidationError


class Page:
    """Paginated result set"""
    
    def __init__(self, items: List[Dict[str, Any]], total: int, page: int, page_size: int):
        self.items = items
        self.total = total
        self.page = page
        self.page_size = page_size
        self.has_next = (page * page_size) < total


class Ontology:
    """Ontology discovery and schema inspection"""
    
    def __init__(self, http_client: HTTPClient):
        self._http = http_client
    
    def __call__(self) -> Dict[str, Any]:
        """Fetch current ontology — list all known entity types"""
        response = self._http.get('/ontology')
        return response.get('data', {})
    
    def entity(self, entity_type: str) -> Dict[str, Any]:
        """Inspect a specific entity type"""
        response = self._http.get(f'/ontology/entities/{entity_type}')
        return response.get('data', {})


class Credentials:
    """Connector credential management"""
    
    def __init__(self, http_client: HTTPClient):
        self._http = http_client
    
    def set(self, connector: str, credentials: Dict[str, Any]) -> Dict[str, Any]:
        """Register credentials for a connector"""
        response = self._http.post(f'/connectors/{connector}/credentials', data=credentials)
        return response.get('data', {})
    
    def get(self, connector: str) -> Dict[str, Any]:
        """Get credential status for a connector"""
        response = self._http.get(f'/connectors/{connector}/credentials')
        return response.get('data', {})
    
    def delete(self, connector: str) -> None:
        """Remove credentials for a connector"""
        self._http.delete(f'/connectors/{connector}/credentials')


class SystemConnector:
    """Connector for a specific system"""
    
    def __init__(self, system: str, http_client: HTTPClient):
        self.system = system
        self._http = http_client
    
    def get(self, entity_type: str, filters: Optional[Dict[str, Any]] = None,
            page: int = 1, page_size: int = 100) -> Page:
        """Read entities from the connected system"""
        params = {
            'entity_type': entity_type,
            'page': page,
            'page_size': page_size
        }
        if filters:
            params['filters'] = filters
        
        response = self._http.get(f'/connectors/{self.system}/entities', params=params)
        data = response.get('data', {})
        
        return Page(
            items=data.get('items', []),
            total=data.get('total', 0),
            page=page,
            page_size=page_size
        )
    
    def put(self, entity_type: str, entity: Dict[str, Any]) -> Dict[str, Any]:
        """Write a normalized entity to the target system"""
        response = self._http.post(
            f'/connectors/{self.system}/entities/{entity_type}',
            data=entity
        )
        return response.get('data', {})
    
    def iter(self, entity_type: str, filters: Optional[Dict[str, Any]] = None,
             page_size: int = 100) -> Iterator[Dict[str, Any]]:
        """Iterator interface — SDK handles pagination transparently"""
        page = 1
        while True:
            result = self.get(entity_type, filters=filters, page=page, page_size=page_size)
            for item in result.items:
                yield item
            if not result.has_next:
                break
            page += 1
    
    def status(self) -> Dict[str, Any]:
        """Check connector status"""
        response = self._http.get(f'/connectors/{self.system}/status')
        return response.get('data', {})


class Connect:
    """Main Connect namespace - System connectivity"""

    def __init__(self, http_client: HTTPClient):
        self._http = http_client
        self.ontology = Ontology(http_client)
        self.credentials = Credentials(http_client)
        self._event_handlers: Dict[str, List[Callable]] = {}

    def __call__(self, system: Union[str, List[str]]) -> Union[SystemConnector, 'MultiSystemConnector']:
        """Get a connector for a specific system or multiple systems"""
        if isinstance(system, str):
            return SystemConnector(system, self._http)
        else:
            return MultiSystemConnector(system, self._http)

    def get(self, entity_type: str, filters: Optional[Dict[str, Any]] = None,
            page: int = 1, page_size: int = 100) -> Page:
        """Read across multiple connected systems — same entity type, merged and deduplicated"""
        params = {
            'entity_type': entity_type,
            'page': page,
            'page_size': page_size
        }
        if filters:
            params['filters'] = filters

        response = self._http.get('/entities', params=params)
        data = response.get('data', {})

        return Page(
            items=data.get('items', []),
            total=data.get('total', 0),
            page=page,
            page_size=page_size
        )

    def sync(self, entity_type: str, source: str, target: str,
             filters: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
        """Sync entities between two systems"""
        response = self._http.post('/sync', data={
            'entity_type': entity_type,
            'source': source,
            'target': target,
            'filters': filters
        })
        return response.get('data', {})

    def sync_rule(self, entity_type: str, source: str, target: str,
                  schedule: str, filters: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
        """Register a continuous sync rule"""
        response = self._http.post('/sync/rules', data={
            'entity_type': entity_type,
            'source': source,
            'target': target,
            'schedule': schedule,
            'filters': filters
        })
        return response.get('data', {})

    def on(self, event_pattern: str) -> Callable:
        """Subscribe to entity events across any connected system"""
        def decorator(handler: Callable) -> Callable:
            if event_pattern not in self._event_handlers:
                self._event_handlers[event_pattern] = []
            self._event_handlers[event_pattern].append(handler)

            # Register with the platform
            self._http.post('/events/subscribe', data={
                'pattern': event_pattern
            })

            return handler
        return decorator


class MultiSystemConnector:
    """Connector for multiple systems"""

    def __init__(self, systems: List[str], http_client: HTTPClient):
        self.systems = systems
        self._http = http_client

    def put(self, entity_type: str, entity: Dict[str, Any]) -> Dict[str, Any]:
        """Write to multiple systems in a single call"""
        response = self._http.post('/entities/multi', data={
            'systems': self.systems,
            'entity_type': entity_type,
            'entity': entity
        })
        return response.get('data', {})


__all__ = ['Connect', 'SystemConnector', 'Ontology', 'Credentials', 'Page']

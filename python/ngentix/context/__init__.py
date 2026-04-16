"""
Ngentix Context Namespace - User Context & Long-Term Memory

The context namespace exposes the Context Graph — Ngentix's per-user behavioural 
model that builds over time.
"""

from typing import Dict, Any, Optional
from ..internal import HTTPClient


class Context:
    """Context namespace - User context and long-term memory"""
    
    def __init__(self, http_client: HTTPClient):
        self._http = http_client
    
    def get(self, user_id: str) -> Dict[str, Any]:
        """Read context for a specific user"""
        response = self._http.get(f'/context/users/{user_id}')
        return response.get('data', {})
    
    def query(self, user_id: str, topic: str) -> Dict[str, Any]:
        """Query context for a topic"""
        response = self._http.get(f'/context/users/{user_id}/query', params={'topic': topic})
        return response.get('data', {})
    
    def entity(self, user_id: str, entity_type: str, entity_id: str) -> Dict[str, Any]:
        """Get entity-specific context (what does the user know about this entity?)"""
        response = self._http.get(
            f'/context/users/{user_id}/entities/{entity_type}/{entity_id}'
        )
        return response.get('data', {})
    
    def record(self, user_id: str, event: Dict[str, Any]) -> Dict[str, Any]:
        """Record a user decision — the context system learns from this"""
        response = self._http.post(f'/context/users/{user_id}/events', data=event)
        return response.get('data', {})
    
    def set_preference(self, user_id: str, key: str, value: Any) -> Dict[str, Any]:
        """Record a preference explicitly"""
        response = self._http.post(
            f'/context/users/{user_id}/preferences',
            data={'key': key, 'value': value}
        )
        return response.get('data', {})
    
    def get_preference(self, user_id: str, key: str) -> Any:
        """Get a user preference"""
        response = self._http.get(f'/context/users/{user_id}/preferences/{key}')
        data = response.get('data', {})
        return data.get('value')
    
    def for_prompt(self, user_id: str, topic: Optional[str] = None, 
                   max_tokens: int = 800) -> str:
        """
        Get context formatted for LLM injection.
        
        This is the primary use case for agent developers. Returns relevant user
        context as a structured string suitable for injection into an agent system prompt.
        
        Args:
            user_id: The user ID to get context for
            topic: Optional topic to focus the context retrieval
            max_tokens: Maximum token budget for the context (hard constraint)
        
        Returns:
            Formatted context string for prompt injection
        """
        params = {'max_tokens': max_tokens}
        if topic:
            params['topic'] = topic
        
        response = self._http.get(f'/context/users/{user_id}/prompt', params=params)
        data = response.get('data', {})
        return data.get('context', '')
    
    def delete(self, user_id: str) -> None:
        """Delete all context for a user"""
        self._http.delete(f'/context/users/{user_id}')
    
    def list_preferences(self, user_id: str) -> Dict[str, Any]:
        """List all preferences for a user"""
        response = self._http.get(f'/context/users/{user_id}/preferences')
        return response.get('data', {})


__all__ = ['Context']

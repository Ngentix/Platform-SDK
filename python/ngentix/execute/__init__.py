"""
Ngentix Execute Namespace - PEG Workflow Execution

The execute namespace provides access to the Portable Execution Graph (PEG) engine.
"""

from typing import Dict, Any, Optional, List, Callable
import time
from ..internal import HTTPClient
from ..errors import ExecutionError


class PEGRun:
    """Handle for a PEG workflow execution"""
    
    def __init__(self, run_id: str, peg_id: str, http_client: HTTPClient):
        self.run_id = run_id
        self.peg_id = peg_id
        self._http = http_client
        self._event_handlers: Dict[str, List[Callable]] = {}
    
    def wait(self, timeout: Optional[int] = None) -> 'PEGResult':
        """Wait for the run to complete (blocking)"""
        start_time = time.time()
        
        while True:
            status = self.status()
            
            if status['status'] in ['completed', 'failed', 'partial']:
                return PEGResult(
                    run_id=self.run_id,
                    peg_id=self.peg_id,
                    status=status['status'],
                    outputs=status.get('outputs', {}),
                    proof=status.get('proof', {})
                )
            
            if timeout and (time.time() - start_time) > timeout:
                raise ExecutionError(
                    f"Run {self.run_id} timed out after {timeout}s",
                    peg_id=self.peg_id,
                    run_id=self.run_id
                )
            
            time.sleep(1)
    
    def status(self) -> Dict[str, Any]:
        """Get current run status"""
        response = self._http.get(f'/execute/runs/{self.run_id}')
        return response.get('data', {})
    
    def cancel(self) -> Dict[str, Any]:
        """Cancel the running execution"""
        response = self._http.post(f'/execute/runs/{self.run_id}/cancel')
        return response.get('data', {})
    
    def on(self, event_type: str) -> Callable:
        """Subscribe to run events"""
        def decorator(handler: Callable) -> Callable:
            if event_type not in self._event_handlers:
                self._event_handlers[event_type] = []
            self._event_handlers[event_type].append(handler)
            return handler
        return decorator


class PEGResult:
    """Result of a PEG execution"""
    
    def __init__(self, run_id: str, peg_id: str, status: str, 
                 outputs: Dict[str, Any], proof: Dict[str, Any]):
        self.run_id = run_id
        self.peg_id = peg_id
        self.status = status
        self.outputs = outputs
        self.proof = proof


class PEG:
    """PEG definition"""
    
    def __init__(self, data: Dict[str, Any]):
        self.id = data.get('id')
        self.version = data.get('version')
        self.steps = data.get('steps', [])
        self.connectors = data.get('connectors', [])
        self.schema = data.get('schema', {})
        self.inputs = data.get('inputs', [])
        self.outputs = data.get('outputs', [])


class Execute:
    """Execute namespace - PEG workflow execution"""
    
    def __init__(self, http_client: HTTPClient):
        self._http = http_client
    
    def run(self, peg_id: str, inputs: Dict[str, Any]) -> PEGResult:
        """Run a named PEG workflow (synchronous)"""
        response = self._http.post(f'/execute/pegs/{peg_id}/run', data={'inputs': inputs})
        data = response.get('data', {})
        
        run = PEGRun(
            run_id=data.get('run_id'),
            peg_id=peg_id,
            http_client=self._http
        )
        
        return run.wait()
    
    def run_async(self, peg_id: str, inputs: Dict[str, Any]) -> PEGRun:
        """Run a named PEG workflow (asynchronous) — returns a handle immediately"""
        response = self._http.post(f'/execute/pegs/{peg_id}/run', data={'inputs': inputs})
        data = response.get('data', {})
        
        return PEGRun(
            run_id=data.get('run_id'),
            peg_id=peg_id,
            http_client=self._http
        )
    
    def list(self) -> List[PEG]:
        """List available PEGs"""
        response = self._http.get('/execute/pegs')
        data = response.get('data', {})
        return [PEG(peg_data) for peg_data in data.get('pegs', [])]
    
    def get(self, peg_id: str) -> PEG:
        """Get a specific PEG definition"""
        response = self._http.get(f'/execute/pegs/{peg_id}')
        data = response.get('data', {})
        return PEG(data)
    
    def proof(self, run_id: str) -> Dict[str, Any]:
        """Get the cryptographic proof record for a run"""
        response = self._http.get(f'/execute/runs/{run_id}/proof')
        return response.get('data', {})
    
    def estimate(self, peg_id: str, inputs: Dict[str, Any]) -> Dict[str, Any]:
        """Dry-run estimate — check credit cost before executing"""
        response = self._http.post(f'/execute/pegs/{peg_id}/estimate', data={'inputs': inputs})
        return response.get('data', {})


__all__ = ['Execute', 'PEGRun', 'PEGResult', 'PEG']

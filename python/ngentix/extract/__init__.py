"""
Ngentix Extract Namespace - Document Extraction (Onyx)

The extract namespace exposes Onyx, Ngentix's proprietary document extraction model.
"""

from typing import Dict, Any, Optional, List, Union
from pathlib import Path
from ..internal import HTTPClient
from ..errors import ExtractionError


class ExtractedEntity:
    """An entity extracted from a document"""
    
    def __init__(self, entity_type: str, data: Dict[str, Any], 
                 confidence: Dict[str, float], source: Optional[str] = None):
        self.type = entity_type
        self.data = data
        self.confidence = confidence
        self.source = source


class ExtractionResult:
    """Result of a document extraction"""
    
    def __init__(self, entity: Optional[Dict[str, Any]] = None,
                 entities: Optional[List[ExtractedEntity]] = None,
                 confidence: Optional[Dict[str, float]] = None,
                 raw_text: Optional[str] = None,
                 source: Optional[str] = None):
        self.entity = entity
        self.entities = entities or []
        self.confidence = confidence or {}
        self.raw_text = raw_text
        self.source = source


class BatchExtractionJob:
    """Handle for a batch extraction job"""
    
    def __init__(self, job_id: str, http_client: HTTPClient):
        self.job_id = job_id
        self._http = http_client
    
    def wait(self, timeout: Optional[int] = None) -> List[ExtractionResult]:
        """Wait for batch extraction to complete"""
        import time
        start_time = time.time()
        
        while True:
            status = self.status()
            
            if status['status'] == 'completed':
                return [
                    ExtractionResult(
                        entity=result.get('entity'),
                        confidence=result.get('confidence', {}),
                        raw_text=result.get('raw_text'),
                        source=result.get('source')
                    )
                    for result in status.get('results', [])
                ]
            
            if status['status'] == 'failed':
                raise ExtractionError(
                    f"Batch extraction job {self.job_id} failed",
                    code='BATCH_FAILED'
                )
            
            if timeout and (time.time() - start_time) > timeout:
                raise ExtractionError(
                    f"Batch extraction job {self.job_id} timed out",
                    code='TIMEOUT'
                )
            
            time.sleep(1)
    
    def status(self) -> Dict[str, Any]:
        """Get batch job status"""
        response = self._http.get(f'/extract/batch/{self.job_id}')
        return response.get('data', {})


class Extract:
    """Extract namespace - Document extraction via Onyx"""
    
    def __init__(self, http_client: HTTPClient):
        self._http = http_client
    
    def document(self, source: Union[str, Path, bytes], entity_type: str,
                 confidence_threshold: float = 0.95) -> ExtractionResult:
        """
        Extract entities from a document.
        
        Args:
            source: File path, URL, or bytes
            entity_type: Target ontology entity type
            confidence_threshold: Minimum confidence to include a field
        
        Returns:
            ExtractionResult with normalized entity
        """
        # Multipart data must be string-keyed for httpx
        form_data = {
            'entity_type': entity_type,
            'confidence_threshold': str(confidence_threshold),
        }

        # Prepare the request based on source type
        if isinstance(source, bytes):
            # Upload raw bytes
            files = {'file': ('upload.bin', source)}
            response = self._http.post('/extract/document', data=form_data, files=files)
        elif isinstance(source, (str, Path)) and str(source).startswith(('http://', 'https://')):
            # URL — send as JSON; no multipart
            response = self._http.post('/extract/document', data={
                'url': str(source),
                'entity_type': entity_type,
                'confidence_threshold': confidence_threshold,
            })
        else:
            # File path
            path = Path(source)
            with path.open('rb') as f:
                files = {'file': (path.name, f.read())}
            response = self._http.post('/extract/document', data=form_data, files=files)
        
        data = response.get('data', {})
        return ExtractionResult(
            entity=data.get('entity'),
            confidence=data.get('confidence', {}),
            raw_text=data.get('raw_text'),
            source=str(source)
        )
    
    def email(self, email_id: str, extract_attachments: bool = True) -> ExtractionResult:
        """
        Extract from email — handles both body and attachments.
        
        Args:
            email_id: Email ID from connected mail system
            extract_attachments: Whether to extract from attachments
        
        Returns:
            ExtractionResult with entities found across body and all attachments
        """
        response = self._http.post('/extract/email', data={
            'email_id': email_id,
            'extract_attachments': extract_attachments
        })
        
        data = response.get('data', {})
        entities = [
            ExtractedEntity(
                entity_type=e.get('type'),
                data=e.get('data', {}),
                confidence=e.get('confidence', {}),
                source=e.get('source')
            )
            for e in data.get('entities', [])
        ]
        
        return ExtractionResult(entities=entities, source=email_id)
    
    def batch(self, sources: List[Union[str, Path]], entity_type: str,
              confidence_threshold: float = 0.95) -> BatchExtractionJob:
        """Process a batch of documents asynchronously"""
        response = self._http.post('/extract/batch', data={
            'sources': [str(s) for s in sources],
            'entity_type': entity_type,
            'confidence_threshold': confidence_threshold
        })
        
        data = response.get('data', {})
        return BatchExtractionJob(data.get('job_id'), self._http)


__all__ = ['Extract', 'ExtractionResult', 'ExtractedEntity', 'BatchExtractionJob']

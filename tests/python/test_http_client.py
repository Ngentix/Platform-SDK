"""
Tests for the Ngentix SDK HTTP client: versioning, error mapping, retries, timeouts.
Uses httpx.MockTransport to inject deterministic responses without any real network.
"""

from typing import Callable, List

import httpx
import pytest

from ngentix.internal import Config, HTTPClient
from ngentix.errors import (
    ConnectorError,
    CredentialError,
    ExecutionError,
    ExtractionError,
    NetworkError,
    NgentixError,
    OntologyError,
    RateLimitError,
    TimeoutError as NgxTimeoutError,
    ValidationError,
)


def _make_client(handler: Callable[[httpx.Request], httpx.Response], **cfg_kwargs) -> HTTPClient:
    kwargs = {'api_key': 'ngx_test', 'max_retries': 0}
    kwargs.update(cfg_kwargs)
    return HTTPClient(Config(**kwargs), transport=httpx.MockTransport(handler))


class TestApiVersioning:
    def test_prepends_default_v1(self):
        seen = {}

        def handler(request):
            seen['path'] = request.url.path
            return httpx.Response(200, json={'data': {}})

        with _make_client(handler) as client:
            client.get('/ontology')

        assert seen['path'] == '/v1/ontology'

    def test_custom_api_version(self):
        seen = {}

        def handler(request):
            seen['path'] = request.url.path
            return httpx.Response(200, json={'data': {}})

        with _make_client(handler, api_version='v2') as client:
            client.get('/ontology')

        assert seen['path'] == '/v2/ontology'

    def test_does_not_double_prefix(self):
        seen = {}

        def handler(request):
            seen['path'] = request.url.path
            return httpx.Response(200, json={'data': {}})

        with _make_client(handler) as client:
            client.get('/v1/already')

        assert seen['path'] == '/v1/already'


class TestAuthAndHeaders:
    def test_attaches_bearer_token_and_user_agent(self):
        seen = {}

        def handler(request):
            seen['auth'] = request.headers.get('Authorization')
            seen['ua'] = request.headers.get('User-Agent')
            return httpx.Response(200, json={'data': {}})

        with _make_client(handler, api_key='ngx_abc') as client:
            client.get('/health')

        assert seen['auth'] == 'Bearer ngx_abc'
        assert seen['ua'].startswith('ngentix-python-sdk/')


class TestResponseParsing:
    def test_returns_body_when_has_data_key(self):
        def handler(request):
            return httpx.Response(200, json={'data': {'x': 1}})

        with _make_client(handler) as client:
            resp = client.get('/x')

        assert resp == {'data': {'x': 1}}

    def test_wraps_body_without_data_key(self):
        def handler(request):
            return httpx.Response(200, json={'x': 1})

        with _make_client(handler) as client:
            resp = client.get('/x')

        assert resp == {'status': 'success', 'data': {'x': 1}}

    def test_204_returns_empty_data(self):
        def handler(request):
            return httpx.Response(204)

        with _make_client(handler) as client:
            resp = client.delete('/x')

        assert resp == {'status': 'success', 'data': {}}


class TestErrorMappingByBodyType:
    @pytest.mark.parametrize('err_type,exc_cls', [
        ('connector_error', ConnectorError),
        ('ontology_error', OntologyError),
        ('credential_error', CredentialError),
        ('execution_error', ExecutionError),
        ('extraction_error', ExtractionError),
        ('rate_limit_error', RateLimitError),
        ('validation_error', ValidationError),
    ])
    def test_typed_from_body(self, err_type, exc_cls):
        def handler(request):
            return httpx.Response(500, json={
                'error': {'type': err_type, 'message': f'{err_type} msg', 'code': 'C1'},
            })

        with _make_client(handler) as client:
            with pytest.raises(exc_cls) as excinfo:
                client.get('/x')

        assert excinfo.value.code == 'C1'

    def test_connector_error_carries_system(self):
        def handler(request):
            return httpx.Response(500, json={
                'error': {
                    'type': 'connector_error',
                    'message': 'down',
                    'details': {'system': 'quickbooks'},
                },
            })

        with _make_client(handler) as client:
            with pytest.raises(ConnectorError) as excinfo:
                client.get('/x')

        assert excinfo.value.system == 'quickbooks'

    def test_rate_limit_error_carries_retry_after(self):
        def handler(request):
            return httpx.Response(
                429,
                headers={'Retry-After': '5'},
                json={'error': {'type': 'rate_limit_error', 'message': 'slow'}},
            )

        with _make_client(handler) as client:
            with pytest.raises(RateLimitError) as excinfo:
                client.get('/x')

        assert excinfo.value.retry_after == 5


class TestErrorMappingByStatus:
    def test_400_validation(self):
        def handler(request):
            return httpx.Response(400, json={'message': 'bad', 'details': {'field': 'amount'}})

        with _make_client(handler) as client:
            with pytest.raises(ValidationError) as excinfo:
                client.post('/x', data={})

        assert excinfo.value.field == 'amount'

    def test_422_validation(self):
        def handler(request):
            return httpx.Response(422, json={'message': 'unprocessable'})

        with _make_client(handler) as client:
            with pytest.raises(ValidationError):
                client.post('/x', data={})

    def test_401_credential(self):
        def handler(request):
            return httpx.Response(401, json={'message': 'auth required'})

        with _make_client(handler) as client:
            with pytest.raises(CredentialError):
                client.get('/x')

    def test_403_credential(self):
        def handler(request):
            return httpx.Response(403, json={'message': 'forbidden'})

        with _make_client(handler) as client:
            with pytest.raises(CredentialError):
                client.get('/x')

    def test_408_timeout(self):
        def handler(request):
            return httpx.Response(408, json={'message': 'slow client'})

        with _make_client(handler) as client:
            with pytest.raises(NgxTimeoutError):
                client.get('/x')

    def test_429_rate_limit_with_retry_after(self):
        def handler(request):
            return httpx.Response(
                429, headers={'Retry-After': '3'}, json={'message': 'slow down'},
            )

        with _make_client(handler) as client:
            with pytest.raises(RateLimitError) as excinfo:
                client.get('/x')

        assert excinfo.value.retry_after == 3

    def test_5xx_network(self):
        def handler(request):
            return httpx.Response(500, json={'message': 'boom'})

        with _make_client(handler) as client:
            with pytest.raises(NetworkError):
                client.get('/x')

    def test_unknown_4xx_ngentix_error(self):
        def handler(request):
            return httpx.Response(418, json={'message': "I'm a teapot"})

        with _make_client(handler) as client:
            with pytest.raises(NgentixError):
                client.get('/x')



class TestRetries:
    def test_retry_on_503_then_success(self, monkeypatch):
        monkeypatch.setattr('ngentix.internal.time.sleep', lambda _s: None)
        calls: List[int] = []

        def handler(request):
            calls.append(1)
            if len(calls) < 3:
                return httpx.Response(503)
            return httpx.Response(200, json={'data': {'ok': True}})

        with _make_client(handler, max_retries=3) as client:
            resp = client.get('/health')

        assert resp['data'] == {'ok': True}
        assert len(calls) == 3

    def test_retry_on_502(self, monkeypatch):
        monkeypatch.setattr('ngentix.internal.time.sleep', lambda _s: None)
        calls: List[int] = []

        def handler(request):
            calls.append(1)
            if len(calls) < 2:
                return httpx.Response(502)
            return httpx.Response(200, json={'data': {}})

        with _make_client(handler, max_retries=2) as client:
            client.get('/x')

        assert len(calls) == 2

    def test_retry_exhausted_raises_on_final_status(self, monkeypatch):
        monkeypatch.setattr('ngentix.internal.time.sleep', lambda _s: None)

        def handler(request):
            return httpx.Response(503, json={'message': 'still down'})

        with _make_client(handler, max_retries=2) as client:
            with pytest.raises(NetworkError):
                client.get('/x')

    def test_network_error_retried_then_raised(self, monkeypatch):
        monkeypatch.setattr('ngentix.internal.time.sleep', lambda _s: None)
        calls: List[int] = []

        def handler(request):
            calls.append(1)
            raise httpx.ConnectError('boom')

        with _make_client(handler, max_retries=2) as client:
            with pytest.raises(NetworkError):
                client.get('/x')

        assert len(calls) == 3  # initial + 2 retries

    def test_non_retryable_4xx_not_retried(self, monkeypatch):
        monkeypatch.setattr('ngentix.internal.time.sleep', lambda _s: None)
        calls: List[int] = []

        def handler(request):
            calls.append(1)
            return httpx.Response(400, json={'message': 'bad'})

        with _make_client(handler, max_retries=3) as client:
            with pytest.raises(ValidationError):
                client.post('/x', data={})

        assert len(calls) == 1


class TestTimeout:
    def test_timeout_raises_timeout_error(self, monkeypatch):
        monkeypatch.setattr('ngentix.internal.time.sleep', lambda _s: None)

        def handler(request):
            raise httpx.ReadTimeout('slow', request=request)

        with _make_client(handler, max_retries=0) as client:
            with pytest.raises(NgxTimeoutError):
                client.get('/x')


class TestRequestBody:
    def test_post_sends_json_body(self):
        seen = {}

        def handler(request):
            seen['content_type'] = request.headers.get('Content-Type')
            seen['body'] = request.content
            return httpx.Response(200, json={'data': {}})

        with _make_client(handler) as client:
            client.post('/entities', data={'name': 'acme'})

        assert 'application/json' in seen['content_type']
        assert b'"name"' in seen['body']
        assert b'"acme"' in seen['body']

    def test_get_sends_params_as_querystring(self):
        seen = {}

        def handler(request):
            seen['query'] = dict(request.url.params)
            return httpx.Response(200, json={'data': {}})

        with _make_client(handler) as client:
            client.get('/x', params={'page': 2, 'page_size': 50})

        assert seen['query'] == {'page': '2', 'page_size': '50'}

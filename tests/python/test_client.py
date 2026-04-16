"""
Tests for the Ngentix Platform SDK Client
"""

import pytest
from ngentix import Client
from ngentix.errors import CredentialError


class TestClientInitialization:
    """Test client initialization and configuration"""

    def test_client_requires_api_key(self):
        """Client should raise error if API key is not provided"""
        with pytest.raises(CredentialError, match="API key is required"):
            Client(api_key='')

    def test_client_validates_api_key_format(self):
        """Client should validate API key format"""
        with pytest.raises(CredentialError, match="Invalid API key format"):
            Client(api_key='invalid_key')

    def test_client_accepts_valid_api_key(self):
        """Client should accept valid API key"""
        client = Client(api_key='ngx_test_key_12345')
        assert client is not None

    def test_client_has_all_namespaces(self):
        """Client should expose all four namespaces"""
        client = Client(api_key='ngx_test_key')
        
        assert hasattr(client, 'connect')
        assert hasattr(client, 'context')
        assert hasattr(client, 'execute')
        assert hasattr(client, 'extract')

    def test_client_uses_default_base_url(self):
        """Client should use default base URL if not provided"""
        client = Client(api_key='ngx_test_key')
        assert client._config.base_url == 'https://api.ngentix.ai'

    def test_client_accepts_custom_base_url(self):
        """Client should accept custom base URL"""
        client = Client(api_key='ngx_test_key', base_url='https://custom.api.ngentix.ai')
        assert client._config.base_url == 'https://custom.api.ngentix.ai'

    def test_client_accepts_custom_timeout(self):
        """Client should accept custom timeout"""
        client = Client(api_key='ngx_test_key', timeout=60)
        assert client._config.timeout == 60


class TestConnectNamespace:
    """Test connect namespace functionality"""

    def test_connect_has_ontology(self):
        """Connect namespace should have ontology attribute"""
        client = Client(api_key='ngx_test_key')
        assert hasattr(client.connect, 'ontology')

    def test_connect_has_credentials(self):
        """Connect namespace should have credentials attribute"""
        client = Client(api_key='ngx_test_key')
        assert hasattr(client.connect, 'credentials')


class TestContextNamespace:
    """Test context namespace functionality"""

    def test_context_has_get_method(self):
        """Context namespace should have get method"""
        client = Client(api_key='ngx_test_key')
        assert hasattr(client.context, 'get')

    def test_context_has_for_prompt_method(self):
        """Context namespace should have for_prompt method"""
        client = Client(api_key='ngx_test_key')
        assert hasattr(client.context, 'for_prompt')


class TestExecuteNamespace:
    """Test execute namespace functionality"""

    def test_execute_has_run_method(self):
        """Execute namespace should have run method"""
        client = Client(api_key='ngx_test_key')
        assert hasattr(client.execute, 'run')

    def test_execute_has_run_async_method(self):
        """Execute namespace should have run_async method"""
        client = Client(api_key='ngx_test_key')
        assert hasattr(client.execute, 'run_async')


class TestExtractNamespace:
    """Test extract namespace functionality"""

    def test_extract_has_document_method(self):
        """Extract namespace should have document method"""
        client = Client(api_key='ngx_test_key')
        assert hasattr(client.extract, 'document')

    def test_extract_has_email_method(self):
        """Extract namespace should have email method"""
        client = Client(api_key='ngx_test_key')
        assert hasattr(client.extract, 'email')


if __name__ == '__main__':
    pytest.main([__file__, '-v'])

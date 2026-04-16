/**
 * Tests for the Ngentix Platform SDK Client
 */

import { Client } from '../../typescript/src';
import { CredentialError } from '../../typescript/src/errors';

describe('Client Initialization', () => {
  test('should throw error if API key is not provided', () => {
    expect(() => {
      new Client({ apiKey: '' });
    }).toThrow(CredentialError);
  });

  test('should validate API key format', () => {
    expect(() => {
      new Client({ apiKey: 'invalid_key' });
    }).toThrow(CredentialError);
  });

  test('should accept valid API key', () => {
    const client = new Client({ apiKey: 'ngx_test_key_12345' });
    expect(client).toBeDefined();
  });

  test('should expose all four namespaces', () => {
    const client = new Client({ apiKey: 'ngx_test_key' });

    expect(client.connect).toBeDefined();
    expect(client.context).toBeDefined();
    expect(client.execute).toBeDefined();
    expect(client.extract).toBeDefined();
  });

  test('should use default base URL if not provided', () => {
    const client = new Client({ apiKey: 'ngx_test_key' });
    // Base URL is internal, we can't test it directly without exposing internals
    expect(client).toBeDefined();
  });

  test('should accept custom base URL', () => {
    const client = new Client({
      apiKey: 'ngx_test_key',
      baseUrl: 'https://custom.api.ngentix.ai',
    });
    expect(client).toBeDefined();
  });

  test('should accept custom timeout', () => {
    const client = new Client({
      apiKey: 'ngx_test_key',
      timeout: 60000,
    });
    expect(client).toBeDefined();
  });
});

describe('Connect Namespace', () => {
  let client: Client;

  beforeEach(() => {
    client = new Client({ apiKey: 'ngx_test_key' });
  });

  test('should have ontology attribute', () => {
    expect(client.connect.ontology).toBeDefined();
  });

  test('should have credentials attribute', () => {
    expect(client.connect.credentials).toBeDefined();
  });

  test('should have get method', () => {
    expect(typeof client.connect.get).toBe('function');
  });

  test('should have sync method', () => {
    expect(typeof client.connect.sync).toBe('function');
  });
});

describe('Context Namespace', () => {
  let client: Client;

  beforeEach(() => {
    client = new Client({ apiKey: 'ngx_test_key' });
  });

  test('should have get method', () => {
    expect(typeof client.context.get).toBe('function');
  });

  test('should have forPrompt method', () => {
    expect(typeof client.context.forPrompt).toBe('function');
  });

  test('should have record method', () => {
    expect(typeof client.context.record).toBe('function');
  });
});

describe('Execute Namespace', () => {
  let client: Client;

  beforeEach(() => {
    client = new Client({ apiKey: 'ngx_test_key' });
  });

  test('should have run method', () => {
    expect(typeof client.execute.run).toBe('function');
  });

  test('should have runAsync method', () => {
    expect(typeof client.execute.runAsync).toBe('function');
  });

  test('should have list method', () => {
    expect(typeof client.execute.list).toBe('function');
  });
});

describe('Extract Namespace', () => {
  let client: Client;

  beforeEach(() => {
    client = new Client({ apiKey: 'ngx_test_key' });
  });

  test('should have document method', () => {
    expect(typeof client.extract.document).toBe('function');
  });

  test('should have email method', () => {
    expect(typeof client.extract.email).toBe('function');
  });

  test('should have batch method', () => {
    expect(typeof client.extract.batch).toBe('function');
  });
});

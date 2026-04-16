/**
 * Tests for the Ngentix SDK HTTP client: versioning, error mapping, retries, timeouts.
 * Uses the fetchImpl injection hook to inject deterministic responses without any real network.
 */

import { HTTPClient, createConfig } from '../../typescript/src/internal';
import {
  ConnectorError,
  CredentialError,
  ExecutionError,
  ExtractionError,
  NetworkError,
  NgentixError,
  OntologyError,
  RateLimitError,
  TimeoutError,
  ValidationError,
} from '../../typescript/src/errors';

type FetchCall = { url: string; init: RequestInit };

interface MockOptions {
  responses?: Array<() => Response>;
  onCall?: (call: FetchCall) => void;
}

function jsonResponse(status: number, body: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  });
}

function makeFetch(opts: MockOptions): { fetchImpl: any; calls: FetchCall[] } {
  const calls: FetchCall[] = [];
  const queue = [...(opts.responses ?? [])];
  const fetchImpl = jest.fn(async (input: any, init: any) => {
    const call: FetchCall = { url: String(input), init: init ?? {} };
    calls.push(call);
    opts.onCall?.(call);
    const next = queue.shift();
    if (!next) {
      throw new Error(`No mock response queued for call #${calls.length} to ${call.url}`);
    }
    return next();
  });
  return { fetchImpl, calls };
}

function makeClient(opts: MockOptions, overrides: Partial<Parameters<typeof createConfig>[0]> = {}): {
  client: HTTPClient;
  calls: FetchCall[];
} {
  const { fetchImpl, calls } = makeFetch(opts);
  const config = createConfig({
    apiKey: 'ngx_test',
    maxRetries: 0,
    timeout: 30000,
    fetchImpl,
    ...overrides,
  });
  return { client: new HTTPClient(config), calls };
}

describe('API versioning', () => {
  test('prepends default v1', async () => {
    const { client, calls } = makeClient({
      responses: [() => jsonResponse(200, { data: {} })],
    });
    await client.get('/ontology');
    expect(new URL(calls[0].url).pathname).toBe('/v1/ontology');
  });

  test('uses custom apiVersion', async () => {
    const { client, calls } = makeClient(
      { responses: [() => jsonResponse(200, { data: {} })] },
      { apiVersion: 'v2' }
    );
    await client.get('/ontology');
    expect(new URL(calls[0].url).pathname).toBe('/v2/ontology');
  });

  test('does not double-prefix already-versioned paths', async () => {
    const { client, calls } = makeClient({
      responses: [() => jsonResponse(200, { data: {} })],
    });
    await client.get('/v1/already');
    expect(new URL(calls[0].url).pathname).toBe('/v1/already');
  });
});

describe('Auth and headers', () => {
  test('attaches bearer token and user agent', async () => {
    const { client, calls } = makeClient(
      { responses: [() => jsonResponse(200, { data: {} })] },
      { apiKey: 'ngx_abc' }
    );
    await client.get('/health');
    const headers = calls[0].init.headers as Record<string, string>;
    expect(headers['Authorization']).toBe('Bearer ngx_abc');
    expect(headers['User-Agent']).toMatch(/^ngentix-typescript-sdk\//);
  });
});

describe('Response parsing', () => {
  test('returns body when it has a data key', async () => {
    const { client } = makeClient({
      responses: [() => jsonResponse(200, { data: { x: 1 } })],
    });
    const resp = await client.get('/x');
    expect(resp).toEqual({ data: { x: 1 } });
  });

  test('wraps body without a data key', async () => {
    const { client } = makeClient({
      responses: [() => jsonResponse(200, { x: 1 })],
    });
    const resp = await client.get('/x');
    expect(resp).toEqual({ status: 'success', data: { x: 1 } });
  });

  test('204 returns empty data', async () => {
    const { client } = makeClient({
      responses: [() => new Response(null, { status: 204 })],
    });
    const resp = await client.delete('/x');
    expect(resp).toEqual({ status: 'success', data: {} });
  });
});


describe('Error mapping by body type', () => {
  const cases: Array<[string, new (...args: any[]) => Error]> = [
    ['connector_error', ConnectorError],
    ['ontology_error', OntologyError],
    ['credential_error', CredentialError],
    ['execution_error', ExecutionError],
    ['extraction_error', ExtractionError],
    ['rate_limit_error', RateLimitError],
    ['validation_error', ValidationError],
  ];

  test.each(cases)('typed from body: %s', async (errType, ExcCls) => {
    const { client } = makeClient({
      responses: [
        () =>
          jsonResponse(500, {
            error: { type: errType, message: `${errType} msg`, code: 'C1' },
          }),
      ],
    });
    await expect(client.get('/x')).rejects.toBeInstanceOf(ExcCls);
  });

  test('connector error carries system', async () => {
    const { client } = makeClient({
      responses: [
        () =>
          jsonResponse(500, {
            error: {
              type: 'connector_error',
              message: 'down',
              details: { system: 'quickbooks' },
            },
          }),
      ],
    });
    await expect(client.get('/x')).rejects.toMatchObject({
      name: 'ConnectorError',
      system: 'quickbooks',
    });
  });

  test('rate-limit error carries Retry-After', async () => {
    const { client } = makeClient({
      responses: [
        () =>
          jsonResponse(
            429,
            { error: { type: 'rate_limit_error', message: 'slow' } },
            { 'Retry-After': '5' }
          ),
      ],
    });
    await expect(client.get('/x')).rejects.toMatchObject({
      name: 'RateLimitError',
      retryAfter: 5,
    });
  });
});

describe('Error mapping by status', () => {
  test('400 maps to ValidationError', async () => {
    const { client } = makeClient({
      responses: [() => jsonResponse(400, { message: 'bad', details: { field: 'amount' } })],
    });
    await expect(client.post('/x', {})).rejects.toMatchObject({
      name: 'ValidationError',
      field: 'amount',
    });
  });

  test('422 maps to ValidationError', async () => {
    const { client } = makeClient({
      responses: [() => jsonResponse(422, { message: 'unprocessable' })],
    });
    await expect(client.post('/x', {})).rejects.toBeInstanceOf(ValidationError);
  });

  test('401 maps to CredentialError', async () => {
    const { client } = makeClient({
      responses: [() => jsonResponse(401, { message: 'auth required' })],
    });
    await expect(client.get('/x')).rejects.toBeInstanceOf(CredentialError);
  });

  test('403 maps to CredentialError', async () => {
    const { client } = makeClient({
      responses: [() => jsonResponse(403, { message: 'forbidden' })],
    });
    await expect(client.get('/x')).rejects.toBeInstanceOf(CredentialError);
  });

  test('408 maps to TimeoutError', async () => {
    const { client } = makeClient({
      responses: [() => jsonResponse(408, { message: 'slow client' })],
    });
    await expect(client.get('/x')).rejects.toBeInstanceOf(TimeoutError);
  });

  test('429 maps to RateLimitError with Retry-After', async () => {
    const { client } = makeClient({
      responses: [() => jsonResponse(429, { message: 'slow down' }, { 'Retry-After': '3' })],
    });
    await expect(client.get('/x')).rejects.toMatchObject({
      name: 'RateLimitError',
      retryAfter: 3,
    });
  });

  test('5xx maps to NetworkError', async () => {
    const { client } = makeClient({
      responses: [() => jsonResponse(500, { message: 'boom' })],
    });
    await expect(client.get('/x')).rejects.toBeInstanceOf(NetworkError);
  });

  test('unknown 4xx maps to NgentixError', async () => {
    const { client } = makeClient({
      responses: [() => jsonResponse(418, { message: "I'm a teapot" })],
    });
    await expect(client.get('/x')).rejects.toBeInstanceOf(NgentixError);
  });
});


describe('Retries', () => {
  let setTimeoutSpy: jest.SpyInstance;

  beforeEach(() => {
    setTimeoutSpy = jest.spyOn(global, 'setTimeout').mockImplementation(((cb: any) => {
      cb();
      return 0 as any;
    }) as any);
  });

  afterEach(() => {
    setTimeoutSpy.mockRestore();
  });

  test('retries on 503 then succeeds', async () => {
    const { client, calls } = makeClient(
      {
        responses: [
          () => jsonResponse(503, {}),
          () => jsonResponse(503, {}),
          () => jsonResponse(200, { data: { ok: true } }),
        ],
      },
      { maxRetries: 3 }
    );
    const resp = await client.get('/health');
    expect(resp.data).toEqual({ ok: true });
    expect(calls).toHaveLength(3);
  });

  test('retries on 502', async () => {
    const { client, calls } = makeClient(
      {
        responses: [() => jsonResponse(502, {}), () => jsonResponse(200, { data: {} })],
      },
      { maxRetries: 2 }
    );
    await client.get('/x');
    expect(calls).toHaveLength(2);
  });

  test('exhausted retries raises on final status', async () => {
    const { client } = makeClient(
      {
        responses: [
          () => jsonResponse(503, { message: 'still down' }),
          () => jsonResponse(503, { message: 'still down' }),
          () => jsonResponse(503, { message: 'still down' }),
        ],
      },
      { maxRetries: 2 }
    );
    await expect(client.get('/x')).rejects.toBeInstanceOf(NetworkError);
  });

  test('network error retried then raised', async () => {
    const failing = () => {
      throw new Error('boom');
    };
    const { client, calls } = makeClient(
      { responses: [failing, failing, failing] },
      { maxRetries: 2 }
    );
    await expect(client.get('/x')).rejects.toBeInstanceOf(NetworkError);
    expect(calls).toHaveLength(3);
  });

  test('non-retryable 4xx not retried', async () => {
    const { client, calls } = makeClient(
      { responses: [() => jsonResponse(400, { message: 'bad' })] },
      { maxRetries: 3 }
    );
    await expect(client.post('/x', {})).rejects.toBeInstanceOf(ValidationError);
    expect(calls).toHaveLength(1);
  });

  test('honors Retry-After on 429', async () => {
    const { client, calls } = makeClient(
      {
        responses: [
          () => jsonResponse(429, {}, { 'Retry-After': '2' }),
          () => jsonResponse(200, { data: {} }),
        ],
      },
      { maxRetries: 1 }
    );
    await client.get('/x');
    expect(calls).toHaveLength(2);
  });
});

describe('Timeout', () => {
  test('AbortError is mapped to TimeoutError', async () => {
    const fetchImpl = jest.fn(async () => {
      const err: any = new Error('aborted');
      err.name = 'AbortError';
      throw err;
    });
    const config = createConfig({
      apiKey: 'ngx_test',
      maxRetries: 0,
      timeout: 5,
      fetchImpl: fetchImpl as any,
    });
    const client = new HTTPClient(config);
    await expect(client.get('/x')).rejects.toBeInstanceOf(TimeoutError);
  });
});

describe('Request body', () => {
  test('POST sends JSON body and Content-Type', async () => {
    const { client, calls } = makeClient({
      responses: [() => jsonResponse(200, { data: {} })],
    });
    await client.post('/entities', { name: 'acme' });
    const init = calls[0].init;
    const headers = init.headers as Record<string, string>;
    expect(headers['Content-Type']).toBe('application/json');
    expect(init.body).toBe(JSON.stringify({ name: 'acme' }));
  });

  test('GET sends params as query string', async () => {
    const { client, calls } = makeClient({
      responses: [() => jsonResponse(200, { data: {} })],
    });
    await client.get('/x', { page: 2, page_size: 50 });
    const url = new URL(calls[0].url);
    expect(url.searchParams.get('page')).toBe('2');
    expect(url.searchParams.get('page_size')).toBe('50');
  });
});

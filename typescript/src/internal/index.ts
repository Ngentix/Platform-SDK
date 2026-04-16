/**
 * Internal utilities and shared functionality for the Ngentix SDK.
 * Not part of the public API.
 */

import fetch from 'cross-fetch';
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
} from '../errors';

const SDK_VERSION = '1.0.0';
const DEFAULT_BASE_URL = 'https://api.ngentix.ai';
const DEFAULT_API_VERSION = 'v1';
const RETRYABLE_STATUS_CODES = new Set<number>([408, 429, 502, 503, 504]);

export interface Config {
  apiKey: string;
  baseUrl: string;
  apiVersion: string;
  timeout: number;
  maxRetries: number;
  operationHandler?: (event: OperationEvent) => void;
  fetchImpl?: typeof fetch;
}

export interface OperationEvent {
  operation: string;
  durationMs: number;
  creditsUsed: number;
  success: boolean;
}

export interface RequestOptions {
  method: string;
  path: string;
  data?: any;
  params?: Record<string, any>;
  headers?: Record<string, string>;
  body?: BodyInit;
}

export interface APIResponse {
  status: string;
  data: any;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function computeBackoffMs(attempt: number, retryAfterSeconds: number | null): number {
  if (retryAfterSeconds !== null) {
    return Math.max(0, retryAfterSeconds) * 1000;
  }
  const baseMs = Math.min(500 * Math.pow(2, attempt), 10000);
  return baseMs + Math.random() * (baseMs * 0.25);
}

function parseRetryAfter(value: string | null): number | null {
  if (!value) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

async function parseErrorBody(response: Response): Promise<{
  message: string;
  code?: string;
  type?: string;
  details: Record<string, any>;
}> {
  let body: any = null;
  try {
    body = await response.json();
  } catch {
    body = null;
  }

  if (body && typeof body === 'object') {
    const err = body.error;
    if (err && typeof err === 'object') {
      return {
        message: String(err.message ?? `HTTP ${response.status}`),
        code: err.code,
        type: err.type,
        details: err.details ?? {},
      };
    }
    if ('message' in body) {
      return {
        message: String(body.message),
        code: body.code,
        type: body.type,
        details: body.details ?? {},
      };
    }
  }

  return {
    message: `HTTP ${response.status}: ${response.statusText || 'error'}`,
    details: {},
  };
}

async function raiseForResponse(response: Response): Promise<never> {
  const { message, code, type, details } = await parseErrorBody(response);
  const status = response.status;

  switch (type) {
    case 'connector_error':
      throw new ConnectorError(message, details.system, code, details);
    case 'ontology_error':
      throw new OntologyError(message, details.entity_type, code, details);
    case 'credential_error':
      throw new CredentialError(message, details.system, code, details);
    case 'execution_error':
      throw new ExecutionError(message, details.peg_id, details.run_id, code, details);
    case 'extraction_error':
      throw new ExtractionError(message, details.source, code, details);
    case 'rate_limit_error': {
      const retryAfter = parseRetryAfter(response.headers.get('Retry-After'));
      throw new RateLimitError(message, retryAfter ?? undefined, code, details);
    }
    case 'validation_error':
      throw new ValidationError(message, details.field, code, details);
  }

  if (status === 400 || status === 422) {
    throw new ValidationError(message, details.field, code, details);
  }
  if (status === 401 || status === 403) {
    throw new CredentialError(message, details.system, code, details);
  }
  if (status === 408) {
    throw new TimeoutError(message, code, details);
  }
  if (status === 429) {
    const retryAfter = parseRetryAfter(response.headers.get('Retry-After'));
    throw new RateLimitError(message, retryAfter ?? undefined, code, details);
  }
  if (status >= 500 && status < 600) {
    throw new NetworkError(message, code, details);
  }
  throw new NgentixError(message, code, details);
}

/**
 * Internal HTTP client for making API requests against the Ngentix platform.
 */
export class HTTPClient {
  private config: Config;
  private fetchImpl: typeof fetch;

  constructor(config: Config) {
    this.config = config;
    this.fetchImpl = config.fetchImpl ?? fetch;
  }

  private buildPath(path: string): string {
    let normalized = path.startsWith('/') ? path : `/${path}`;
    const version = this.config.apiVersion;
    if (version && !normalized.startsWith(`/${version}/`) && normalized !== `/${version}`) {
      normalized = `/${version}${normalized}`;
    }
    return normalized;
  }

  private buildUrl(path: string, params?: Record<string, any>): string {
    const base = this.config.baseUrl.replace(/\/$/, '');
    let url = `${base}${this.buildPath(path)}`;
    if (params && Object.keys(params).length > 0) {
      const search = new URLSearchParams();
      for (const [key, value] of Object.entries(params)) {
        if (value === undefined || value === null) continue;
        if (typeof value === 'object') {
          search.append(key, JSON.stringify(value));
        } else {
          search.append(key, String(value));
        }
      }
      const qs = search.toString();
      if (qs) url += `?${qs}`;
    }
    return url;
  }

  async request(options: RequestOptions): Promise<APIResponse> {
    const { method, path, data, params, headers = {}, body } = options;

    const requestHeaders: Record<string, string> = {
      Authorization: `Bearer ${this.config.apiKey}`,
      'User-Agent': `ngentix-typescript-sdk/${SDK_VERSION}`,
      Accept: 'application/json',
      ...headers,
    };

    let requestBody: BodyInit | undefined = body;
    if (requestBody === undefined && data !== undefined) {
      requestBody = JSON.stringify(data);
      if (!requestHeaders['Content-Type']) {
        requestHeaders['Content-Type'] = 'application/json';
      }
    }

    const url = this.buildUrl(path, params);
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.config.maxRetries; attempt++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.config.timeout);

      let response: Response;
      try {
        response = await this.fetchImpl(url, {
          method,
          headers: requestHeaders,
          body: requestBody,
          signal: controller.signal,
        });
      } catch (err) {
        clearTimeout(timer);
        lastError = err;
        const isAbort = (err as any)?.name === 'AbortError';
        if (attempt >= this.config.maxRetries) {
          if (isAbort) {
            throw new TimeoutError(
              `Request to ${path} timed out after ${this.config.timeout}ms`
            );
          }
          throw new NetworkError(`Network error contacting ${path}: ${(err as Error).message}`);
        }
        await sleep(computeBackoffMs(attempt, null));
        continue;
      }
      clearTimeout(timer);

      if (
        RETRYABLE_STATUS_CODES.has(response.status) &&
        attempt < this.config.maxRetries
      ) {
        const retryAfter = parseRetryAfter(response.headers.get('Retry-After'));
        await sleep(computeBackoffMs(attempt, retryAfter));
        continue;
      }

      if (response.status >= 400) {
        await raiseForResponse(response);
      }

      if (response.status === 204) {
        return { status: 'success', data: {} };
      }

      let parsed: any;
      try {
        const text = await response.text();
        parsed = text ? JSON.parse(text) : {};
      } catch {
        return { status: 'success', data: {} };
      }

      if (parsed && typeof parsed === 'object' && 'data' in parsed) {
        return parsed as APIResponse;
      }
      return { status: 'success', data: parsed };
    }

    throw new NetworkError(
      `Exhausted retries contacting ${path}: ${(lastError as Error)?.message ?? 'unknown error'}`
    );
  }

  async get(path: string, params?: Record<string, any>): Promise<APIResponse> {
    return this.request({ method: 'GET', path, params });
  }

  async post(path: string, data?: any, options: { body?: BodyInit; headers?: Record<string, string> } = {}): Promise<APIResponse> {
    return this.request({ method: 'POST', path, data, body: options.body, headers: options.headers });
  }

  async put(path: string, data?: any): Promise<APIResponse> {
    return this.request({ method: 'PUT', path, data });
  }

  async delete(path: string): Promise<APIResponse> {
    return this.request({ method: 'DELETE', path });
  }
}

/**
 * Tracks context for SDK operations for observability
 */
export class OperationContext {
  private operation: string;
  private config: Config;
  private startTime: number;
  public creditsUsed: number = 0;

  constructor(operation: string, config: Config) {
    this.operation = operation;
    this.config = config;
    this.startTime = Date.now();
  }

  complete(success: boolean = true): void {
    const durationMs = Date.now() - this.startTime;

    if (this.config.operationHandler) {
      this.config.operationHandler({
        operation: this.operation,
        durationMs,
        creditsUsed: this.creditsUsed,
        success,
      });
    }
  }
}

/**
 * Validate API key format
 */
export function validateApiKey(apiKey: string): void {
  if (!apiKey) {
    throw new CredentialError('API key is required');
  }

  if (!apiKey.startsWith('ngx_')) {
    throw new CredentialError("Invalid API key format. Must start with 'ngx_'");
  }
}

/**
 * Create default config
 */
export function createConfig(options: {
  apiKey: string;
  baseUrl?: string;
  apiVersion?: string;
  timeout?: number;
  maxRetries?: number;
  onOperation?: (event: OperationEvent) => void;
  fetchImpl?: typeof fetch;
}): Config {
  return {
    apiKey: options.apiKey,
    baseUrl: (options.baseUrl || DEFAULT_BASE_URL).replace(/\/$/, ''),
    apiVersion: options.apiVersion || DEFAULT_API_VERSION,
    timeout: options.timeout ?? 30000,
    maxRetries: options.maxRetries ?? 3,
    operationHandler: options.onOperation,
    fetchImpl: options.fetchImpl,
  };
}

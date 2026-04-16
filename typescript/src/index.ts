/**
 * Ngentix Platform SDK
 * 
 * The official TypeScript/JavaScript SDK for the Ngentix Platform — a unified, 
 * developer-facing interface that exposes the full Ngentix capability stack 
 * through a single coherent abstraction.
 * 
 * @example
 * ```typescript
 * import { Client } from '@ngentix/sdk'
 * 
 * const client = new Client({ apiKey: 'ngx_...' })
 * 
 * // All namespaces available immediately
 * client.connect   // system connectivity
 * client.context   // user context & memory
 * client.execute   // PEG workflow engine
 * client.extract   // document extraction (Onyx)
 * ```
 */

import { HTTPClient, createConfig, validateApiKey, OperationEvent } from './internal';
import { Connect } from './connect';
import { Context } from './context';
import { Execute } from './execute';
import { Extract } from './extract';

// Re-export errors
export * from './errors';

// Re-export types
export type { Page } from './connect';
export type { ExtractedEntity, ExtractionResult } from './extract';
export { PEGRun } from './execute';
export type { PEGResult, PEG } from './execute';

/**
 * Current SDK usage and credit information
 */
export interface UsageInfo {
  creditsUsed: number;
  creditsRemaining: number;
  tier: 'developer' | 'startup' | 'enterprise';
  periodStart?: string;
  periodEnd?: string;
}

/**
 * Client configuration options
 */
export interface ClientOptions {
  /** Your Ngentix API key (starts with 'ngx_') */
  apiKey: string;
  /** Optional custom base URL (defaults to production API) */
  baseUrl?: string;
  /** Platform API version (default: 'v1') */
  apiVersion?: string;
  /** Request timeout in milliseconds (default: 30000) */
  timeout?: number;
  /** Maximum number of retries for failed requests (default: 3) */
  maxRetries?: number;
  /** Optional callback for operation events (observability) */
  onOperation?: (event: OperationEvent) => void;
  /** Optional fetch implementation override (for testing) */
  fetchImpl?: typeof fetch;
}

/**
 * Main Ngentix Platform SDK Client.
 * 
 * This is the only import a developer needs. Subsystem instantiation, service 
 * discovery, and transport negotiation happen internally and are never exposed.
 * 
 * @example
 * ```typescript
 * const client = new Client({ apiKey: 'ngx_...' })
 * const invoices = await client.connect('quickbooks').get('invoice')
 * const context = await client.context.get({ userId: 'u_123' })
 * const result = await client.execute.run('invoice-to-qbo', { inputs: {...} })
 * ```
 */
export class Client {
  private _http: HTTPClient;

  /** System connectivity namespace */
  public connect: Connect;
  
  /** User context & memory namespace */
  public context: Context;
  
  /** PEG workflow execution namespace */
  public execute: Execute;
  
  /** Document extraction (Onyx) namespace */
  public extract: Extract;

  constructor(options: ClientOptions) {
    // Validate API key
    validateApiKey(options.apiKey);

    // Initialize configuration
    const config = createConfig(options);

    // Initialize HTTP client
    this._http = new HTTPClient(config);

    // Initialize namespaces
    this.connect = new Connect(this._http);
    this.context = new Context(this._http);
    this.execute = new Execute(this._http);
    this.extract = new Extract(this._http);
  }

  /**
   * Get current usage and credit information.
   * 
   * @returns UsageInfo with credits used, remaining, and tier information
   */
  async usage(): Promise<UsageInfo> {
    const response = await this._http.get('/usage');
    const data = response.data;
    
    return {
      creditsUsed: data.credits_used || 0,
      creditsRemaining: data.credits_remaining || 0,
      tier: data.tier || 'developer',
      periodStart: data.period_start,
      periodEnd: data.period_end,
    };
  }

  /**
   * Check platform health status.
   * 
   * @returns Health status information
   */
  async health(): Promise<any> {
    const response = await this._http.get('/health');
    return response.data;
  }
}

/**
 * SDK version
 */
export const VERSION = '1.0.0';

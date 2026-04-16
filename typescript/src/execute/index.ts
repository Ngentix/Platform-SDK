/**
 * Ngentix Execute Namespace - PEG Workflow Execution
 * 
 * The execute namespace provides access to the Portable Execution Graph (PEG) engine.
 */

import { HTTPClient } from '../internal';
import { ExecutionError } from '../errors';

export type EventHandler = (event: any) => void | Promise<void>;

/**
 * Result of a PEG execution
 */
export interface PEGResult {
  runId: string;
  pegId: string;
  status: 'completed' | 'failed' | 'partial';
  outputs: Record<string, any>;
  proof: Record<string, any>;
}

/**
 * PEG definition
 */
export interface PEG {
  id: string;
  version: string;
  steps: any[];
  connectors: string[];
  schema: Record<string, any>;
  inputs: any[];
  outputs: any[];
}

/**
 * Handle for a PEG workflow execution
 */
export class PEGRun {
  private eventHandlers: Map<string, EventHandler[]> = new Map();

  constructor(
    public runId: string,
    public pegId: string,
    private http: HTTPClient
  ) {}

  /**
   * Wait for the run to complete (blocking)
   */
  async wait(timeout?: number): Promise<PEGResult> {
    const startTime = Date.now();

    while (true) {
      const status = await this.status();

      if (['completed', 'failed', 'partial'].includes(status.status)) {
        return {
          runId: this.runId,
          pegId: this.pegId,
          status: status.status,
          outputs: status.outputs || {},
          proof: status.proof || {},
        };
      }

      if (timeout && Date.now() - startTime > timeout * 1000) {
        throw new ExecutionError(
          `Run ${this.runId} timed out after ${timeout}s`,
          this.pegId,
          this.runId
        );
      }

      // Wait 1 second before polling again
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
  }

  /**
   * Get current run status
   */
  async status(): Promise<any> {
    const response = await this.http.get(`/execute/runs/${this.runId}`);
    return response.data;
  }

  /**
   * Cancel the running execution
   */
  async cancel(): Promise<any> {
    const response = await this.http.post(`/execute/runs/${this.runId}/cancel`);
    return response.data;
  }

  /**
   * Subscribe to run events
   */
  on(eventType: string, handler: EventHandler): void {
    if (!this.eventHandlers.has(eventType)) {
      this.eventHandlers.set(eventType, []);
    }
    this.eventHandlers.get(eventType)!.push(handler);
  }
}

/**
 * Execute namespace - PEG workflow execution
 */
export class Execute {
  constructor(private http: HTTPClient) {}

  /**
   * Run a named PEG workflow (synchronous)
   */
  async run(pegId: string, options: { inputs: Record<string, any> }): Promise<PEGResult> {
    const response = await this.http.post(`/execute/pegs/${pegId}/run`, {
      inputs: options.inputs,
    });
    const data = response.data;

    const run = new PEGRun(data.run_id, pegId, this.http);
    return run.wait();
  }

  /**
   * Run a named PEG workflow (asynchronous) — returns a handle immediately
   */
  async runAsync(pegId: string, options: { inputs: Record<string, any> }): Promise<PEGRun> {
    const response = await this.http.post(`/execute/pegs/${pegId}/run`, {
      inputs: options.inputs,
    });
    const data = response.data;

    return new PEGRun(data.run_id, pegId, this.http);
  }

  /**
   * List available PEGs
   */
  async list(): Promise<PEG[]> {
    const response = await this.http.get('/execute/pegs');
    const data = response.data;
    return data.pegs || [];
  }

  /**
   * Get a specific PEG definition
   */
  async get(pegId: string): Promise<PEG> {
    const response = await this.http.get(`/execute/pegs/${pegId}`);
    return response.data;
  }

  /**
   * Get the cryptographic proof record for a run
   */
  async proof(runId: string): Promise<any> {
    const response = await this.http.get(`/execute/runs/${runId}/proof`);
    return response.data;
  }

  /**
   * Dry-run estimate — check credit cost before executing
   */
  async estimate(pegId: string, options: { inputs: Record<string, any> }): Promise<any> {
    const response = await this.http.post(`/execute/pegs/${pegId}/estimate`, {
      inputs: options.inputs,
    });
    return response.data;
  }
}

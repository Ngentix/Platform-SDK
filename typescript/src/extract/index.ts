/**
 * Ngentix Extract Namespace - Document Extraction (Onyx)
 * 
 * The extract namespace exposes Onyx, Ngentix's proprietary document extraction model.
 */

import { HTTPClient } from '../internal';
import { ExtractionError } from '../errors';

/**
 * An entity extracted from a document
 */
export interface ExtractedEntity {
  type: string;
  data: Record<string, any>;
  confidence: Record<string, number>;
  source?: string;
}

/**
 * Result of a document extraction
 */
export interface ExtractionResult {
  entity?: Record<string, any>;
  entities?: ExtractedEntity[];
  confidence?: Record<string, number>;
  rawText?: string;
  source?: string;
}

/**
 * Handle for a batch extraction job
 */
export class BatchExtractionJob {
  constructor(
    public jobId: string,
    private http: HTTPClient
  ) {}

  /**
   * Wait for batch extraction to complete
   */
  async wait(timeout?: number): Promise<ExtractionResult[]> {
    const startTime = Date.now();

    while (true) {
      const status = await this.status();

      if (status.status === 'completed') {
        return (status.results || []).map((result: any) => ({
          entity: result.entity,
          confidence: result.confidence || {},
          rawText: result.raw_text,
          source: result.source,
        }));
      }

      if (status.status === 'failed') {
        throw new ExtractionError(`Batch extraction job ${this.jobId} failed`, undefined, 'BATCH_FAILED');
      }

      if (timeout && Date.now() - startTime > timeout * 1000) {
        throw new ExtractionError(`Batch extraction job ${this.jobId} timed out`, undefined, 'TIMEOUT');
      }

      // Wait 1 second before polling again
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
  }

  /**
   * Get batch job status
   */
  async status(): Promise<any> {
    const response = await this.http.get(`/extract/batch/${this.jobId}`);
    return response.data;
  }
}

/**
 * Extract namespace - Document extraction via Onyx
 */
export class Extract {
  constructor(private http: HTTPClient) {}

  /**
   * Extract entities from a document.
   * 
   * @param source - File path, URL, or Buffer
   * @param entityType - Target ontology entity type
   * @param confidenceThreshold - Minimum confidence to include a field
   * @returns ExtractionResult with normalized entity
   */
  async document(options: {
    source: string | Buffer | Uint8Array;
    entityType: string;
    confidenceThreshold?: number;
  }): Promise<ExtractionResult> {
    const { source, entityType, confidenceThreshold = 0.95 } = options;

    let response;
    const isUrl =
      typeof source === 'string' &&
      (source.startsWith('http://') || source.startsWith('https://'));

    if (isUrl) {
      response = await this.http.post('/extract/document', {
        url: source,
        entity_type: entityType,
        confidence_threshold: confidenceThreshold,
      });
    } else {
      // Multipart upload for bytes or a local file path
      const form = new FormData();
      form.append('entity_type', entityType);
      form.append('confidence_threshold', String(confidenceThreshold));

      if (typeof source === 'string') {
        // File path — read with fs (node environment)
        // eslint-disable-next-line @typescript-eslint/no-var-requires
        const fs = require('fs') as typeof import('fs');
        // eslint-disable-next-line @typescript-eslint/no-var-requires
        const path = require('path') as typeof import('path');
        const buf = fs.readFileSync(source);
        const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer;
        form.append('file', new Blob([ab]), path.basename(source));
      } else {
        const view: Uint8Array = source instanceof Uint8Array ? source : new Uint8Array(source);
        const ab = view.buffer.slice(view.byteOffset, view.byteOffset + view.byteLength) as ArrayBuffer;
        form.append('file', new Blob([ab]), 'upload.bin');
      }

      response = await this.http.post('/extract/document', undefined, { body: form });
    }

    const data = response.data;
    return {
      entity: data.entity,
      confidence: data.confidence || {},
      rawText: data.raw_text,
      source: typeof source === 'string' ? source : undefined,
    };
  }

  /**
   * Extract from email — handles both body and attachments.
   * 
   * @param emailId - Email ID from connected mail system
   * @param extractAttachments - Whether to extract from attachments
   * @returns ExtractionResult with entities found across body and all attachments
   */
  async email(options: {
    emailId: string;
    extractAttachments?: boolean;
  }): Promise<ExtractionResult> {
    const { emailId, extractAttachments = true } = options;

    const response = await this.http.post('/extract/email', {
      email_id: emailId,
      extract_attachments: extractAttachments,
    });

    const data = response.data;
    const entities: ExtractedEntity[] = (data.entities || []).map((e: any) => ({
      type: e.type,
      data: e.data || {},
      confidence: e.confidence || {},
      source: e.source,
    }));

    return {
      entities,
      source: emailId,
    };
  }

  /**
   * Process a batch of documents asynchronously
   */
  async batch(options: {
    sources: string[];
    entityType: string;
    confidenceThreshold?: number;
  }): Promise<BatchExtractionJob> {
    const { sources, entityType, confidenceThreshold = 0.95 } = options;

    const response = await this.http.post('/extract/batch', {
      sources,
      entity_type: entityType,
      confidence_threshold: confidenceThreshold,
    });

    const data = response.data;
    return new BatchExtractionJob(data.job_id, this.http);
  }
}

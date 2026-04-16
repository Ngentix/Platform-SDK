/**
 * Ngentix Platform SDK - Error Hierarchy
 * 
 * All SDK operations raise typed exceptions from a single hierarchy.
 * Developers should never need to inspect HTTP status codes or parse error strings.
 */

export interface ErrorDetails {
  [key: string]: any;
}

/**
 * Base class for all Ngentix SDK errors
 */
export class NgentixError extends Error {
  public code?: string;
  public details: ErrorDetails;

  constructor(message: string, code?: string, details?: ErrorDetails) {
    super(message);
    this.name = 'NgentixError';
    this.code = code;
    this.details = details || {};
    
    // Maintains proper stack trace for where our error was thrown (only available on V8)
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, this.constructor);
    }
  }
}

/**
 * System connectivity failures
 */
export class ConnectorError extends NgentixError {
  public system?: string;

  constructor(message: string, system?: string, code?: string, details?: ErrorDetails) {
    super(message, code, details);
    this.name = 'ConnectorError';
    this.system = system;
  }
}

/**
 * Entity type / schema mismatch
 */
export class OntologyError extends NgentixError {
  public entityType?: string;

  constructor(message: string, entityType?: string, code?: string, details?: ErrorDetails) {
    super(message, code, details);
    this.name = 'OntologyError';
    this.entityType = entityType;
  }
}

/**
 * Authentication / authorization failures
 */
export class CredentialError extends NgentixError {
  public system?: string;

  constructor(message: string, system?: string, code?: string, details?: ErrorDetails) {
    super(message, code, details);
    this.name = 'CredentialError';
    this.system = system;
  }
}

/**
 * PEG workflow execution failures
 */
export class ExecutionError extends NgentixError {
  public pegId?: string;
  public runId?: string;

  constructor(message: string, pegId?: string, runId?: string, code?: string, details?: ErrorDetails) {
    super(message, code, details);
    this.name = 'ExecutionError';
    this.pegId = pegId;
    this.runId = runId;
  }
}

/**
 * Onyx extraction failures
 */
export class ExtractionError extends NgentixError {
  public source?: string;

  constructor(message: string, source?: string, code?: string, details?: ErrorDetails) {
    super(message, code, details);
    this.name = 'ExtractionError';
    this.source = source;
  }
}

/**
 * Operation quota exceeded
 */
export class RateLimitError extends NgentixError {
  public retryAfter?: number;

  constructor(message: string, retryAfter?: number, code?: string, details?: ErrorDetails) {
    super(message, code, details);
    this.name = 'RateLimitError';
    this.retryAfter = retryAfter;
  }
}

/**
 * Input validation failures
 */
export class ValidationError extends NgentixError {
  public field?: string;

  constructor(message: string, field?: string, code?: string, details?: ErrorDetails) {
    super(message, code, details);
    this.name = 'ValidationError';
    this.field = field;
  }
}

/**
 * Network communication failures
 */
export class NetworkError extends NgentixError {
  constructor(message: string, code?: string, details?: ErrorDetails) {
    super(message, code, details);
    this.name = 'NetworkError';
  }
}

/**
 * Operation timeout
 */
export class TimeoutError extends NgentixError {
  constructor(message: string, code?: string, details?: ErrorDetails) {
    super(message, code, details);
    this.name = 'TimeoutError';
  }
}

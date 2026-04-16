/**
 * Ngentix Connect Namespace - System Connectivity
 * 
 * The connect namespace provides read, write, and sync access to any system 
 * connected to Ngentix. Developers work against entity types from the shared ontology.
 */

import { HTTPClient } from '../internal';

export interface Page<T = any> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  hasNext: boolean;
}

export interface OntologySchema {
  entities: string[];
  version: string;
}

export interface EntitySchema {
  fields: any[];
  relations: any[];
  sourceMappings: Record<string, any>;
}

/**
 * Ontology discovery and schema inspection
 */
export class Ontology {
  constructor(private http: HTTPClient) {}

  /**
   * Fetch current ontology — list all known entity types
   */
  async get(): Promise<OntologySchema> {
    const response = await this.http.get('/ontology');
    return response.data;
  }

  /**
   * Inspect a specific entity type
   */
  async entity(entityType: string): Promise<EntitySchema> {
    const response = await this.http.get(`/ontology/entities/${entityType}`);
    return response.data;
  }
}

/**
 * Connector credential management
 */
export class Credentials {
  constructor(private http: HTTPClient) {}

  /**
   * Register credentials for a connector
   */
  async set(connector: string, credentials: Record<string, any>): Promise<any> {
    const response = await this.http.post(`/connectors/${connector}/credentials`, credentials);
    return response.data;
  }

  /**
   * Get credential status for a connector
   */
  async get(connector: string): Promise<any> {
    const response = await this.http.get(`/connectors/${connector}/credentials`);
    return response.data;
  }

  /**
   * Remove credentials for a connector
   */
  async delete(connector: string): Promise<void> {
    await this.http.delete(`/connectors/${connector}/credentials`);
  }
}

/**
 * Connector for a specific system
 */
export class SystemConnector {
  constructor(
    private system: string,
    private http: HTTPClient
  ) {}

  /**
   * Read entities from the connected system
   */
  async get(
    entityType: string,
    options: {
      filters?: Record<string, any>;
      page?: number;
      pageSize?: number;
    } = {}
  ): Promise<Page> {
    const { filters, page = 1, pageSize = 100 } = options;

    const params: Record<string, any> = {
      entity_type: entityType,
      page,
      page_size: pageSize,
    };

    if (filters) {
      params.filters = JSON.stringify(filters);
    }

    const response = await this.http.get(`/connectors/${this.system}/entities`, params);
    const data = response.data;

    return {
      items: data.items || [],
      total: data.total || 0,
      page,
      pageSize,
      hasNext: page * pageSize < (data.total || 0),
    };
  }

  /**
   * Write a normalized entity to the target system
   */
  async put(entityType: string, entity: Record<string, any>): Promise<any> {
    const response = await this.http.post(
      `/connectors/${this.system}/entities/${entityType}`,
      entity
    );
    return response.data;
  }

  /**
   * Iterator interface — SDK handles pagination transparently
   */
  async *iter(
    entityType: string,
    options: {
      filters?: Record<string, any>;
      pageSize?: number;
    } = {}
  ): AsyncIterableIterator<any> {
    const { filters, pageSize = 100 } = options;
    let page = 1;

    while (true) {
      const result = await this.get(entityType, { filters, page, pageSize });

      for (const item of result.items) {
        yield item;
      }

      if (!result.hasNext) {
        break;
      }

      page++;
    }
  }

  /**
   * Check connector status
   */
  async status(): Promise<any> {
    const response = await this.http.get(`/connectors/${this.system}/status`);
    return response.data;
  }
}

/**
 * Connector for multiple systems
 */
export class MultiSystemConnector {
  constructor(
    private systems: string[],
    private http: HTTPClient
  ) {}

  /**
   * Write to multiple systems in a single call
   */
  async put(entityType: string, entity: Record<string, any>): Promise<any> {
    const response = await this.http.post('/entities/multi', {
      systems: this.systems,
      entity_type: entityType,
      entity,
    });
    return response.data;
  }
}

export type EventHandler = (event: any) => void | Promise<void>;

/**
 * Main Connect namespace - System connectivity
 */
export class Connect {
  public ontology: Ontology;
  public credentials: Credentials;
  private eventHandlers: Map<string, EventHandler[]> = new Map();

  constructor(private http: HTTPClient) {
    this.ontology = new Ontology(http);
    this.credentials = new Credentials(http);
  }

  /**
   * Get a connector for a specific system or multiple systems
   */
  __call__(system: string): SystemConnector;
  __call__(systems: string[]): MultiSystemConnector;
  __call__(systemOrSystems: string | string[]): SystemConnector | MultiSystemConnector {
    if (typeof systemOrSystems === 'string') {
      return new SystemConnector(systemOrSystems, this.http);
    } else {
      return new MultiSystemConnector(systemOrSystems, this.http);
    }
  }

  /**
   * Read across multiple connected systems — same entity type, merged and deduplicated
   */
  async get(
    entityType: string,
    options: {
      filters?: Record<string, any>;
      page?: number;
      pageSize?: number;
    } = {}
  ): Promise<Page> {
    const { filters, page = 1, pageSize = 100 } = options;

    const params: Record<string, any> = {
      entity_type: entityType,
      page,
      page_size: pageSize,
    };

    if (filters) {
      params.filters = JSON.stringify(filters);
    }

    const response = await this.http.get('/entities', params);
    const data = response.data;

    return {
      items: data.items || [],
      total: data.total || 0,
      page,
      pageSize,
      hasNext: page * pageSize < (data.total || 0),
    };
  }

  /**
   * Sync entities between two systems
   */
  async sync(
    entityType: string,
    source: string,
    target: string,
    options: { filters?: Record<string, any> } = {}
  ): Promise<any> {
    const response = await this.http.post('/sync', {
      entity_type: entityType,
      source,
      target,
      filters: options.filters,
    });
    return response.data;
  }

  /**
   * Register a continuous sync rule
   */
  async syncRule(
    entityType: string,
    source: string,
    target: string,
    schedule: string,
    options: { filters?: Record<string, any> } = {}
  ): Promise<any> {
    const response = await this.http.post('/sync/rules', {
      entity_type: entityType,
      source,
      target,
      schedule,
      filters: options.filters,
    });
    return response.data;
  }

  /**
   * Subscribe to entity events across any connected system
   */
  on(eventPattern: string, handler: EventHandler): void {
    if (!this.eventHandlers.has(eventPattern)) {
      this.eventHandlers.set(eventPattern, []);
    }
    this.eventHandlers.get(eventPattern)!.push(handler);

    // Register with the platform
    this.http.post('/events/subscribe', { pattern: eventPattern });
  }
}

/**
 * Ngentix Context Namespace - User Context & Long-Term Memory
 * 
 * The context namespace exposes the Context Graph — Ngentix's per-user behavioural 
 * model that builds over time.
 */

import { HTTPClient } from '../internal';

/**
 * Context namespace - User context and long-term memory
 */
export class Context {
  constructor(private http: HTTPClient) {}

  /**
   * Read context for a specific user
   */
  async get(options: { userId: string }): Promise<any> {
    const { userId } = options;
    const response = await this.http.get(`/context/users/${userId}`);
    return response.data;
  }

  /**
   * Query context for a topic
   */
  async query(options: { userId: string; topic: string }): Promise<any> {
    const { userId, topic } = options;
    const response = await this.http.get(`/context/users/${userId}/query`, { topic });
    return response.data;
  }

  /**
   * Get entity-specific context (what does the user know about this entity?)
   */
  async entity(options: {
    userId: string;
    entityType: string;
    entityId: string;
  }): Promise<any> {
    const { userId, entityType, entityId } = options;
    const response = await this.http.get(
      `/context/users/${userId}/entities/${entityType}/${entityId}`
    );
    return response.data;
  }

  /**
   * Record a user decision — the context system learns from this
   */
  async record(options: { userId: string; event: Record<string, any> }): Promise<any> {
    const { userId, event } = options;
    const response = await this.http.post(`/context/users/${userId}/events`, event);
    return response.data;
  }

  /**
   * Record a preference explicitly
   */
  async setPreference(options: { userId: string; key: string; value: any }): Promise<any> {
    const { userId, key, value } = options;
    const response = await this.http.post(`/context/users/${userId}/preferences`, {
      key,
      value,
    });
    return response.data;
  }

  /**
   * Get a user preference
   */
  async getPreference(options: { userId: string; key: string }): Promise<any> {
    const { userId, key } = options;
    const response = await this.http.get(`/context/users/${userId}/preferences/${key}`);
    return response.data?.value;
  }

  /**
   * Get context formatted for LLM injection.
   * 
   * This is the primary use case for agent developers. Returns relevant user
   * context as a structured string suitable for injection into an agent system prompt.
   * 
   * @param userId - The user ID to get context for
   * @param topic - Optional topic to focus the context retrieval
   * @param maxTokens - Maximum token budget for the context (hard constraint)
   * @returns Formatted context string for prompt injection
   */
  async forPrompt(options: {
    userId: string;
    topic?: string;
    maxTokens?: number;
  }): Promise<string> {
    const { userId, topic, maxTokens = 800 } = options;

    const params: Record<string, any> = { max_tokens: maxTokens };
    if (topic) {
      params.topic = topic;
    }

    const response = await this.http.get(`/context/users/${userId}/prompt`, params);
    return response.data?.context || '';
  }

  /**
   * Delete all context for a user
   */
  async delete(options: { userId: string }): Promise<void> {
    const { userId } = options;
    await this.http.delete(`/context/users/${userId}`);
  }

  /**
   * List all preferences for a user
   */
  async listPreferences(options: { userId: string }): Promise<Record<string, any>> {
    const { userId } = options;
    const response = await this.http.get(`/context/users/${userId}/preferences`);
    return response.data;
  }
}

import neo4j, { Driver, Session } from 'neo4j-driver';
import { ConnectionConfig, QueryResult } from '../types';

class Neo4jService {
  private driver: Driver | null = null;
  private config: ConnectionConfig | null = null;
  private schemaCache: { labels: string[]; relationshipTypes: string[]; propertyKeys: string[] } | null = null;

  async connect(config: ConnectionConfig): Promise<void> {
    try {
      if (this.driver) {
        await this.driver.close();
      }

      const uri = `${config.scheme}://${config.server}:${config.port}`;
      this.driver = neo4j.driver(
        uri,
        neo4j.auth.basic(config.username, config.password)
      );

      await this.driver.verifyConnectivity();
      this.config = config;
      this.schemaCache = null;
    } catch (error) {
      this.driver = null;
      this.config = null;
      throw new Error(`Connection failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  async disconnect(): Promise<void> {
    if (this.driver) {
      await this.driver.close();
      this.driver = null;
      this.config = null;
      this.schemaCache = null;
    }
  }

  async executeQuery(query: string): Promise<QueryResult> {
    if (!this.driver) {
      throw new Error('Not connected to Neo4j');
    }

    let session: Session | null = null;
    try {
      session = this.driver.session();
      const result = await session.run(query);
      
      const records = result.records.map(record => {
        const obj: any = {};
        record.keys.forEach(key => {
          const value = record.get(key);
          obj[key] = this.serializeValue(value);
        });
        return obj;
      });

      return {
        records,
        summary: result.summary
      };
    } catch (error) {
      throw new Error(`Query failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    } finally {
      if (session) {
        await session.close();
      }
    }
  }

  private serializeValue(value: any): any {
    if (value === null || value === undefined) {
      return value;
    }

    if (neo4j.isInt(value)) {
      return value.toNumber();
    }

    if (value.constructor.name === 'Node') {
      return {
        identity: value.identity.toNumber(),
        labels: value.labels,
        properties: this.serializeValue(value.properties)
      };
    }

    if (value.constructor.name === 'Relationship') {
      return {
        identity: value.identity.toNumber(),
        type: value.type,
        start: value.start.toNumber(),
        end: value.end.toNumber(),
        properties: this.serializeValue(value.properties)
      };
    }

    if (value.constructor.name === 'Path') {
      return {
        __isPath: true,
        start: this.serializeValue(value.start),
        end: this.serializeValue(value.end),
        segments: value.segments.map((seg: any) => ({
          start: this.serializeValue(seg.start),
          relationship: this.serializeValue(seg.relationship),
          end: this.serializeValue(seg.end)
        }))
      };
    }

    if (value.constructor.name === 'PathSegment') {
      return {
        start: this.serializeValue(value.start),
        relationship: this.serializeValue(value.relationship),
        end: this.serializeValue(value.end)
      };
    }

    if (Array.isArray(value)) {
      return value.map(v => this.serializeValue(v));
    }

    if (typeof value === 'object') {
      const obj: any = {};
      Object.keys(value).forEach(key => {
        obj[key] = this.serializeValue(value[key]);
      });
      return obj;
    }

    return value;
  }

  async getSchema(): Promise<{ labels: string[]; relationshipTypes: string[]; propertyKeys: string[] }> {
    if (this.schemaCache) return this.schemaCache;
    if (!this.driver) return { labels: [], relationshipTypes: [], propertyKeys: [] };

    const runQuery = async (query: string): Promise<string[]> => {
      let session: Session | null = null;
      try {
        session = this.driver!.session();
        const result = await session.run(query);
        return result.records.map(r => r.get(0) as string);
      } catch (err) {
        console.warn(`[neo4jService] Schema query failed: ${query}`, err);
        return [];
      } finally {
        if (session) await session.close();
      }
    };

    const [labels, relationshipTypes, propertyKeys] = await Promise.all([
      runQuery('CALL db.labels()'),
      runQuery('CALL db.relationshipTypes()'),
      runQuery('CALL db.propertyKeys()'),
    ]);

    this.schemaCache = { labels, relationshipTypes, propertyKeys };
    return this.schemaCache;
  }

  invalidateSchemaCache(): void {
    this.schemaCache = null;
  }

  isConnected(): boolean {
    return this.driver !== null;
  }

  getConfig(): ConnectionConfig | null {
    return this.config;
  }

  getConnectionString(): string {
    if (!this.config) return '';
    return `${this.config.scheme}://${this.config.server}:${this.config.port}`;
  }
}

export const neo4jService = new Neo4jService();

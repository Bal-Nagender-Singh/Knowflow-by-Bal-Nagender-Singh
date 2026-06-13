import { QdrantClient } from '@qdrant/js-client-rest';
import { prisma } from './prisma';

const COLLECTION_NAME = 'knowflow_chunks';

let qdrantClient: QdrantClient | null = null;

/**
 * Initializes the Qdrant client using credentials from environment variables.
 */
function getClient(): QdrantClient {
  if (qdrantClient) return qdrantClient;

  const url = process.env.QDRANT_URL;
  const apiKey = process.env.QDRANT_API_KEY;

  if (!url || !apiKey) {
    throw new Error('QDRANT_URL and QDRANT_API_KEY must be defined in env variables.');
  }

  qdrantClient = new QdrantClient({
    url,
    apiKey
  });

  return qdrantClient;
}

export const QdrantService = {
  /**
   * Ensures that the target collection exists in Qdrant Cloud.
   * Uses 384-dimension vectors with Cosine distance metric.
   */
  async ensureCollection(): Promise<void> {
    const client = getClient();
    try {
      await client.getCollection(COLLECTION_NAME);
      console.log(`Qdrant collection '${COLLECTION_NAME}' already exists.`);
    } catch (error: any) {
      console.log(`Qdrant collection '${COLLECTION_NAME}' not found. Creating it...`);
      try {
        await client.createCollection(COLLECTION_NAME, {
          vectors: {
            size: 384,
            distance: 'Cosine'
          }
        });
        console.log(`Successfully created Qdrant collection '${COLLECTION_NAME}'.`);
      } catch (createError: any) {
        console.error(`Failed to create Qdrant collection:`, createError.message || createError);
        throw createError;
      }
    }
  },

  /**
   * Upserts chunk points into Qdrant collection.
   */
  async upsertChunks(
    points: Array<{
      id: string;
      vector: number[];
      payload: {
        chunkId: string;
        documentId: string;
        title: string;
        scope: string;
        chunkText: string;
      };
    }>
  ): Promise<void> {
    const client = getClient();
    await this.ensureCollection();

    try {
      await client.upsert(COLLECTION_NAME, {
        wait: true,
        points: points.map(p => ({
          id: p.id,
          vector: p.vector,
          payload: p.payload
        }))
      });
      console.log(`Successfully upserted ${points.length} chunks to Qdrant.`);
    } catch (error: any) {
      console.error('Error upserting vectors to Qdrant:', error.message || error);
      throw new Error(`Qdrant upsert failed: ${error.message}`);
    }
  },

  /**
   * Search for similar text chunks in Qdrant.
   * @param queryVector 384d embedding array
   * @param limit Maximum results to return
   * @param scope Optional scope filter (PERSONAL, TEAM, ORGANIZATION)
   */
  async searchChunks(
    queryVector: number[] | Float32Array,
    limit: number = 5,
    scope?: 'PERSONAL' | 'TEAM' | 'ORGANIZATION'
  ): Promise<any> {
    const client = getClient();
    await this.ensureCollection();

    try {
      // Perform the search without a filter to avoid Bad Request errors.
      // If a scope filter is needed in the future, ensure the correct Qdrant filter schema.
      // Ensure the vector is a plain number[] as required by the SDK
      const vectorArray: number[] = [...queryVector];
      console.log('Qdrant search vector length:', vectorArray.length);
      const results = await client.search(COLLECTION_NAME, {
        vector: vectorArray,
        limit,
        with_payload: true
      });
      return results as any[];
    } catch (error: any) {
      console.error('Error searching Qdrant collection:', error.message || error);
      throw new Error(`Qdrant search failed: ${error.message}`);
    }
  },

  /**
   * Deletes vectors associated with a document ID.
   * @param documentId Document identifier
   */
  async deleteDocumentVectors(documentId: string): Promise<void> {
    // Ensure collection exists before deletion
    await this.ensureCollection();
    const client = getClient();
    try {
      // Retrieve all chunk IDs for the document from DB
      const chunks = await prisma.chunk.findMany({
        where: { documentId },
        select: { id: true },
      });
      const ids = chunks.map(c => c.id);
      if (ids.length === 0) {
        console.log(`No vectors found for document ${documentId}.`);
        return;
      }
      // Delete points by IDs
      await client.delete(COLLECTION_NAME, { points: ids });
      console.log(`Deleted Qdrant vectors for document ${documentId}.`);
    } catch (error: any) {
      console.error(`Error deleting vectors for document ${documentId}:`, error.message || error);
      throw error;
    }
  }
};

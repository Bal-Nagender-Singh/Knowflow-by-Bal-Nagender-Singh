// Dynamic import needed because @xenova/transformers is ESM-only but our project uses CommonJS
type FeatureExtractionPipeline = (text: string, opts: Record<string, unknown>) => Promise<{ data: Float32Array }>;

const MODEL_NAME = 'Xenova/bge-small-en-v1.5';

let _pipe: FeatureExtractionPipeline | null = null;

async function getPipeline(): Promise<FeatureExtractionPipeline> {
  if (!_pipe) {
    console.log(`[Embeddings] Loading local model "${MODEL_NAME}" (first-time download may take a moment)...`);
    const { pipeline } = await (Function('return import("@xenova/transformers")')() as Promise<any>);
    _pipe = await pipeline('feature-extraction', MODEL_NAME, { quantized: true });
    console.log(`[Embeddings] Model "${MODEL_NAME}" ready.`);
  }
  return _pipe!;
}

export const EmbeddingService = {
  /**
   * Generates a single vector embedding for a given text.
   * @param text Input text chunk
   */
  async getEmbedding(text: string): Promise<number[]> {
    try {
      const extractor = await getPipeline();
      const output = await extractor(text.trim(), { pooling: 'mean', normalize: true });
      return Array.from(output.data) as number[];
    } catch (error: any) {
      console.error('Error generating single embedding:', error.message || error);
      throw new Error(`Failed to generate embedding: ${error.message || 'unknown error'}`);
    }
  },

  /**
   * Generates batch vector embeddings for a list of texts.
   * @param texts Input text chunks list
   */
  async getEmbeddings(texts: string[]): Promise<number[][]> {
    if (texts.length === 0) return [];

    try {
      const extractor = await getPipeline();
      const results: number[][] = [];

      for (const text of texts) {
        const output = await extractor(text.trim(), { pooling: 'mean', normalize: true });
        results.push(Array.from(output.data) as number[]);
      }

      return results;
    } catch (error: any) {
      console.error('Error generating batch embeddings:', error.message || error);
      throw new Error(`Failed to generate batch embeddings: ${error.message || 'unknown error'}`);
    }
  },
};

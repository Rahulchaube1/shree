import { Chunk } from '@/lib/types';
import BaseEmbedding from '../../base/embedding';

interface PerplexityEmbeddingConfig {
  model: string;
}

const VECTOR_DIM = 128;

const textToVector = (text: string): number[] => {
  const vec = new Array<number>(VECTOR_DIM).fill(0);
  const tokens = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 1);

  for (const token of tokens) {
    let hash = 2166136261;
    for (let i = 0; i < token.length; i++) {
      hash ^= token.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    const idx = Math.abs(hash) % VECTOR_DIM;
    vec[idx] += 1;
  }

  let norm = 0;
  for (let i = 0; i < VECTOR_DIM; i++) norm += vec[i] * vec[i];
  norm = Math.sqrt(norm) || 1;
  for (let i = 0; i < VECTOR_DIM; i++) vec[i] /= norm;
  return vec;
};

class PerplexityEmbedding extends BaseEmbedding<PerplexityEmbeddingConfig> {
  constructor(config: PerplexityEmbeddingConfig) {
    super(config);
  }

  async embedText(texts: string[]): Promise<number[][]> {
    return texts.map((t) => textToVector(t || ''));
  }

  async embedChunks(chunks: Chunk[]): Promise<number[][]> {
    return chunks.map((c) => textToVector(c.content || ''));
  }
}

export default PerplexityEmbedding;

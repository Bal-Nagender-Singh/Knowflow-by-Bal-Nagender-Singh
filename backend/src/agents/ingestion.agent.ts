import { prisma } from '../services/prisma';
import { parsePDF } from '../parsers/pdf.parser';
import { parseDOCX } from '../parsers/docx.parser';
import { parseURL } from '../parsers/url.parser';
import { EmbeddingService } from '../services/embedding.service';
import { QdrantService } from '../services/qdrant.service';

export interface IngestionResult {
  documentId: string;
  title: string;
  chunkCount: number;
}

/**
 * Splits text into overlapping semantic/character chunks.
 * @param text Raw document text
 * @param chunkSize Size of each chunk
 * @param overlap Overlap size
 */
export function chunkText(text: string, chunkSize: number = 1000, overlap: number = 200): string[] {
  if (!text || text.trim() === '') return [];
  
  const chunks: string[] = [];
  const cleanText = text.replace(/\r\n/g, '\n');
  let startIndex = 0;
  
  while (startIndex < cleanText.length) {
    let endIndex = startIndex + chunkSize;
    if (endIndex >= cleanText.length) {
      chunks.push(cleanText.slice(startIndex));
      break;
    }
    
    // Attempt to break at a sentence boundary or word boundary
    const boundaryCheck = cleanText.slice(endIndex - 100, endIndex + 50);
    const periodIndex = boundaryCheck.lastIndexOf('.');
    const newlineIndex = boundaryCheck.lastIndexOf('\n');
    
    if (newlineIndex > 50) {
      endIndex = endIndex - 100 + newlineIndex + 1;
    } else if (periodIndex > 50) {
      endIndex = endIndex - 100 + periodIndex + 1;
    }
    
    chunks.push(cleanText.slice(startIndex, endIndex));
    startIndex = endIndex - overlap;
    
    if (startIndex >= endIndex) {
      startIndex = endIndex;
    }
  }
  
  return chunks.filter(c => c.trim().length > 10);
}

/**
 * Helper to process chunks, generate embeddings, and upsert them to Qdrant.
 */
async function processAndUpsertVectors(
  document: any,
  scope: 'PERSONAL' | 'TEAM' | 'ORGANIZATION'
) {
  const chunkTexts = document.chunks.map((c: any) => c.chunkText);
  console.log(`Generating embeddings for ${chunkTexts.length} chunks of document: ${document.title}...`);
  
  // 1. Get embeddings from HuggingFace
  const embeddings = await EmbeddingService.getEmbeddings(chunkTexts);
  
  // 2. Prepare points for Qdrant
  const qdrantPoints = document.chunks.map((chunk: any, index: number) => ({
    id: chunk.id,
    vector: embeddings[index],
    payload: {
      chunkId: chunk.id,
      documentId: document.id,
      title: document.title,
      scope,
      chunkText: chunk.chunkText
    }
  }));

  // 3. Upsert into Qdrant Cloud
  await QdrantService.upsertChunks(qdrantPoints);
  
  // 4. Update the chunks in DB to store embedding ID reference
  await Promise.all(
    document.chunks.map((chunk: any) => 
      prisma.chunk.update({
        where: { id: chunk.id },
        data: { embeddingId: chunk.id }
      })
    )
  );
}

/**
 * Ingestion Agent - Responsible for parsing, chunking, embedding, and indexing documents.
 */
export const IngestionAgent = {
  /**
   * Ingest a file from a buffer (PDF, DOCX, TXT).
   */
  async ingestFile(
    filename: string,
    fileType: 'PDF' | 'DOCX' | 'TXT',
    buffer: Buffer,
    scope: 'PERSONAL' | 'TEAM' | 'ORGANIZATION',
    uploadedById: string,
    teamId?: string
  ): Promise<IngestionResult> {
    let text = '';
    
    if (fileType === 'PDF') {
      text = await parsePDF(buffer);
    } else if (fileType === 'DOCX') {
      text = await parseDOCX(buffer);
    } else {
      text = buffer.toString('utf8');
    }
    
    if (!text || text.trim() === '') {
      throw new Error('Document contains no readable text.');
    }
    
    const chunks = chunkText(text);
    
    // Create Document and Chunks inside Postgres
    const document = await prisma.document.create({
      data: {
        title: filename,
        fileType,
        scope,
        content: text,
        uploadedById,
        teamId,
        chunks: {
          create: chunks.map(chunkText => ({
            chunkText,
          })),
        },
      },
      include: {
        chunks: true,
      },
    });
    
    // Generate and Upsert Vectors to Qdrant
    await processAndUpsertVectors(document, scope);
    
    return {
      documentId: document.id,
      title: document.title,
      chunkCount: document.chunks.length,
    };
  },

  /**
   * Ingest a web URL.
   */
  async ingestURL(
    url: string,
    scope: 'PERSONAL' | 'TEAM' | 'ORGANIZATION',
    uploadedById: string,
    teamId?: string
  ): Promise<IngestionResult> {
    const parsed = await parseURL(url);
    
    if (!parsed.text || parsed.text.trim() === '') {
      throw new Error('URL contains no readable text.');
    }
    
    const chunks = chunkText(parsed.text);
    
    const document = await prisma.document.create({
      data: {
        title: parsed.title || url,
        fileType: 'URL',
        scope,
        content: parsed.text,
        uploadedById,
        teamId,
        chunks: {
          create: chunks.map(chunkText => ({
            chunkText,
          })),
        },
      },
      include: {
        chunks: true,
      },
    });
    
    await processAndUpsertVectors(document, scope);
    
    return {
      documentId: document.id,
      title: document.title,
      chunkCount: document.chunks.length,
    };
  },
  
  /**
   * Ingest pasted Slack thread text.
   */
  async ingestSlackThread(
    channelName: string,
    threadText: string,
    scope: 'PERSONAL' | 'TEAM' | 'ORGANIZATION',
    uploadedById: string,
    teamId?: string
  ): Promise<IngestionResult> {
    if (!threadText || threadText.trim() === '') {
      throw new Error('Slack thread content cannot be empty.');
    }
    
    const chunks = chunkText(threadText);
    
    const document = await prisma.document.create({
      data: {
        title: `Slack Thread Import - #${channelName} (${new Date().toLocaleDateString()})`,
        fileType: 'SLACK_THREAD',
        scope,
        content: threadText,
        uploadedById,
        teamId,
        chunks: {
          create: chunks.map(chunkText => ({
            chunkText,
          })),
        },
      },
      include: {
        chunks: true,
      },
    });
    
    await processAndUpsertVectors(document, scope);
    
    return {
      documentId: document.id,
      title: document.title,
      chunkCount: document.chunks.length,
    };
  }
};

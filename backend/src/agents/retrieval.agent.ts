import { EmbeddingService } from '../services/embedding.service';
import { QdrantService } from '../services/qdrant.service';
import { GroqService } from '../services/groq.service';
import { prisma } from '../services/prisma';

// Type representing a single Qdrant search result
interface SearchResult {
  id: string | number;
  score: number;
  payload: {
    chunkId: string;
    documentId: string;
    title: string;
    scope: string;
    chunkText: string;
  };
}

export interface Citation {
  documentId: string;
  title: string;
  excerpt: string;
  score: number;
}

export interface RetrievalResult {
  answer: string;
  citations: Citation[];
  confidence: number;
  followUpQuestions: string[];
}

/**
 * Filters paragraphs in a retrieved chunk to only include those relevant to the Q&A context.
 */
function extractRelevantExcerpts(text: string, query: string, answer: string): string {
  const normalized = text.replace(/\r\n/g, '\n');
  const paragraphs = normalized.split(/\n\s*\n/);
  
  const stopWords = new Set([
    'the', 'a', 'an', 'and', 'or', 'but', 'if', 'then', 'else', 'when', 'at', 'from', 'by', 'for', 'with', 'about', 'against', 'between', 'into', 'through', 'during', 'before', 'after', 'above', 'below', 'to', 'of', 'in', 'on', 'all', 'any', 'both', 'each', 'few', 'more', 'most', 'other', 'some', 'such', 'no', 'nor', 'not', 'only', 'own', 'same', 'so', 'than', 'too', 'very', 's', 't', 'can', 'will', 'just', 'should', 'now', 'as', 'is', 'was', 'were', 'be', 'been', 'being', 'have', 'has', 'had', 'do', 'does', 'did', 'doing', 'i', 'me', 'my', 'myself', 'we', 'our', 'ours', 'ourselves', 'you', 'your', 'yours', 'yourself', 'yourselves', 'he', 'him', 'his', 'himself', 'she', 'her', 'hers', 'herself', 'it', 'its', 'itself', 'they', 'them', 'their', 'theirs', 'themselves',
    'company', 'approved', 'document', 'documents', 'policy', 'policies', 'frequently', 'asked', 'questions', 'question', 'answer', 'answers'
  ]);

  const getCleanWords = (str: string) => {
    return new Set(
      str.toLowerCase()
        .split(/\W+/)
        .filter(w => w.length > 2 && !stopWords.has(w))
    );
  };

  const answerWords = getCleanWords(answer);
  const queryWords = getCleanWords(query);

  const relevant = paragraphs.map(p => {
    const pLower = p.toLowerCase();
    
    // Explicitly exclude paragraphs containing unrelated test questions or FAQ headers
    if (
      pLower.includes('test questions') ||
      pLower.includes('frequently asked questions') ||
      pLower.includes('sample questions')
    ) {
      return null;
    }

    const pWords = getCleanWords(p);
    const matches = Array.from(pWords).filter(w => answerWords.has(w));
    const queryMatches = Array.from(pWords).filter(w => queryWords.has(w));

    const totalMatches = new Set([...matches, ...queryMatches]);
    const matchCount = totalMatches.size;
    const hasQueryMatch = queryMatches.length > 0;

    // A paragraph is relevant if:
    // 1. It matches 3 or more key terms from query/answer
    // 2. It matches 2 key terms, and at least 1 of them is from the query
    const keep = matchCount >= 3 || (matchCount >= 2 && hasQueryMatch);

    return keep ? p : null;
  }).filter((p): p is string => p !== null);

  if (relevant.length === 0) {
    return '';
  }

  return relevant.join('\n\n');
}

export const RetrievalAgent = {
  /**
   * Performs RAG: embed query → search Qdrant → filter to company documents → call Groq.
   */
  async retrieve(
    query: string,
    conversationHistory: Array<{ role: 'user' | 'assistant'; content: string }>,
    scope?: 'PERSONAL' | 'TEAM' | 'ORGANIZATION'
  ): Promise<RetrievalResult> {
    // 1. Generate query embedding
    const queryEmbedding = await EmbeddingService.getEmbedding(query);

    // 2. Search Qdrant for relevant chunks
    const searchResults = (await QdrantService.searchChunks(queryEmbedding, 150, scope)) as SearchResult[];

    // Fetch document details for retrieved chunks to determine file type
    const docIds = Array.from(new Set(searchResults.map((r: SearchResult) => r.payload.documentId as string)));
    const dbDocs = await prisma.document.findMany({
      where: { id: { in: docIds } },
      select: { id: true, fileType: true }
    });
    const fileTypeMap = new Map<string, string>(dbDocs.map(d => [d.id, d.fileType]));

    // Filter out public reference URLs (Wikipedia, etc.) – only keep local company documents
    const companyResults = searchResults.filter((r: SearchResult) => {
      const fileType = fileTypeMap.get(r.payload.documentId as string) || 'URL';
      return fileType !== 'URL';
    });

    // De-duplicate search results by text content to prevent duplicate context/citations
    const uniqueSearchResults: SearchResult[] = [];
    const seenTexts = new Set<string>();
    for (const r of companyResults) {
      if (r.payload && r.payload.chunkText) {
        const normalizedText = r.payload.chunkText.toLowerCase().replace(/\s+/g, ' ').trim();
        if (!seenTexts.has(normalizedText)) {
          seenTexts.add(normalizedText);
          uniqueSearchResults.push(r);
        }
      }
    }

    // Slice top 8 results for local documents (giving a bit more depth for context/citations)
    const topChunks = uniqueSearchResults.slice(0, 8);

    if (topChunks.length === 0) {
      // Log as a knowledge gap
      await prisma.knowledgeGap.upsert({
        where: { question: query.toLowerCase().trim() },
        update: { frequency: { increment: 1 } },
        create: { question: query.toLowerCase().trim(), frequency: 1 },
      });

      return {
        answer: "I couldn't find any relevant details in the company policy or handbooks for your question.",
        citations: [],
        confidence: 0,
        followUpQuestions: [],
      };
    }

    const avgScore = topChunks.reduce((sum: number, r: SearchResult) => sum + r.score, 0) / topChunks.length;

    // Log low confidence queries as knowledge gaps
    if (avgScore < 0.5) {
      await prisma.knowledgeGap.upsert({
        where: { question: query.toLowerCase().trim() },
        update: { frequency: { increment: 1 } },
        create: { question: query.toLowerCase().trim(), frequency: 1 },
      });
    }

    // 3. Build context blocks
    const contextBlocks = topChunks
      .map(
        (r: SearchResult, i: number) =>
          `[Source ${i + 1}: ${r.payload.title}]\n${r.payload.chunkText}`
      )
      .join('\n\n---\n\n');

    // 4. Build messages for Groq LLM
    const systemPrompt = `You are KnowFlow AI, an intelligent knowledge assistant for an organization.
Your goal is to answer the user's question clearly, precisely, and directly using ONLY the provided company documents.

Instructions:
1. Answer the question using the provided company documents. Cite these documents explicitly as [Source 1], [Source 2], etc.
2. If the documents do not contain the answer, say that the information was not found in the uploaded company documents.
3. Do not use general knowledge or make up facts. Keep the answer professional and factual.
4. Keep the answer clean, easy-to-understand, and well-structured.

Context data:
${contextBlocks}`;

    const messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = [
      { role: 'system', content: systemPrompt },
      ...conversationHistory.slice(-6), // Include last 6 messages for multi-turn memory
      { role: 'user', content: query },
    ];

    // 5. Call Groq LLM
    const answer = await GroqService.chatCompletion(messages);

    // 6. Generate follow-up questions
    const followUpPrompt = `Based on this Q&A exchange, generate 3 short follow-up questions a user might ask next. Return only a JSON array of strings.

Q: ${query}
A: ${answer.substring(0, 300)}`;

    let followUpQuestions: string[] = [];
    try {
      const followUpRaw = await GroqService.chatCompletion([
        { role: 'user', content: followUpPrompt },
      ]);
      const match = followUpRaw.match(/\[[\s\S]*\]/);
      if (match) {
        followUpQuestions = JSON.parse(match[0]);
      }
    } catch {
      followUpQuestions = [];
    }

    // 7. Group citations by document to ensure each source is shown only once, combining their excerpts
    // Grouping by title to deduplicate identical files uploaded multiple times
    const groupedCitationsMap = new Map<string, { documentId: string; title: string; excerpts: string[]; maxScore: number }>();

    for (const r of topChunks) {
      const docId = r.payload.documentId;
      const title = r.payload.title;
      const excerpt = r.payload.chunkText.trim();
      const score = Math.round(r.score * 100) / 100;

      const groupKey = title.toLowerCase().trim();

      if (!groupedCitationsMap.has(groupKey)) {
        groupedCitationsMap.set(groupKey, {
          documentId: docId,
          title,
          excerpts: [excerpt],
          maxScore: score
        });
      } else {
        const existing = groupedCitationsMap.get(groupKey)!;
        if (!existing.excerpts.includes(excerpt)) {
          existing.excerpts.push(excerpt);
        }
        if (score > existing.maxScore) {
          existing.maxScore = score;
          existing.documentId = docId;
        }
      }
    }

    const citations: Citation[] = Array.from(groupedCitationsMap.values()).map(item => {
      // Filter excerpts to only keep paragraphs relevant to the Q&A
      const relevantExcerpts = item.excerpts
        .map(excerpt => extractRelevantExcerpts(excerpt, query, answer))
        .filter(ex => ex.trim().length > 0);

      if (relevantExcerpts.length === 0) {
        return null;
      }

      // Join multiple excerpts with ellipses and spacing to show comprehensive detailed text
      const combinedExcerpt = relevantExcerpts.join('\n\n[...]\n\n');
      
      // Limit combined excerpt to 800 characters to keep cards structured but highly detailed
      const truncatedExcerpt = combinedExcerpt.length > 800 
        ? combinedExcerpt.substring(0, 800) + '...' 
        : combinedExcerpt;

      return {
        documentId: item.documentId,
        title: item.title,
        excerpt: truncatedExcerpt,
        score: item.maxScore
      };
    }).filter((c): c is Citation => c !== null);

    // 8. Compute confidence score as percentage
    const confidence = Math.min(Math.round(avgScore * 100), 99);

    return { answer, citations, confidence, followUpQuestions };
  }
};

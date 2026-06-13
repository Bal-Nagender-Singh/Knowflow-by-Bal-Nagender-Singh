import { GroqService } from '../services/groq.service';
import { prisma } from '../services/prisma';

export const SummaryAgent = {
  /**
   * Generates a structured summary for an ingested document and saves it.
   */
  async summarizeDocument(documentId: string): Promise<{
    summary: string;
    actionItems: string[];
    risks: string[];
  }> {
    const document = await prisma.document.findUnique({
      where: { id: documentId },
      select: { title: true, content: true },
    });

    if (!document) throw new Error('Document not found.');

    // Limit content to ~4000 chars to keep prompt manageable
    const contentSnippet = document.content.substring(0, 4000);

    const prompt = `You are an expert knowledge analyst. Analyze the following document and return a JSON response.

Document: "${document.title}"
Content:
${contentSnippet}

Return ONLY valid JSON with this exact structure:
{
  "summary": "A comprehensive 3-4 paragraph summary of the document",
  "keyPoints": ["point 1", "point 2", "point 3", "point 4", "point 5"],
  "actionItems": ["action 1", "action 2", "action 3"],
  "risks": ["risk 1", "risk 2"]
}`;

    const raw = await GroqService.chatCompletion([
      { role: 'user', content: prompt },
    ], 'llama-3.3-70b-versatile');

    // Extract JSON from response
    const match = raw.match(/\{[\s\S]*\}/);
    if (!match) throw new Error('Invalid summary response from LLM.');

    const jsonString = match[0];
    let parsed;
    try {
      parsed = JSON.parse(jsonString);
    } catch (e) {
      // Remove any control characters that may break JSON parsing
      const cleaned = jsonString.replace(/[\u0000-\u001F\u007F]/g, '');
      parsed = JSON.parse(cleaned);
    }

    // Persist to database
    await prisma.document.update({
      where: { id: documentId },
      data: {
        summary: parsed.summary,
        actionItems: JSON.stringify(parsed.actionItems || []),
        risks: JSON.stringify(parsed.risks || []),
      },
    });

    return {
      summary: parsed.summary,
      actionItems: parsed.actionItems || [],
      risks: parsed.risks || [],
    };
  },
};

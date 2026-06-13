import { GroqService } from '../services/groq.service';
import { prisma } from '../services/prisma';

export const DecisionMemoryAgent = {
  /**
   * Extracts decisions from a Slack thread and persists them.
   */
  async extractDecisions(
    threadText: string,
    source: string
  ): Promise<Array<{ decision: string; context: string }>> {
    const prompt = `You are analyzing a Slack conversation thread for organizational decisions.

Extract all concrete decisions, action items, and commitments made. Focus on:
- Deployment dates/schedules
- Policy changes
- Team assignments
- Technical decisions (e.g., "We chose PostgreSQL over MongoDB")
- Process changes
- Budget approvals
- Feature launches

Thread:
${threadText.substring(0, 3000)}

Return ONLY a JSON array. Each item should have:
- "decision": The specific decision made (concise, 1-2 sentences)
- "context": The surrounding context (1-2 sentences explaining why)

Example: [{"decision": "Deployment moved to Friday June 14", "context": "Due to unresolved security patches that need review before release"}]

If no clear decisions found, return an empty array: []`;

    const raw = await GroqService.chatCompletion(
      [{ role: 'user', content: prompt }],
      'llama-3.3-70b-versatile'
    );

    const match = raw.match(/\[[\s\S]*\]/);
    if (!match) return [];

    let decisions: Array<{ decision: string; context: string }> = [];
    try {
      decisions = JSON.parse(match[0]);
    } catch {
      return [];
    }

    // Store each decision in the database
    await Promise.all(
      decisions.map((d) =>
        prisma.decisionMemory.create({
          data: {
            decision: d.decision,
            context: d.context,
            source,
          },
        })
      )
    );

    console.log(`Extracted and stored ${decisions.length} decisions from ${source}.`);
    return decisions;
  },

  /**
   * Search decision memories by query.
   */
  async searchDecisions(query: string): Promise<any[]> {
    // Search by text match in decision or context
    return prisma.decisionMemory.findMany({
      where: {
        OR: [
          { decision: { contains: query, mode: 'insensitive' } },
          { context: { contains: query, mode: 'insensitive' } },
          { source: { contains: query, mode: 'insensitive' } },
        ],
      },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });
  },

  /**
   * Get all decision memories, newest first.
   */
  async getAllDecisions(limit = 50): Promise<any[]> {
    return prisma.decisionMemory.findMany({
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
  },
};

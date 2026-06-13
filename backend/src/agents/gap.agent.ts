import { prisma } from '../services/prisma';

export const GapAgent = {
  /**
   * Log a question as a knowledge gap.
   */
  async logGap(question: string): Promise<void> {
    const normalized = question.toLowerCase().trim();
    await prisma.knowledgeGap.upsert({
      where: { question: normalized },
      update: { frequency: { increment: 1 } },
      create: { question: normalized, frequency: 1 },
    });
  },

  /**
   * Fetch all open knowledge gaps, sorted by frequency.
   */
  async getGaps(): Promise<any[]> {
    return prisma.knowledgeGap.findMany({
      where: { resolved: false },
      orderBy: { frequency: 'desc' },
    });
  },

  /**
   * Mark a gap as resolved.
   */
  async resolveGap(id: string): Promise<void> {
    await prisma.knowledgeGap.update({
      where: { id },
      data: { resolved: true },
    });
  },

  /**
   * Get gap analytics: total, resolved, by frequency.
   */
  async getAnalytics(): Promise<{ total: number; resolved: number; open: number; topGaps: any[] }> {
    const [total, resolved, topGaps] = await Promise.all([
      prisma.knowledgeGap.count(),
      prisma.knowledgeGap.count({ where: { resolved: true } }),
      prisma.knowledgeGap.findMany({
        where: { resolved: false },
        orderBy: { frequency: 'desc' },
        take: 10,
      }),
    ]);

    return {
      total,
      resolved,
      open: total - resolved,
      topGaps,
    };
  },
};

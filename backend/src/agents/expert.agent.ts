import { prisma } from '../services/prisma';

export const ExpertAgent = {
  /**
   * Credits expertise to the document uploader based on its topic tags.
   */
  async creditExpertise(documentId: string): Promise<void> {
    const document = await prisma.document.findUnique({
      where: { id: documentId },
      include: { tags: true },
    });

    if (!document || !document.uploadedById) return;

    for (const tag of document.tags) {
      await prisma.expert.upsert({
        where: {
          userId_topic: {
            userId: document.uploadedById,
            topic: tag.name,
          },
        },
        update: {
          score: { increment: 1.0 },
        },
        create: {
          userId: document.uploadedById,
          topic: tag.name,
          score: 1.0,
        },
      });
    }

    console.log(`Expert credits applied for user ${document.uploadedById} on document ${documentId}`);
  },

  /**
   * Find top experts for a given topic.
   */
  async findExperts(topic: string): Promise<Array<{ user: any; score: number; topic: string }>> {
    const experts = await prisma.expert.findMany({
      where: {
        topic: {
          contains: topic,
          mode: 'insensitive',
        },
      },
      orderBy: { score: 'desc' },
      take: 10,
      include: {
        user: {
          select: { id: true, name: true, email: true, role: true },
        },
      },
    });

    return experts.map((e) => ({
      user: e.user,
      score: e.score,
      topic: e.topic,
    }));
  },

  /**
   * Get all expert scores grouped by user.
   */
  async getAllExperts(): Promise<any[]> {
    const experts = await prisma.expert.findMany({
      orderBy: { score: 'desc' },
      include: {
        user: {
          select: { id: true, name: true, email: true, role: true },
        },
      },
    });

    // Group by user
    const userMap = new Map<string, { user: any; topics: Array<{ topic: string; score: number }> }>();
    for (const e of experts) {
      const existing = userMap.get(e.userId);
      if (existing) {
        existing.topics.push({ topic: e.topic, score: e.score });
      } else {
        userMap.set(e.userId, {
          user: e.user,
          topics: [{ topic: e.topic, score: e.score }],
        });
      }
    }

    return Array.from(userMap.values());
  },
};

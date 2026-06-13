import { Request, Response } from 'express';
import { prisma } from '../services/prisma';

export const DashboardController = {
  /**
   * Returns aggregated metrics for the dashboard.
   */
  async getMetrics(req: Request, res: Response) {
    try {
      const [
        documentCount,
        totalMessages,
        openGaps,
        totalGaps,
        expertsCount,
        tags,
        recentDocs,
        decisions,
      ] = await Promise.all([
        prisma.document.count(),
        prisma.message.count({ where: { role: 'ASSISTANT' } }),
        prisma.knowledgeGap.count({ where: { resolved: false } }),
        prisma.knowledgeGap.count(),
        prisma.expert.count(),
        prisma.tag.findMany({
          include: { _count: { select: { documents: true } } },
          orderBy: { documents: { _count: 'desc' } },
          take: 10,
        }),
        prisma.document.findMany({
          orderBy: { createdAt: 'desc' },
          take: 5,
          select: { id: true, title: true, fileType: true, createdAt: true, scope: true },
        }),
        prisma.decisionMemory.count(),
      ]);

      // Knowledge Health Score: (answered / (answered + gaps)) * 100
      const answered = totalMessages;
      const healthScore =
        answered + openGaps === 0
          ? 100
          : Math.round((answered / (answered + openGaps)) * 100);

      // Coverage Score: (documents * 2) capped at 100
      const coverageScore = Math.min(documentCount * 2, 100);

      return res.status(200).json({
        data: {
          documentCount,
          questionsAnswered: answered,
          openGaps,
          totalGaps,
          expertsCount,
          decisionsLogged: decisions,
          healthScore,
          coverageScore,
          popularTags: tags.map((t) => ({
            name: t.name,
            count: t._count.documents,
          })),
          recentDocuments: recentDocs,
        },
      });
    } catch (error: any) {
      return res.status(500).json({ error: error.message });
    }
  },

  /**
   * Returns analytics data for charts.
   */
  async getAnalytics(req: Request, res: Response) {
    try {
      // Documents created per day (last 14 days)
      const fourteenDaysAgo = new Date();
      fourteenDaysAgo.setDate(fourteenDaysAgo.getDate() - 14);

      const [recentMessages, recentDocuments, topGaps] = await Promise.all([
        prisma.message.findMany({
          where: {
            role: 'ASSISTANT',
            createdAt: { gte: fourteenDaysAgo },
          },
          select: { createdAt: true },
          orderBy: { createdAt: 'asc' },
        }),
        prisma.document.findMany({
          where: { createdAt: { gte: fourteenDaysAgo } },
          select: { createdAt: true, fileType: true },
          orderBy: { createdAt: 'asc' },
        }),
        prisma.knowledgeGap.findMany({
          where: { resolved: false },
          orderBy: { frequency: 'desc' },
          take: 10,
        }),
      ]);

      return res.status(200).json({
        data: {
          recentMessages: recentMessages.map((m) => m.createdAt),
          recentDocuments: recentDocuments.map((d) => ({
            date: d.createdAt,
            type: d.fileType,
          })),
          topGaps,
        },
      });
    } catch (error: any) {
      return res.status(500).json({ error: error.message });
    }
  },
};

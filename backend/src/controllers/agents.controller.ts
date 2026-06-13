import { Request, Response } from 'express';
import { SummaryAgent } from '../agents/summary.agent';
import { TaggingAgent } from '../agents/tagging.agent';
import { ExpertAgent } from '../agents/expert.agent';
import { GapAgent } from '../agents/gap.agent';
import { DecisionMemoryAgent } from '../agents/decision-memory.agent';
import { GroqService } from '../services/groq.service';
import { prisma } from '../services/prisma';

export const AgentsController = {
  /** Summarize a specific document */
  async summarizeDocument(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const result = await SummaryAgent.summarizeDocument(id);
      return res.status(200).json({ data: result });
    } catch (error: any) {
      return res.status(500).json({ error: error.message });
    }
  },

  /** Tag a specific document */
  async tagDocument(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const tags = await TaggingAgent.tagDocument(id);
      return res.status(200).json({ data: { tags } });
    } catch (error: any) {
      return res.status(500).json({ error: error.message });
    }
  },

  /** Generate FAQs for a document */
  async generateFAQs(req: Request, res: Response) {
    try {
      const { id } = req.params;

      const document = await prisma.document.findUnique({
        where: { id },
        select: { title: true, content: true },
      });

      if (!document) return res.status(404).json({ error: 'Document not found.' });

      const contentSnippet = document.content.substring(0, 3500);

      const prompt = `Generate 10 insightful frequently asked questions (FAQs) for this document, along with brief answers.

Document: "${document.title}"
Content:
${contentSnippet}

Return ONLY a JSON array with this structure:
[
  {"question": "...", "answer": "..."},
  ...
]`;

      const raw = await GroqService.chatCompletion(
        [{ role: 'user', content: prompt }],
        'llama-3.3-70b-versatile'
      );

      const match = raw.match(/\[[\s\S]*\]/);
      if (!match) return res.status(500).json({ error: 'Failed to generate FAQs.' });

      const faqs = JSON.parse(match[0]);

      // Persist FAQs to the document
      await prisma.document.update({
        where: { id },
        data: { faqs: JSON.stringify(faqs) },
      });

      return res.status(200).json({ data: { faqs } });
    } catch (error: any) {
      return res.status(500).json({ error: error.message });
    }
  },

  /** Run full agent pipeline on a document (summary + tags + FAQs + expert credit) */
  async runFullPipeline(req: Request, res: Response) {
    try {
      const { id } = req.params;

      console.log(`Running full agent pipeline on document ${id}...`);

      const [summary, tags] = await Promise.all([
        SummaryAgent.summarizeDocument(id),
        TaggingAgent.tagDocument(id),
      ]);

      // After tagging, credit expertise
      await ExpertAgent.creditExpertise(id);

      // Generate FAQs
      const document = await prisma.document.findUnique({
        where: { id },
        select: { title: true, content: true },
      });

      let faqs: any[] = [];
      if (document) {
        const contentSnippet = document.content.substring(0, 3500);
        const prompt = `Generate 10 FAQs with answers for this document.
Document: "${document.title}"
Content: ${contentSnippet}
Return ONLY a JSON array: [{"question":"...","answer":"..."}]`;

        try {
          const raw = await GroqService.chatCompletion(
            [{ role: 'user', content: prompt }],
            'llama-3.3-70b-versatile'
          );
          const match = raw.match(/\[[\s\S]*\]/);
          if (match) {
            faqs = JSON.parse(match[0]);
            await prisma.document.update({
              where: { id },
              data: { faqs: JSON.stringify(faqs) },
            });
          }
        } catch {
          // FAQ generation non-critical
        }
      }

      return res.status(200).json({
        data: { summary, tags, faqCount: faqs.length },
      });
    } catch (error: any) {
      console.error('Pipeline error:', error);
      return res.status(500).json({ error: error.message });
    }
  },

  /** Find experts for a topic */
  async findExperts(req: Request, res: Response) {
    try {
      const { topic } = req.query as { topic?: string };
      if (!topic) {
        const all = await ExpertAgent.getAllExperts();
        return res.status(200).json({ data: all });
      }
      const experts = await ExpertAgent.findExperts(topic);
      return res.status(200).json({ data: experts });
    } catch (error: any) {
      return res.status(500).json({ error: error.message });
    }
  },

  /** Get knowledge gaps */
  async getGaps(req: Request, res: Response) {
    try {
      const analytics = await GapAgent.getAnalytics();
      const gaps = await GapAgent.getGaps();
      return res.status(200).json({ data: { ...analytics, gaps } });
    } catch (error: any) {
      return res.status(500).json({ error: error.message });
    }
  },

  /** Resolve a knowledge gap */
  async resolveGap(req: Request, res: Response) {
    try {
      const { id } = req.params;
      await GapAgent.resolveGap(id);
      return res.status(200).json({ message: 'Gap resolved.' });
    } catch (error: any) {
      return res.status(500).json({ error: error.message });
    }
  },

  /** Extract decisions from pasted Slack thread */
  async extractDecisions(req: Request, res: Response) {
    try {
      const { threadText, source } = req.body;
      if (!threadText) return res.status(400).json({ error: 'threadText is required.' });

      const decisions = await DecisionMemoryAgent.extractDecisions(
        threadText,
        source || 'Manual Import'
      );
      return res.status(200).json({ data: { decisions } });
    } catch (error: any) {
      return res.status(500).json({ error: error.message });
    }
  },

  /** Search decisions */
  async searchDecisions(req: Request, res: Response) {
    try {
      const { q } = req.query as { q?: string };
      if (!q) {
        const all = await DecisionMemoryAgent.getAllDecisions();
        return res.status(200).json({ data: all });
      }
      const results = await DecisionMemoryAgent.searchDecisions(q);
      return res.status(200).json({ data: results });
    } catch (error: any) {
      return res.status(500).json({ error: error.message });
    }
  },
};

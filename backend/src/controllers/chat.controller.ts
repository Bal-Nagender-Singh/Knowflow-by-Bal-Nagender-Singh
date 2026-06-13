import { Request, Response } from 'express';
import { prisma } from '../services/prisma';
import { RetrievalAgent } from '../agents/retrieval.agent';

export const ChatController = {
  /**
   * Create a new conversation.
   */
  async createConversation(req: Request, res: Response) {
    try {
      const { title } = req.body;
      const user = await prisma.user.findFirst();
      if (!user) return res.status(500).json({ error: 'No user found.' });

      const conversation = await prisma.conversation.create({
        data: {
          userId: user.id,
          title: title || 'New Conversation',
        },
      });

      return res.status(201).json({ data: conversation });
    } catch (error: any) {
      return res.status(500).json({ error: error.message });
    }
  },

  /**
   * List all conversations for the default user.
   */
  async listConversations(req: Request, res: Response) {
    try {
      const user = await prisma.user.findFirst();
      if (!user) return res.status(500).json({ error: 'No user found.' });

      const conversations = await prisma.conversation.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: 'desc' },
        include: { _count: { select: { messages: true } } },
      });

      return res.status(200).json({ data: conversations });
    } catch (error: any) {
      return res.status(500).json({ error: error.message });
    }
  },

  /**
   * Send a message and get an AI-powered RAG response.
   */
  async sendMessage(req: Request, res: Response) {
    try {
      const { conversationId } = req.params;
      const { content, scope } = req.body;

      if (!content) return res.status(400).json({ error: 'Message content is required.' });

      // Verify conversation exists
      const conversation = await prisma.conversation.findUnique({
        where: { id: conversationId },
        include: { messages: { orderBy: { createdAt: 'asc' } } },
      });

      if (!conversation) return res.status(404).json({ error: 'Conversation not found.' });

      // Save user message
      await prisma.message.create({
        data: {
          conversationId,
          role: 'USER',
          content,
        },
      });

      // Build conversation history for multi-turn context
      const history = conversation.messages.slice(-10).map((m) => ({
        role: (m.role === 'USER' ? 'user' : 'assistant') as 'user' | 'assistant',
        content: m.content,
      }));

      // Run RAG retrieval
      const result = await RetrievalAgent.retrieve(content, history, scope);

      // Save assistant message with citations and confidence
      const assistantMessage = await prisma.message.create({
        data: {
          conversationId,
          role: 'ASSISTANT',
          content: result.answer,
          citations: JSON.stringify(result.citations),
          confidence: result.confidence,
        },
      });

      // Update conversation title on first message
      if (conversation.messages.length === 0) {
        await prisma.conversation.update({
          where: { id: conversationId },
          data: { title: content.substring(0, 60) + (content.length > 60 ? '...' : '') },
        });
      }

      return res.status(200).json({
        data: {
          message: assistantMessage,
          citations: result.citations,
          confidence: result.confidence,
          followUpQuestions: result.followUpQuestions,
        },
      });
    } catch (error: any) {
      console.error('Error in sendMessage:', error);
      return res.status(500).json({ error: error.message });
    }
  },

  /**
   * Get full conversation with messages.
   */
  async getConversation(req: Request, res: Response) {
    try {
      const { conversationId } = req.params;
      const conversation = await prisma.conversation.findUnique({
        where: { id: conversationId },
        include: { messages: { orderBy: { createdAt: 'asc' } } },
      });
      if (!conversation) return res.status(404).json({ error: 'Conversation not found.' });
      return res.status(200).json({ data: conversation });
    } catch (error: any) {
      return res.status(500).json({ error: error.message });
    }
  },

  /**
   * Delete a conversation.
   */
  async deleteConversation(req: Request, res: Response) {
    try {
      const { conversationId } = req.params;
      await prisma.conversation.delete({ where: { id: conversationId } });
      return res.status(200).json({ message: 'Conversation deleted.' });
    } catch (error: any) {
      return res.status(500).json({ error: error.message });
    }
  },
};

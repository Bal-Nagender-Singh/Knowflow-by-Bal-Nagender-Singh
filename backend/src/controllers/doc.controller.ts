import { Request, Response } from 'express';
import { prisma } from '../services/prisma';
import { IngestionAgent } from '../agents/ingestion.agent';
import { QdrantService } from '../services/qdrant.service';
import { DecisionMemoryAgent } from '../agents/decision-memory.agent';

export const DocController = {
  /**
   * Upload and process a PDF, DOCX, or TXT file.
   */
  async uploadFile(req: Request, res: Response) {
    try {
      const file = req.file;
      const { scope, uploadedById, teamId } = req.body;
      
      if (!file) {
        return res.status(400).json({ error: 'No file uploaded.' });
      }

      // Check file extension
      const originalName = file.originalname;
      const extension = originalName.split('.').pop()?.toUpperCase();
      let fileType: 'PDF' | 'DOCX' | 'TXT';
      
      if (extension === 'PDF') {
        fileType = 'PDF';
      } else if (extension === 'DOCX' || extension === 'DOC') {
        fileType = 'DOCX';
      } else if (extension === 'TXT') {
        fileType = 'TXT';
      } else {
        return res.status(400).json({ error: 'Unsupported file type. Use PDF, DOCX, or TXT.' });
      }
      
      // Get user
      let user = await prisma.user.findFirst();
      if (!user) {
        return res.status(500).json({ error: 'No user registered. Run seeding.' });
      }
      
      const userId = uploadedById || user.id;
      const actualTeamId = teamId || user.teamId || undefined;

      console.log(`Ingesting file ${originalName} as ${fileType}...`);
      const result = await IngestionAgent.ingestFile(
        originalName,
        fileType,
        file.buffer,
        scope || 'ORGANIZATION',
        userId,
        actualTeamId
      );
      
      return res.status(201).json({
        message: 'File ingested successfully.',
        data: result
      });
    } catch (error: any) {
      console.error('Error in uploadFile:', error);
      return res.status(500).json({ error: error.message || 'Error processing document upload.' });
    }
  },

  /**
   * Ingest and scrape a web page URL.
   */
  async ingestURL(req: Request, res: Response) {
    try {
      const { url, scope, uploadedById, teamId } = req.body;
      
      if (!url) {
        return res.status(400).json({ error: 'URL is required.' });
      }
      
      // Get user
      let user = await prisma.user.findFirst();
      if (!user) {
        return res.status(500).json({ error: 'No user registered.' });
      }
      
      const userId = uploadedById || user.id;
      const actualTeamId = teamId || user.teamId || undefined;

      console.log(`Ingesting URL: ${url}...`);
      const result = await IngestionAgent.ingestURL(
        url,
        scope || 'ORGANIZATION',
        userId,
        actualTeamId
      );
      
      return res.status(201).json({
        message: 'URL ingested successfully.',
        data: result
      });
    } catch (error: any) {
      console.error('Error in ingestURL:', error);
      return res.status(500).json({ error: error.message || 'Error processing URL.' });
    }
  },

  /**
   * Ingest pasted Slack thread content.
   */
  async ingestSlackThread(req: Request, res: Response) {
    try {
      const { channelName, threadText, scope, uploadedById, teamId } = req.body;
      
      if (!channelName || !threadText) {
        return res.status(400).json({ error: 'Channel name and Slack thread text are required.' });
      }
      
      // Get user
      let user = await prisma.user.findFirst();
      if (!user) {
        return res.status(500).json({ error: 'No user registered.' });
      }
      
      const userId = uploadedById || user.id;
      const actualTeamId = teamId || user.teamId || undefined;

      console.log(`Ingesting Slack thread for channel: ${channelName}...`);
      const result = await IngestionAgent.ingestSlackThread(
        channelName,
        threadText,
        scope || 'ORGANIZATION',
        userId,
        actualTeamId
      );

      // Automatically trigger Decision Memory Agent
      try {
        console.log(`Automatically running Decision Agent on new Slack thread for channel: #${channelName}...`);
        await DecisionMemoryAgent.extractDecisions(threadText, `Slack Thread #${channelName}`);
      } catch (decErr) {
        console.error('Decision extraction warning:', decErr);
      }
      
      return res.status(201).json({
        message: 'Slack thread ingested successfully.',
        data: result
      });
    } catch (error: any) {
      console.error('Error in ingestSlackThread:', error);
      return res.status(500).json({ error: error.message || 'Error processing Slack thread.' });
    }
  },

  /**
   * Fetch a list of all documents.
   */
  async listDocuments(req: Request, res: Response) {
    try {
      const documents = await prisma.document.findMany({
        orderBy: {
          createdAt: 'desc'
        },
        include: {
          uploadedBy: {
            select: {
              name: true,
              email: true
            }
          },
          tags: true,
          _count: {
            select: {
              chunks: true
            }
          }
        }
      });
      
      return res.status(200).json({ data: documents });
    } catch (error: any) {
      console.error('Error listing documents:', error);
      return res.status(500).json({ error: 'Failed to fetch documents.' });
    }
  },

  /**
   * Fetch document details.
   */
  async getDocumentDetail(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const document = await prisma.document.findUnique({
        where: { id },
        include: {
          uploadedBy: {
            select: {
              name: true
            }
          },
          tags: true,
          chunks: true
        }
      });
      
      if (!document) {
        return res.status(404).json({ error: 'Document not found.' });
      }
      
      return res.status(200).json({ data: document });
    } catch (error: any) {
      console.error('Error getting document detail:', error);
      return res.status(500).json({ error: 'Failed to fetch document details.' });
    }
  },

  /**
   * Delete a document.
   */
  async deleteDocument(req: Request, res: Response) {
    try {
      const { id } = req.params;
      
      const doc = await prisma.document.findUnique({
        where: { id }
      });
      
      if (!doc) {
        return res.status(404).json({ error: 'Document not found.' });
      }
      
      // Delete vectors from Qdrant Cloud
      await QdrantService.deleteDocumentVectors(id);
      
      // Cascade delete is handled by database ON DELETE CASCADE in Prisma schema
      await prisma.document.delete({
        where: { id }
      });
      
      return res.status(200).json({ message: 'Document deleted successfully.' });
    } catch (error: any) {
      console.error('Error deleting document:', error);
      return res.status(500).json({ error: 'Failed to delete document.' });
    }
  }
};

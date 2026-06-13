import { App, ExpressReceiver } from '@slack/bolt';
import { RetrievalAgent } from '../agents/retrieval.agent';
import { prisma } from './prisma';
import { ExpertAgent } from '../agents/expert.agent';
import { DecisionMemoryAgent } from '../agents/decision-memory.agent';
import dotenv from 'dotenv';

dotenv.config();

let slackApp: App | null = null;
let slackReceiver: ExpressReceiver | null = null;

export const SlackService = {
  /**
   * Initializes Slack Bolt app with express receiver.
   */
  init(expressApp: any): void {
    const signingSecret = process.env.SLACK_SIGNING_SECRET;
    const botToken = process.env.SLACK_BOT_TOKEN;

    if (
      !signingSecret || 
      !botToken || 
      botToken.includes('your-slack') || 
      signingSecret.includes('your_slack')
    ) {
      console.warn('⚠️ Slack credentials (SLACK_SIGNING_SECRET / SLACK_BOT_TOKEN) are missing or placeholders. Slack bot integration is disabled.');
      return;
    }

    slackReceiver = new ExpressReceiver({
      signingSecret,
      processBeforeResponse: true,
    });

    slackApp = new App({
      token: botToken,
      receiver: slackReceiver,
    });

    // Mount Slack endpoint into Express
    expressApp.use('/slack/events', slackReceiver.router);

    // Register handlers
    this.registerCommands();
    this.registerEvents();

    console.log('⚡ Slack Bot Service initialized and endpoint mounted at /slack/events');
  },

  registerCommands(): void {
    if (!slackApp) return;

    // Command: /ask <query>
    slackApp.command('/ask', async ({ command, ack, respond }) => {
      await ack();
      try {
        const query = command.text;
        if (!query.trim()) {
          await respond({ text: 'Please provide a question. Usage: `/ask <your question>`' });
          return;
        }

        await respond({ text: `Thinking about "${query}"...` });

        // Retrieve using RetrievalAgent
        const result = await RetrievalAgent.retrieve(query, [], 'ORGANIZATION');

        let text = `*Answer:* ${result.answer}\n\n`;
        if (result.citations.length > 0) {
          text += `*Sources cited:*\n`;
          result.citations.forEach((c) => {
            text += `• _${c.title}_ (Match: ${Math.round(c.score * 100)}%)\n`;
          });
        }
        text += `\n_Confidence score: ${result.confidence}%_`;

        await respond({
          text,
          response_type: 'in_channel', // shows to everyone in channel
        });
      } catch (err: any) {
        await respond({ text: `Error processing question: ${err.message}` });
      }
    });

    // Command: /summarize <doc_title>
    slackApp.command('/summarize', async ({ command, ack, respond }) => {
      await ack();
      try {
        const docTitle = command.text;
        if (!docTitle.trim()) {
          await respond({ text: 'Please specify a document title to summarize.' });
          return;
        }

        // Find matching document
        const document = await prisma.document.findFirst({
          where: { title: { contains: docTitle, mode: 'insensitive' } },
        });

        if (!document) {
          await respond({ text: `Could not find document matching title: "${docTitle}"` });
          return;
        }

        let summaryText = `*Summary of "${document.title}":*\n${document.summary || 'No summary generated yet.'}\n\n`;
        if (document.actionItems) {
          const acts = JSON.parse(document.actionItems);
          if (acts.length > 0) {
            summaryText += `*Key Action Items:*\n` + acts.map((a: string) => `• ${a}`).join('\n') + `\n\n`;
          }
        }

        await respond({
          text: summaryText,
          response_type: 'in_channel',
        });
      } catch (err: any) {
        await respond({ text: `Error summarizing: ${err.message}` });
      }
    });

    // Command: /find-expert <topic>
    slackApp.command('/find-expert', async ({ command, ack, respond }) => {
      await ack();
      try {
        const topic = command.text;
        if (!topic.trim()) {
          await respond({ text: 'Please specify a topic. Usage: `/find-expert <topic>`' });
          return;
        }

        const experts = await ExpertAgent.findExperts(topic);
        if (experts.length === 0) {
          await respond({ text: `No experts found for topic: "${topic}"` });
          return;
        }

        let text = `*Top Experts for "${topic}":*\n`;
        experts.forEach((e, idx) => {
          text += `${idx + 1}. *${e.user.name}* (${e.user.email}) - Score: ${e.score} pts (matching context: "${e.topic}")\n`;
        });

        await respond({ text, response_type: 'in_channel' });
      } catch (err: any) {
        await respond({ text: `Error finding expert: ${err.message}` });
      }
    });
  },

  registerEvents(): void {
    if (!slackApp) return;

    // Listen for direct mentions to the app/bot
    slackApp.event('app_mention', async ({ event, say }) => {
      try {
        // Strip the bot mention username
        const query = event.text.replace(/<@.*?>/g, '').trim();
        if (!query) {
          await say({ text: 'Hello! Ask me any workspace question, and I will check the knowledge base.' });
          return;
        }

        // Retrieve using RetrievalAgent
        const result = await RetrievalAgent.retrieve(query, [], 'ORGANIZATION');

        let text = `Hi <@${event.user}>, here is what I found:\n\n*Answer:* ${result.answer}\n\n`;
        if (result.citations.length > 0) {
          text += `*Sources cited:*\n`;
          result.citations.forEach((c) => {
            text += `• _${c.title}_ (Match: ${Math.round(c.score * 100)}%)\n`;
          });
        }

        await say({
          text,
          thread_ts: event.thread_ts || event.ts, // reply in thread if event is in thread
        });
      } catch (err: any) {
        await say({ text: `Error: ${err.message}` });
      }
    });

    // Listen to all public messages to auto-log decisions from threads if configured
    slackApp.message(async ({ message, client }) => {
      // If message is in a thread, we can check if the thread was concluded.
      // In a real application, we would check if a emoji reactions are added or check thread conclusion.
      // To satisfy decision extractor agent, we can automatically inspect messages that contain tags like [decision] or similar
      const msg = message as any;
      if (msg.text && (msg.text.toLowerCase().includes('[decision]') || msg.text.toLowerCase().includes('we decided'))) {
        try {
          await DecisionMemoryAgent.extractDecisions(
            msg.text,
            `Slack Channel: ${msg.channel}`
          );
          await client.reactions.add({
            channel: msg.channel,
            name: 'brain',
            timestamp: msg.ts,
          });
        } catch (err) {
          console.error('Auto decision logging error:', err);
        }
      }
    });
  },
};

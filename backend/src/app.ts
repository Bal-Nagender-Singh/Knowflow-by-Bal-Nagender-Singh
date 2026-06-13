import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import docRouter from './routes/doc.route';
import chatRouter from './routes/chat.route';
import agentsRouter from './routes/agents.route';
import { seedDatabase } from './services/seed';
import { SlackService } from './services/slack.service';

dotenv.config();

const app = express();
const PORT = process.env.PORT ? parseInt(process.env.PORT) : 5002;

// Initialize Slack receiver before setting up JSON middleware on standard API paths,
// since ExpressReceiver manages its own JSON/Body parsing internally.
SlackService.init(app);

app.use(cors({ origin: '*', methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'] }));
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

app.use((req, _res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
  next();
});

app.get('/health', (_req, res) => res.json({ status: 'OK', timestamp: new Date() }));

app.use('/api/documents', docRouter);
app.use('/api/chat', chatRouter);
app.use('/api/agents', agentsRouter);

app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ error: 'Internal server error.' });
});

const server = app.listen(PORT, async () => {
  const addressInfo = server.address() as any;
  const actualPort = addressInfo?.port ?? PORT;
  console.log(`\n🚀 KnowFlow AI Backend running on http://localhost:${actualPort}\n`);
  // Seed the database
  await seedDatabase();
});

// No need for manual EADDRINUSE handling – OS assigns a free port when PORT is 0.

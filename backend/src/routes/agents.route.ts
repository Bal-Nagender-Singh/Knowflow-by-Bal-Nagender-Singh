import { Router } from 'express';
import { AgentsController } from '../controllers/agents.controller';
import { DashboardController } from '../controllers/dashboard.controller';

const router = Router();

// Document-level agent actions
router.post('/documents/:id/summarize', AgentsController.summarizeDocument);
router.post('/documents/:id/tag', AgentsController.tagDocument);
router.post('/documents/:id/faqs', AgentsController.generateFAQs);
router.post('/documents/:id/pipeline', AgentsController.runFullPipeline);

// Expert finder
router.get('/experts', AgentsController.findExperts);

// Knowledge gaps
router.get('/gaps', AgentsController.getGaps);
router.patch('/gaps/:id/resolve', AgentsController.resolveGap);

// Decision memory
router.post('/decisions/extract', AgentsController.extractDecisions);
router.get('/decisions', AgentsController.searchDecisions);

// Dashboard
router.get('/dashboard/metrics', DashboardController.getMetrics);
router.get('/dashboard/analytics', DashboardController.getAnalytics);

export default router;

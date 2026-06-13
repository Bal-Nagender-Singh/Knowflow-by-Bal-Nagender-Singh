import { Router } from 'express';
import multer from 'multer';
import { DocController } from '../controllers/doc.controller';

const upload = multer({ storage: multer.memoryStorage() });
const router = Router();

// Ingestion endpoints
router.post('/upload', upload.single('file'), DocController.uploadFile);
router.post('/url', DocController.ingestURL);
router.post('/slack', DocController.ingestSlackThread);

// Listing & Detail endpoints
router.get('/', DocController.listDocuments);
router.get('/:id', DocController.getDocumentDetail);
router.delete('/:id', DocController.deleteDocument);

export default router;

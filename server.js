import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  analyzeLegalProblem,
  connectWithJury,
  getCases,
  getDocuments,
  getEvidence,
  getMe,
  getSystemStatus,
  legalChat,
  login,
  loginAsDemo,
  register,
  saveDocument,
  saveEvidence,
} from './server/controllers.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const app = express();
const port = Number(process.env.PORT || 3001);

app.use(cors());
app.use(express.json());

app.post('/api/register', register);
app.post('/api/login', login);
app.post('/api/auth/demo', loginAsDemo);
app.get('/api/auth/me', getMe);
app.get('/api/system/status', getSystemStatus);
app.post('/api/jury/connect', connectWithJury);
app.post('/api/legal/chat', legalChat);
app.post('/api/legal/analyze', analyzeLegalProblem);
app.get('/api/cases', getCases);
app.get('/api/documents', getDocuments);
app.get('/api/evidence', getEvidence);
app.post('/api/legal/document', saveDocument);
app.post('/api/evidence', saveEvidence);

const distPath = path.join(__dirname, 'dist');
app.use(express.static(distPath));

app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api/')) {
    return next();
  }

  return res.sendFile(path.join(distPath, 'index.html'));
});

app.listen(port, () => {
  console.log(`Server running at http://localhost:${port}/`);
});

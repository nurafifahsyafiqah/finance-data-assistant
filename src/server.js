import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { createAssistant } from './assistant.js';

const STATIC = {
  '/': ['index.html', 'text/html; charset=utf-8'],
  '/app.js': ['app.js', 'text/javascript; charset=utf-8'],
  '/style.css': ['style.css', 'text/css; charset=utf-8'],
};

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

async function readQuestion(req) {
  if (!req.headers['content-type']?.startsWith('application/json')) throw new HttpError(415, 'Send JSON.');
  const parts = [];
  let size = 0;
  for await (const part of req) {
    size += part.length;
    if (size > 10_000) throw new HttpError(413, 'That is too large.');
    parts.push(part);
  }
  let question;
  try {
    question = JSON.parse(Buffer.concat(parts).toString('utf8'))?.question;
  } catch {
    throw new HttpError(400, 'The request is not valid JSON.');
  }
  if (typeof question !== 'string' || !question.trim()) throw new HttpError(400, 'Enter a question.');
  if (question.length > 500) throw new HttpError(400, 'Keep the question under 500 characters.');
  return question.trim();
}

export function createApp(assistant) {
  return createServer(async (req, res) => {
    const send = (status, type, body) => {
      res.writeHead(status, { 'content-type': type, 'content-security-policy': "default-src 'self'", 'x-content-type-options': 'nosniff' });
      res.end(body);
    };
    const json = (status, value) => send(status, 'application/json', JSON.stringify(value));
    try {
      const path = req.url.split('?')[0];
      if (req.method === 'GET' && Object.hasOwn(STATIC, path)) {
        const [file, type] = STATIC[path];
        return send(200, type, await readFile(new URL(`../public/${file}`, import.meta.url)));
      }
      if (req.method === 'GET' && path === '/api/status') return json(200, { mode: assistant.mode, samples: assistant.samples });
      if (req.method === 'POST' && path === '/api/questions') return json(200, await assistant.ask(await readQuestion(req)));
      throw new HttpError(404, 'Not found.');
    } catch (error) {
      if (error instanceof HttpError) return json(error.status, { error: error.message });
      console.error(error); // details go to the log, not to the browser
      json(502, { error: 'The question could not be answered. Check the server log.' });
    }
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const assistant = await createAssistant({
    apiKey: process.env.ANTHROPIC_API_KEY,
    model: process.env.ANTHROPIC_MODEL || 'claude-haiku-5-5',
  });
  const port = Number(process.env.PORT) || 3001;
  createApp(assistant).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port} (${assistant.mode} mode)`));
}

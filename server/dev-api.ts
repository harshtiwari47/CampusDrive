import 'dotenv/config';
import { createServer } from 'node:http';
import { handleApiRequest } from './router.ts';

const PORT = Number(process.env.API_PORT || 3001);

const server = createServer(async (req, res) => {
  try {
    const host = req.headers.host || `localhost:${PORT}`;
    const url = new URL(req.url || '/', `http://${host}`);

    const chunks: Buffer[] = [];
    for await (const chunk of req) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    const body = chunks.length > 0 ? Buffer.concat(chunks) : undefined;

    const headers = new Headers();
    for (const [key, value] of Object.entries(req.headers)) {
      if (value !== undefined) {
        headers.set(key, Array.isArray(value) ? value.join(', ') : value);
      }
    }

    const webRequest = new Request(url.toString(), {
      method: req.method,
      headers,
      body: req.method && !['GET', 'HEAD'].includes(req.method.toUpperCase()) ? body : undefined,
    });

    const webResponse = await handleApiRequest(webRequest);

    res.statusCode = webResponse.status;
    webResponse.headers.forEach((value, key) => {
      res.setHeader(key, value);
    });

    const arrayBuffer = await webResponse.arrayBuffer();
    res.end(Buffer.from(arrayBuffer));
  } catch (err) {
    console.error('[Dev API Server Error]', err);
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: { code: 'INTERNAL_ERROR', message: 'Local API adapter failure.' } }));
  }
});

server.listen(PORT, () => {
  console.log(`[CampusDrive API] Listening on http://localhost:${PORT}`);
});

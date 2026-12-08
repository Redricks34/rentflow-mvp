import http from 'node:http';
import { PropertyController } from './controllers/PropertyController.ts';

export function startPropertyService(port = Number(process.env.PORT ?? 4002)): Promise<http.Server> {
  const controller = new PropertyController();
  const server = http.createServer(async (req, res) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    if (req.method === 'GET' && req.url === '/health') {
      res.end(JSON.stringify({ status: 'ok', service: 'property-service', db: 'mongodb://property_db' }));
      return;
    }
    try {
      const chunks: Buffer[] = [];
      for await (const c of req) chunks.push(c as Buffer);
      const body = chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {};
      if (req.method === 'POST' && req.url === '/internal/properties/query') {
        res.end(JSON.stringify(await controller.list(body.filter)));
        return;
      }
      if (req.method === 'POST' && req.url === '/internal/properties/get') {
        res.end(JSON.stringify(await controller.getById(body.id)));
        return;
      }
      if (req.method === 'POST' && req.url === '/internal/properties/create') {
        res.statusCode = 201;
        res.end(JSON.stringify(await controller.create(body)));
        return;
      }
      res.statusCode = 404;
      res.end(JSON.stringify({ error: 'Not Found' }));
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Internal error';
      res.statusCode = msg.startsWith('NOT_FOUND') ? 404 : 400;
      res.end(JSON.stringify({ error: msg }));
    }
  });
  return new Promise((resolve) => {
    server.listen(port, '127.0.0.1', () => {
      console.log(`[property-service] MVC + MongoDB (property_db) + Cache-Aside listening on http://127.0.0.1:${port}`);
      resolve(server);
    });
  });
}

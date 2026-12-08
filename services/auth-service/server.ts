import http from 'node:http';
import { AuthController } from './controllers/AuthController.ts';

export function startAuthService(port = Number(process.env.PORT ?? 4001)): Promise<http.Server> {
  const controller = new AuthController();
  const server = http.createServer(async (req, res) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    if (req.method === 'GET' && req.url === '/health') {
      res.end(JSON.stringify({ status: 'ok', service: 'auth-service', db: 'mongodb://auth_db' }));
      return;
    }
    try {
      const chunks: Buffer[] = [];
      for await (const c of req) chunks.push(c as Buffer);
      const body = chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {};
      if (req.method === 'POST' && req.url === '/internal/register') {
        res.statusCode = 201;
        res.end(JSON.stringify(await controller.register(body)));
        return;
      }
      if (req.method === 'POST' && req.url === '/internal/login') {
        res.end(JSON.stringify(await controller.login(body.email, body.password)));
        return;
      }
      if (req.method === 'GET' && req.url === '/internal/me') {
        res.end(JSON.stringify(await controller.me(req.headers.authorization)));
        return;
      }
      res.statusCode = 404;
      res.end(JSON.stringify({ error: 'Not Found' }));
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Internal error';
      res.statusCode = msg.startsWith('CONFLICT') ? 409 : msg.startsWith('UNAUTHORIZED') ? 401 : 400;
      res.end(JSON.stringify({ error: msg }));
    }
  });
  return new Promise((resolve) => {
    server.listen(port, '127.0.0.1', () => {
      console.log(`[auth-service] MVC + MongoDB (auth_db) listening on http://127.0.0.1:${port}`);
      resolve(server);
    });
  });
}

import http from 'node:http';
import { BookingController } from './controllers/BookingController.ts';

export function startBookingService(port = Number(process.env.PORT ?? 4003)): Promise<http.Server> {
  const controller = new BookingController();
  const server = http.createServer(async (req, res) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    if (req.method === 'GET' && req.url === '/health') {
      res.end(JSON.stringify({ status: 'ok', service: 'booking-service', db: 'mongodb://booking_db' }));
      return;
    }
    try {
      const chunks: Buffer[] = [];
      for await (const c of req) chunks.push(c as Buffer);
      const body = chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {};
      if (req.method === 'POST' && req.url === '/internal/bookings/create') {
        res.statusCode = 201;
        res.end(JSON.stringify(await controller.create(body)));
        return;
      }
      if (req.method === 'POST' && req.url === '/internal/bookings/query') {
        res.end(JSON.stringify(await controller.list(body)));
        return;
      }
      if (req.method === 'POST' && req.url === '/internal/bookings/status') {
        res.end(JSON.stringify(await controller.updateStatus(body.bookingId, body.status)));
        return;
      }
      if (req.method === 'POST' && req.url === '/internal/payments/pay') {
        res.end(JSON.stringify(await controller.payInvoice(body.paymentId)));
        return;
      }
      res.statusCode = 404;
      res.end(JSON.stringify({ error: 'Not Found' }));
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Internal error';
      res.statusCode = msg.startsWith('CONFLICT') ? 409 : msg.startsWith('NOT_FOUND') ? 404 : 400;
      res.end(JSON.stringify({ error: msg }));
    }
  });
  return new Promise((resolve) => {
    server.listen(port, '127.0.0.1', () => {
      console.log(`[booking-service] MVC + MongoDB (booking_db) listening on http://127.0.0.1:${port}`);
      resolve(server);
    });
  });
}

import { startAuthService } from './services/auth-service/server.ts';
import { startPropertyService } from './services/property-service/server.ts';
import { startBookingService } from './services/booking-service/server.ts';
import { startApiGateway } from './gateway/src/gateway.ts';

async function bootstrap() {
  console.log('==================================================================');
  console.log(' RentFlow MVP — TypeScript + GraphQL + MongoDB + MVC Microservices');
  console.log('==================================================================');
  await startAuthService(4001);
  await startPropertyService(4002);
  await startBookingService(4003);
  await startApiGateway({
    port: 4000,
    authUrl: 'http://127.0.0.1:4001',
    propertyUrl: 'http://127.0.0.1:4002',
    bookingUrl: 'http://127.0.0.1:4003',
  });
  console.log('[cluster] All 4 services are UP. Web UI: http://127.0.0.1:4000 | GraphQL: http://127.0.0.1:4000/graphql');
}

bootstrap().catch((err) => {
  console.error('[cluster] Fatal startup error:', err);
  process.exit(1);
});

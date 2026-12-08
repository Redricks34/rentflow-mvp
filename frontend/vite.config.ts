import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    proxy: {
      '/api/v1/auth': 'http://localhost:8001',
      '/api/v1/properties': 'http://localhost:8002',
      '/api/v1/bookings': 'http://localhost:8003',
      '/api/v1/contracts': 'http://localhost:8003',
      '/api/v1/payments': 'http://localhost:8003'
    }
  }
});

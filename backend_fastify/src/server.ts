import Fastify from 'fastify';
import app from './app.js';
import { config } from './config/config.js';

const server = Fastify({
    logger: false,
    keepAliveTimeout: 5000,
    connectionTimeout: 5000,
});

server.register(app);

await server.listen({ port: config.PORT, host: config.HOST });
console.log(`Server listening on http://${config.HOST}:${config.PORT}`);
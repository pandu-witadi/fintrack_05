import {
    FastifyError,
    FastifyInstance,
    FastifyPluginOptions,
} from 'fastify';
import healthRoute from './features/health/health.routes.js';
import db from './config/db.js';
import { config } from './config/config.js';
import fastifyStatic from '@fastify/static';
import mongoose from 'mongoose';

const isProd = config.NODE_ENV === 'development';

const app = async (fastify: FastifyInstance, _options: FastifyPluginOptions) => {
    await db.connectDb();

    // register API
    await fastify.register(healthRoute);

    // Connecting here means listen() won't resolve until the DB is reachable, and onClose drains it on shutdown.
    console.log('... MONGODB_URI: ' + config.MONGODB_URI);
    mongoose.set('strictQuery', true);
    await mongoose.connect(config.MONGODB_URI, {
        serverSelectionTimeoutMS: 10_000,
        autoIndex: !isProd,
    });
    fastify.addHook('onClose', () => mongoose.connection.close());

    fastify.setErrorHandler((error: FastifyError, request, reply) => {
        // Mongo duplicate key -> 409 instead of an opaque 500
        if ((error as unknown as { code?: number }).code === 11000) {
            return reply.code(409).send({ error: 'Already exists' });
        }
        const status = error.statusCode ?? 500;
        if (status >= 500) request.log.error({ err: error }, 'unhandled');
        return reply.code(status).send({
            error: status >= 500 && isProd ? 'Internal Server Error' : error.message,
        });
    });

    if (config.SERVE_CLIENT) {
        console.log('... SERVE_CLIENT: ' + config.SERVE_CLIENT);
        console.log('... CLIENT_DIST path: ' + config.CLIENT_DIST);
        console.log('... UPLOAD_DIR path: ' + config.UPLOAD_DIR);

        // Register upload route FIRST, before client dist
        await fastify.register(fastifyStatic, {
            root: config.UPLOAD_DIR,
            prefix: '/upload',
            immutable: false,
            maxAge: '3600',
            acceptRanges: true,
            decorateReply: false,
        });


        // Regitser client frontend
        await fastify.register(fastifyStatic, {
            root: config.CLIENT_DIST,
            prefix: '/',
            maxAge: '1y',
            immutable: true,
            index: 'index.html',
            wildcard: true,
            acceptRanges: true,
        });
    }

    fastify.setNotFoundHandler((request, reply) => {
        // API 404s stay JSON. Only unmatched GETs become the SPA shell —
        // otherwise a typo'd POST /api/user would return HTML with a 200.
        if (!config.SERVE_CLIENT || request.method !== 'GET' || request.url.startsWith('/api')) {
            return reply.code(404).send({ error: 'Not Found' });
        }
        // cacheControl:false stops sendFile from applying the plugin's 1y maxAge
        // to the shell, which would override the header set above.
        return reply
            .header('cache-control', 'no-cache')
            .type('text/html')
            .sendFile('index.html', { cacheControl: false });
    });
};

export default app;
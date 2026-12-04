import { FastifyInstance, FastifyPluginOptions, FastifyReply } from 'fastify';

export interface HealthResponse {
    status: 'ok';
    nonce: number;
    datetime: string;
}

const formatDateTime = (): string => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    const seconds = String(now.getSeconds()).padStart(2, '0');
    return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
};

const healthHandler = async (_request: unknown, reply: FastifyReply) => {
    return reply.code(200).type('application/json').send({
        status: 'ok' as const,
        nonce: Math.random(),
        datetime: formatDateTime(),
    });
};

const healthRoutes = (fastify: FastifyInstance, _options: FastifyPluginOptions, done: () => void) => {
    fastify.get('/api/health', healthHandler);
    done();
};

export default healthRoutes;
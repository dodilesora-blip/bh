"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
require("./instrument");
const core_1 = require("@nestjs/core");
const platform_fastify_1 = require("@nestjs/platform-fastify");
const common_1 = require("@nestjs/common");
const log_safe_1 = require("./common/log-safe");
const config_1 = require("@nestjs/config");
const swagger_1 = require("@nestjs/swagger");
const helmet_1 = require("@fastify/helmet");
const cors_1 = require("@fastify/cors");
const multipart_1 = require("@fastify/multipart");
const cookie_1 = require("@fastify/cookie");
const mongoose_1 = require("mongoose");
const app_module_1 = require("./app.module");
const Sentry = require("@sentry/nestjs");
const sentry_logger_1 = require("./common/sentry-logger");
const crypto_1 = require("crypto");
if (!globalThis.crypto) {
    globalThis.crypto = crypto_1.webcrypto;
}
function getAllowedOrigins(isProduction, customOrigins) {
    if (customOrigins) {
        return customOrigins.split(',').map((o) => o.trim());
    }
    const prodOrigins = [
        'https://horohouse.com',
        'https://www.horohouse.com',
        'https://backend-horohouse.up.railway.app',
    ];
    if (isProduction) {
        return prodOrigins;
    }
    const devOrigins = [
        'http://localhost:3000',
        'http://localhost:8081',
        'http://localhost:8082',
        'http://localhost:4000',
        /^http:\/\/192\.168\.\d+\.\d+(:\d+)?$/,
        /^http:\/\/10\.\d+\.\d+\.\d+(:\d+)?$/,
    ];
    return [...prodOrigins, ...devOrigins];
}
const HELMET_OPTIONS = {
    contentSecurityPolicy: {
        directives: {
            defaultSrc: [`'self'`],
            styleSrc: [`'self'`, `'unsafe-inline'`],
            fontSrc: [`'self'`],
            objectSrc: [`'none'`],
            scriptSrc: [`'self'`],
            workerSrc: [`'self'`, `blob:`],
        },
    },
};
const MULTIPART_OPTIONS = {
    limits: {
        fieldNameSize: 100,
        fieldSize: 1024 * 1024 * 10,
        fields: 20,
        fileSize: 1024 * 1024 * 15,
        files: 20,
        headerPairs: 2000,
    },
};
function setupSwagger(app) {
    const config = new swagger_1.DocumentBuilder()
        .setTitle('HoroHouse API')
        .setDescription('Real Estate Platform API for Cameroon and African Countries')
        .setVersion('1.0')
        .addBearerAuth({ type: 'http', scheme: 'bearer', bearerFormat: 'JWT' }, 'JWT-auth')
        .addTag('Authentication', 'User authentication and authorization')
        .addTag('Users', 'User management operations')
        .addTag('Properties', 'Property management operations')
        .addTag('History', 'User activity tracking')
        .addTag('Analytics', 'Dashboard and analytics')
        .addTag('AI Chat', 'AI-powered chat and property search')
        .addTag('Chat', 'Real-time chat and messaging')
        .build();
    const document = swagger_1.SwaggerModule.createDocument(app, config);
    swagger_1.SwaggerModule.setup('api/docs', app, document, {
        swaggerOptions: { persistAuthorization: true },
    });
}
function setupMongoEvents(logger) {
    mongoose_1.default.connection.on('connected', () => logger.log('✅ Successfully connected to MongoDB'));
    mongoose_1.default.connection.on('error', (err) => logger.error('❌ MongoDB connection error: ' + err));
    mongoose_1.default.connection.on('disconnected', () => logger.warn('⚠️ MongoDB disconnected'));
}
async function bootstrap() {
    const logger = new common_1.Logger('Bootstrap');
    const trustHops = Number(process.env.TRUST_PROXY_HOPS ?? (process.env.NODE_ENV === 'production' ? 1 : 0));
    const fastifyAdapter = new platform_fastify_1.FastifyAdapter({
        logger: false,
        trustProxy: trustHops > 0 ? (_addr, hop) => hop < trustHops : false,
    });
    const app = await core_1.NestFactory.create(app_module_1.AppModule, fastifyAdapter, { rawBody: true, logger: new sentry_logger_1.SentryLogger() });
    const configService = app.get(config_1.ConfigService);
    const port = configService.get('PORT', 3000);
    const isProduction = configService.get('NODE_ENV') === 'production';
    const jwtSecret = configService.get('JWT_SECRET');
    if (!jwtSecret && isProduction) {
        throw new Error('JWT_SECRET is not set: the API will not start without it in production');
    }
    const customOrigins = configService.get('ALLOWED_ORIGINS');
    const allowedOrigins = getAllowedOrigins(isProduction, customOrigins);
    const corsOptions = {
        origin: allowedOrigins,
        credentials: true,
        methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
        allowedHeaders: [
            'Content-Type',
            'Authorization',
            'Accept',
            'Origin',
            'X-Requested-With',
            'X-CamerPay-Signature',
            'X-Auth-Mode',
        ],
    };
    await app.register(helmet_1.default, HELMET_OPTIONS);
    await app.register(cors_1.default, corsOptions);
    await app.register(multipart_1.default, MULTIPART_OPTIONS);
    await app.register(cookie_1.default, {
        secret: jwtSecret || 'horohouse_dev_cookie_secret',
    });
    const hasOperatorKey = (v, depth = 0) => {
        if (!v || typeof v !== 'object' || depth > 20)
            return false;
        for (const [k, val] of Object.entries(v)) {
            if (k.startsWith('$') || k === '__proto__' || k === 'constructor')
                return true;
            if (hasOperatorKey(val, depth + 1))
                return true;
        }
        return false;
    };
    app.getHttpAdapter().getInstance().addHook('preValidation', async (req, reply) => {
        if (hasOperatorKey(req.body) || hasOperatorKey(req.query) || hasOperatorKey(req.params)) {
            return reply.code(400).send({ statusCode: 400, message: 'Invalid characters in request' });
        }
        const q = req.query;
        if (q && typeof q === 'object' && q.limit !== undefined) {
            const n = Number(q.limit);
            if (!Number.isFinite(n))
                q.limit = '20';
            else if (n > 1000)
                q.limit = '1000';
            else if (n < 1)
                q.limit = '1';
        }
    });
    app.useGlobalPipes(new common_1.ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        transformOptions: { enableImplicitConversion: true },
        exceptionFactory: (errors) => {
            logger.warn(`Form refused: ${JSON.stringify((0, log_safe_1.refusedFields)(errors))}`);
            const messages = errors.flatMap((err) => err.constraints ? Object.values(err.constraints) : [err.toString()]);
            return new common_1.BadRequestException(messages);
        },
    }));
    if (!isProduction) {
        setupSwagger(app);
        logger.log('📚 Swagger enabled');
    }
    app.setGlobalPrefix('api/v1');
    setupMongoEvents(logger);
    app.enableShutdownHooks();
    await app.listen(port, '0.0.0.0');
    logger.log(`🚀 HoroHouse Backend running on port ${port}`);
    logger.log(`🔌 WebSocket ready`);
    logger.log(`🌍 Allowed origins: ${allowedOrigins.map(o => o.toString()).join(', ')}`);
    logger.log(`🔑 JWT Secret configured: ${!!configService.get('JWT_SECRET')}`);
    logger.log(`💳 CamerPay webhook: POST /api/v1/payments/webhook/camerpay`);
}
process.on('unhandledRejection', (reason) => {
    new common_1.Logger('Process').error(`Unhandled promise rejection: ${reason?.message ?? reason}`, reason?.stack);
    Sentry.captureException(reason);
});
bootstrap().catch((error) => {
    console.error('Failed to start server:', error);
    process.exit(1);
});
//# sourceMappingURL=main.js.map
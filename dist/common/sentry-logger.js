"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SentryLogger = void 0;
const common_1 = require("@nestjs/common");
const Sentry = require("@sentry/nestjs");
const instrument_1 = require("../instrument");
const SKIP = new Set(['ExceptionsHandler', 'Bootstrap']);
class SentryLogger extends common_1.ConsoleLogger {
    error(message, ...rest) {
        super.error(message, ...rest);
        if (!instrument_1.SENTRY_ON)
            return;
        try {
            const context = rest.length && typeof rest[rest.length - 1] === 'string' ? rest[rest.length - 1] : undefined;
            if (context && SKIP.has(context))
                return;
            const stack = rest.length >= 2 && typeof rest[0] === 'string' ? rest[0] : undefined;
            const text = (0, instrument_1.maskPersonal)(message instanceof Error ? message.message : String(message));
            Sentry.withScope((scope) => {
                if (context)
                    scope.setTag('context', context);
                if (stack)
                    scope.setExtra('stack', (0, instrument_1.maskPersonal)(stack));
                if (message instanceof Error)
                    Sentry.captureException(message);
                else
                    Sentry.captureMessage(text, 'error');
            });
        }
        catch {
        }
    }
}
exports.SentryLogger = SentryLogger;
//# sourceMappingURL=sentry-logger.js.map
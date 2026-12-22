import { ConsoleLogger } from '@nestjs/common';
export declare class SentryLogger extends ConsoleLogger {
    error(message: any, ...rest: any[]): void;
}

import type { Lang2 } from './schemas/essentials.schema';
export declare function cityKey(s: string | undefined | null): string;
export declare function slugify(s: string): string;
export declare const escapeRegex: (s: string) => string;
export declare function deliveryCode(secret: string, partId: string): string;
export declare const both: (s: string) => Lang2;
export declare function orderNumber(): string;
export declare function inviteCode(): string;
export declare const round: (n: number) => number;

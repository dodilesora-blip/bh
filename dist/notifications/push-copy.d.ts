export type PushChannel = 'messages' | 'bookings' | 'payments' | 'updates';
export declare function pushDates(from: string | Date, to: string | Date, lang: 'en' | 'fr', now?: Date): string;
export declare function cleanTitle(title: string): string;
export declare function shortBody(body: string, max?: number): string;
export declare function channelFor(type?: string): PushChannel;
export declare function threadFor(data: Record<string, any> | undefined): string | undefined;

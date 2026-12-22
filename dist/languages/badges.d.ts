export declare const BADGES: Record<string, {
    emoji: string;
    name: string;
    description: string;
}>;
export declare function badgeIdsFor(p: any, opts: {
    kind: string;
    mockScore?: number;
    alreadyDone?: boolean;
}): string[];

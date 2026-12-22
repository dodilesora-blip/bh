export declare const TEAM_AREAS: readonly ["listings", "users", "verification", "issues", "reports", "support", "finance_view", "finance_refunds", "students", "content", "essentials", "notifications", "publish_for_host"];
export type TeamArea = (typeof TEAM_AREAS)[number];
export declare const AREA_KEY = "teamAreas";
export declare const Area: (...areas: TeamArea[]) => import("@nestjs/common").CustomDecorator<string>;
export declare const isTeamArea: (a: unknown) => a is TeamArea;
export declare function hasArea(user: any, ...areas: TeamArea[]): boolean;
export declare const TEAM_REFUND_LIMIT_XAF: number;
export declare function assertCanRefund(user: any, amount?: number | null): void;

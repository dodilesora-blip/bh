export declare const REVIEW_TOPICS: readonly ["location", "cleanliness", "hospitality", "comfort", "value", "security", "wifi", "quiet"];
export type ReviewTopic = (typeof REVIEW_TOPICS)[number];
export declare function fold(text: string): string;
export declare function topicsOf(text: string): ReviewTopic[];
export declare function countMentions(texts: string[]): {
    topic: ReviewTopic;
    count: number;
}[];
export declare function isReviewTopic(value: unknown): value is ReviewTopic;

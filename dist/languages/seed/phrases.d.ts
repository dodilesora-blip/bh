export interface Pair {
    fr: string;
    en: string;
}
export interface ZhPhrase {
    zh: string;
    py: string;
    en: string;
    fr: string;
}
export interface SeedLesson<T> {
    title: {
        en: string;
        fr: string;
    };
    phrases: T[];
}
export interface SeedUnit<T> {
    title: {
        en: string;
        fr: string;
    };
    level: string;
    lessons: SeedLesson<T>[];
    tips?: {
        en: string;
        fr: string;
    };
}
export declare const FR_EN_UNITS: SeedUnit<Pair>[];
export declare const ZH_UNITS: SeedUnit<ZhPhrase>[];
export interface StoryLine {
    speaker: string;
    target: string;
    base: {
        en: string;
        fr: string;
    };
    romanization?: string;
}
export interface StoryQuestion {
    q: {
        en: string;
        fr: string;
    };
    options: {
        en: string;
        fr: string;
    }[];
    answer: number;
}
export interface SeedStory {
    key: string;
    unitIndex: number;
    title: {
        en: string;
        fr: string;
    };
    level: string;
    lines: StoryLine[];
    questions: StoryQuestion[];
}
export declare const ROOM_STORY: {
    key: string;
    unitIndex: number;
    title: {
        en: string;
        fr: string;
    };
    level: string;
    lines: {
        speaker: string;
        fr: string;
        en: string;
    }[];
    questions: {
        q: {
            en: string;
            fr: string;
        };
        options: {
            en: string;
            fr: string;
        }[];
        answer: number;
    }[];
};
export declare const MARKET_STORY: {
    key: string;
    unitIndex: number;
    title: {
        en: string;
        fr: string;
    };
    level: string;
    lines: {
        speaker: string;
        zh: string;
        py: string;
        en: string;
        fr: string;
    }[];
    questions: {
        q: {
            en: string;
            fr: string;
        };
        options: {
            en: string;
            fr: string;
        }[];
        answer: number;
    }[];
};

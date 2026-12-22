import { Document, Types } from 'mongoose';
export declare const LANGS: readonly ["fr", "en", "zh"];
export type Lang = (typeof LANGS)[number];
export declare const EXERCISE_TYPES: readonly ["choice", "tiles", "type", "match", "fill", "listen", "speak"];
export type ExerciseType = (typeof EXERCISE_TYPES)[number];
export declare class Exercise {
    type: ExerciseType;
    instruction: string;
    prompt: string;
    promptRomanization?: string;
    promptLang?: Lang;
    answers: string[];
    options: string[];
    optionsRomanization?: string[];
    pairs: {
        left: string;
        right: string;
    }[];
    answerLang?: Lang;
    explanation?: string;
}
export declare const ExerciseSchema: import("mongoose").Schema<Exercise, import("mongoose").Model<Exercise, any, any, any, Document<unknown, any, Exercise, any, {}> & Exercise & {
    _id: Types.ObjectId;
} & {
    __v: number;
}, any>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, Exercise, Document<unknown, {}, import("mongoose").FlatRecord<Exercise>, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").FlatRecord<Exercise> & {
    _id: Types.ObjectId;
} & {
    __v: number;
}>;
export declare class Lesson {
    title: string;
    exercises: Exercise[];
    isPublished: boolean;
}
export declare const LessonSchema: import("mongoose").Schema<Lesson, import("mongoose").Model<Lesson, any, any, any, Document<unknown, any, Lesson, any, {}> & Lesson & {
    _id: Types.ObjectId;
} & {
    __v: number;
}, any>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, Lesson, Document<unknown, {}, import("mongoose").FlatRecord<Lesson>, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").FlatRecord<Lesson> & {
    _id: Types.ObjectId;
} & {
    __v: number;
}>;
export declare class Unit {
    title: string;
    description?: string;
    level: string;
    lessons: Lesson[];
    tips?: string;
    seedKey?: string;
}
export declare const UnitSchema: import("mongoose").Schema<Unit, import("mongoose").Model<Unit, any, any, any, Document<unknown, any, Unit, any, {}> & Unit & {
    _id: Types.ObjectId;
} & {
    __v: number;
}, any>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, Unit, Document<unknown, {}, import("mongoose").FlatRecord<Unit>, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").FlatRecord<Unit> & {
    _id: Types.ObjectId;
} & {
    __v: number;
}>;
export declare class Story {
    title: string;
    level: string;
    unitSeedKey?: string;
    lines: {
        speaker: string;
        text: string;
        romanization?: string;
        translation: string;
    }[];
    questions: Exercise[];
    isPublished: boolean;
    seedKey?: string;
}
export declare const StorySchema: import("mongoose").Schema<Story, import("mongoose").Model<Story, any, any, any, Document<unknown, any, Story, any, {}> & Story & {
    _id: Types.ObjectId;
} & {
    __v: number;
}, any>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, Story, Document<unknown, {}, import("mongoose").FlatRecord<Story>, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").FlatRecord<Story> & {
    _id: Types.ObjectId;
} & {
    __v: number;
}>;
export declare class LanguageCourse {
    slug: string;
    targetLang: Lang;
    baseLang: Lang;
    title: {
        en?: string;
        fr?: string;
    };
    description: {
        en?: string;
        fr?: string;
    };
    order: number;
    isPublished: boolean;
    units: Unit[];
    stories: Story[];
}
export type LanguageCourseDocument = LanguageCourse & Document;
export declare const LanguageCourseSchema: import("mongoose").Schema<LanguageCourse, import("mongoose").Model<LanguageCourse, any, any, any, Document<unknown, any, LanguageCourse, any, {}> & LanguageCourse & {
    _id: Types.ObjectId;
} & {
    __v: number;
}, any>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, LanguageCourse, Document<unknown, {}, import("mongoose").FlatRecord<LanguageCourse>, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").FlatRecord<LanguageCourse> & {
    _id: Types.ObjectId;
} & {
    __v: number;
}>;
export declare class LanguageProfile {
    userId: Types.ObjectId;
    streak: number;
    longestStreak: number;
    lastDay?: string;
    dailyGoal: number;
    todayKey?: string;
    todayXp: number;
    totalXp: number;
    weekKey?: string;
    weekXp: number;
    reminders: boolean;
    courses: {
        courseId: Types.ObjectId;
        completed: string[];
        xp: number;
        gold?: string[];
        checkpoints?: string[];
        stories?: string[];
        bestMock?: number;
    }[];
    freezes: number;
    stars: number;
    lives: number;
    livesAt?: Date;
    badges: {
        id: string;
        at: Date;
    }[];
    lessonsDone: number;
    perfectLessons: number;
    division: number;
    activeDays: string[];
    activeHours: number[];
    reportedWeek?: string;
    settledWeek?: string;
    remindedDay?: string;
}
export type LanguageProfileDocument = LanguageProfile & Document;
export declare const LanguageProfileSchema: import("mongoose").Schema<LanguageProfile, import("mongoose").Model<LanguageProfile, any, any, any, Document<unknown, any, LanguageProfile, any, {}> & LanguageProfile & {
    _id: Types.ObjectId;
} & {
    __v: number;
}, any>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, LanguageProfile, Document<unknown, {}, import("mongoose").FlatRecord<LanguageProfile>, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").FlatRecord<LanguageProfile> & {
    _id: Types.ObjectId;
} & {
    __v: number;
}>;
export declare class LanguageMemory {
    userId: Types.ObjectId;
    courseId: Types.ObjectId;
    exerciseId: string;
    box: number;
    due: Date;
    seen: number;
    wrong: number;
}
export type LanguageMemoryDocument = LanguageMemory & Document;
export declare const LanguageMemorySchema: import("mongoose").Schema<LanguageMemory, import("mongoose").Model<LanguageMemory, any, any, any, Document<unknown, any, LanguageMemory, any, {}> & LanguageMemory & {
    _id: Types.ObjectId;
} & {
    __v: number;
}, any>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, LanguageMemory, Document<unknown, {}, import("mongoose").FlatRecord<LanguageMemory>, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").FlatRecord<LanguageMemory> & {
    _id: Types.ObjectId;
} & {
    __v: number;
}>;
export declare class LanguageFollow {
    userId: Types.ObjectId;
    followId: Types.ObjectId;
}
export type LanguageFollowDocument = LanguageFollow & Document;
export declare const LanguageFollowSchema: import("mongoose").Schema<LanguageFollow, import("mongoose").Model<LanguageFollow, any, any, any, Document<unknown, any, LanguageFollow, any, {}> & LanguageFollow & {
    _id: Types.ObjectId;
} & {
    __v: number;
}, any>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, LanguageFollow, Document<unknown, {}, import("mongoose").FlatRecord<LanguageFollow>, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").FlatRecord<LanguageFollow> & {
    _id: Types.ObjectId;
} & {
    __v: number;
}>;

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
export declare const ExerciseSchema: mongoose.Schema<TClass>;
export declare class Lesson {
    title: string;
    exercises: Exercise[];
    isPublished: boolean;
}
export declare const LessonSchema: mongoose.Schema<TClass>;
export declare class Unit {
    title: string;
    description?: string;
    level: string;
    lessons: Lesson[];
    tips?: string;
    seedKey?: string;
}
export declare const UnitSchema: mongoose.Schema<TClass>;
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
export declare const StorySchema: mongoose.Schema<TClass>;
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
export declare const LanguageCourseSchema: mongoose.Schema<TClass>;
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
export declare const LanguageProfileSchema: mongoose.Schema<TClass>;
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
export declare const LanguageMemorySchema: mongoose.Schema<TClass>;
export declare class LanguageFollow {
    userId: Types.ObjectId;
    followId: Types.ObjectId;
}
export type LanguageFollowDocument = LanguageFollow & Document;
export declare const LanguageFollowSchema: mongoose.Schema<TClass>;

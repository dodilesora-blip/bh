export declare class ExerciseResultDto {
    exerciseId: string;
    correct: boolean;
    unitId?: string;
}
export declare class CompleteLessonDto {
    mistakes: number;
    total: number;
    livesLost?: number;
    results?: ExerciseResultDto[];
}
export declare class ResultsDto {
    results: ExerciseResultDto[];
}
export declare class UpdateLanguageProfileDto {
    dailyGoal?: number;
    reminders?: boolean;
}
declare class PairDto {
    left: string;
    right: string;
}
export declare class ExerciseDto {
    type: string;
    instruction?: string;
    prompt?: string;
    promptRomanization?: string;
    promptLang?: string;
    answers?: string[];
    options?: string[];
    optionsRomanization?: string[];
    pairs?: PairDto[];
    answerLang?: string;
    explanation?: string;
}
export declare class CourseDto {
    slug: string;
    targetLang: string;
    baseLang: string;
    titleEn: string;
    titleFr: string;
    descriptionEn?: string;
    descriptionFr?: string;
}
export declare class UpdateCourseDto {
    titleEn?: string;
    titleFr?: string;
    descriptionEn?: string;
    descriptionFr?: string;
    isPublished?: boolean;
    order?: number;
}
export declare class UnitDto {
    title: string;
    description?: string;
    tips?: string;
    level?: string;
}
export declare class LessonDto {
    title: string;
}
export declare class UpdateLessonDto {
    title?: string;
    isPublished?: boolean;
    exercises?: ExerciseDto[];
}
export declare class DraftDto {
    targetLang: string;
    baseLang: string;
    theme: string;
    level?: string;
}
export declare class ExplainDto {
    targetLang: string;
    baseLang: string;
    prompt: string;
    expected: string;
    given?: string;
}
export declare class StoryCompleteDto {
    correct: number;
    total: number;
}
export declare class BuyDto {
    item: 'freeze' | 'refill';
}
export declare class SpendLivesDto {
    count: number;
}
export {};

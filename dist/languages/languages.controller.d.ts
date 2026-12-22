import { LanguagesService } from './languages.service';
import { BuyDto, CompleteLessonDto, CourseDto, DraftDto, ExplainDto, LessonDto, ResultsDto, SpendLivesDto, StoryCompleteDto, UnitDto, UpdateCourseDto, UpdateLanguageProfileDto, UpdateLessonDto } from './dto/languages.dto';
declare class MoveDto {
    dir: 'up' | 'down';
}
export declare class LanguagesController {
    private readonly service;
    constructor(service: LanguagesService);
    adminCourses(): import("mongoose").Query<(import("mongoose").FlattenMaps<import("./schemas/language.schemas").LanguageCourseDocument> & Required<{
        _id: import("mongoose").Types.ObjectId;
    }> & {
        __v: number;
    })[], import("mongoose").Document<unknown, {}, import("./schemas/language.schemas").LanguageCourseDocument, {}, {}> & import("./schemas/language.schemas").LanguageCourse & import("mongoose").Document<import("mongoose").Types.ObjectId, any, any, Record<string, any>, {}> & Required<{
        _id: import("mongoose").Types.ObjectId;
    }> & {
        __v: number;
    }, {}, import("./schemas/language.schemas").LanguageCourseDocument, "find", {}>;
    createCourse(dto: CourseDto): Promise<import("mongoose").Document<unknown, {}, import("./schemas/language.schemas").LanguageCourseDocument, {}, {}> & import("./schemas/language.schemas").LanguageCourse & import("mongoose").Document<import("mongoose").Types.ObjectId, any, any, Record<string, any>, {}> & Required<{
        _id: import("mongoose").Types.ObjectId;
    }> & {
        __v: number;
    }>;
    updateCourse(id: string, dto: UpdateCourseDto): Promise<import("mongoose").FlattenMaps<import("./schemas/language.schemas").LanguageCourseDocument> & Required<{
        _id: import("mongoose").Types.ObjectId;
    }> & {
        __v: number;
    }>;
    deleteCourse(id: string): Promise<{
        deleted: boolean;
    }>;
    addUnit(id: string, dto: UnitDto): Promise<any>;
    updateUnit(id: string, unitId: string, dto: UnitDto): Promise<any>;
    moveUnit(id: string, unitId: string, dto: MoveDto): Promise<any>;
    deleteUnit(id: string, unitId: string): Promise<any>;
    addLesson(id: string, unitId: string, dto: LessonDto): Promise<any>;
    updateLesson(id: string, unitId: string, lessonId: string, dto: UpdateLessonDto): Promise<any>;
    deleteLesson(id: string, unitId: string, lessonId: string): Promise<any>;
    draft(dto: DraftDto): Promise<{
        exercises: any[];
    }>;
    me(req: any): Promise<{
        streak: number;
        freezes: number;
        freezeUsedOnNext: number;
        stars: number;
        lives: number;
        livesMax: number;
        unlimitedLives: boolean;
        nextLifeAt: string | null;
        division: number;
        badges: number;
        longestStreak: number;
        dailyGoal: number;
        todayXp: number;
        weekXp: number;
        totalXp: number;
        reminders: boolean;
        doneToday: boolean;
    }>;
    updateMe(req: any, dto: UpdateLanguageProfileDto): Promise<{
        streak: number;
        freezes: number;
        freezeUsedOnNext: number;
        stars: number;
        lives: number;
        livesMax: number;
        unlimitedLives: boolean;
        nextLifeAt: string | null;
        division: number;
        badges: number;
        longestStreak: number;
        dailyGoal: number;
        todayXp: number;
        weekXp: number;
        totalXp: number;
        reminders: boolean;
        doneToday: boolean;
    }>;
    shop(req: any): Promise<{
        stars: number;
        items: ({
            id: string;
            price: 50;
            owned: number;
            max: number;
            available: boolean;
        } | {
            id: string;
            price: 30;
            owned: number;
            max: number;
            available: boolean;
        })[];
    }>;
    buy(req: any, dto: BuyDto): Promise<{
        stars: number;
        items: ({
            id: string;
            price: 50;
            owned: number;
            max: number;
            available: boolean;
        } | {
            id: string;
            price: 30;
            owned: number;
            max: number;
            available: boolean;
        })[];
    }>;
    spendLives(req: any, dto: SpendLivesDto): Promise<{
        lives: null;
    } | {
        lives: number;
    }>;
    badges(req: any): Promise<{
        earnedAt: Date | null;
        emoji: string;
        name: string;
        description: string;
        id: string;
    }[]>;
    friends(req: any): Promise<{
        friends: {
            id: string;
            name: string;
            picture: any;
            weekXp: any;
            streak: any;
            activeToday: boolean;
        }[];
        quest: {
            target: number;
            total: any;
            done: boolean;
        };
        myXp: number;
    }>;
    follow(req: any, followId: string): Promise<{
        following: boolean;
    }>;
    unfollow(req: any, followId: string): Promise<{
        following: boolean;
    }>;
    explain(dto: ExplainDto): Promise<{
        text: string;
    }>;
    league(req: any): Promise<{
        scope: string;
        campus: string | null;
        division: number;
        promoteTop: number;
        relegateBottom: number;
        groupSize: number;
        myXp: number;
        myRank: number | null;
        people: {
            id: string;
            rank: number;
            name: string;
            picture: any;
            xp: any;
            streak: any;
            me: boolean;
            following: boolean;
        }[];
        campuses: {
            mine: boolean;
            xp: number;
            learners: number;
            name: string;
            rank: number;
        }[];
        endsAt: string;
    }>;
    courses(req: any, lang?: string): Promise<{
        profile: {
            streak: number;
            freezes: number;
            freezeUsedOnNext: number;
            stars: number;
            lives: number;
            livesMax: number;
            unlimitedLives: boolean;
            nextLifeAt: string | null;
            division: number;
            badges: number;
            longestStreak: number;
            dailyGoal: number;
            todayXp: number;
            weekXp: number;
            totalXp: number;
            reminders: boolean;
            doneToday: boolean;
        };
        courses: {
            _id: string;
            slug: any;
            targetLang: any;
            baseLang: any;
            title: any;
            description: any;
            lessons: any;
            completed: any;
            xp: number;
            started: boolean;
        }[];
    }>;
    path(req: any, courseId: string, lang?: string): Promise<{
        course: {
            _id: string;
            targetLang: any;
            baseLang: any;
            title: any;
        };
        units: any;
        profile: {
            streak: number;
            freezes: number;
            freezeUsedOnNext: number;
            stars: number;
            lives: number;
            livesMax: number;
            unlimitedLives: boolean;
            nextLifeAt: string | null;
            division: number;
            badges: number;
            longestStreak: number;
            dailyGoal: number;
            todayXp: number;
            weekXp: number;
            totalXp: number;
            reminders: boolean;
            doneToday: boolean;
        };
        dueCount: number;
        mistakesCount: number;
        bestMock: number;
        finished: number;
    }>;
    practice(req: any, courseId: string, kind?: string): Promise<{
        dueCount: number;
        exercises: any[];
        targetLang: any;
        baseLang: any;
    }>;
    completePractice(req: any, courseId: string, dto: ResultsDto): Promise<{
        xpGained: number;
        starsGained: number;
        perfect: boolean;
        streak: number;
        streakGrew: boolean;
        freezeUsed: number;
        goalReached: boolean;
        todayXp: number;
        dailyGoal: any;
        capped: boolean;
        gold: boolean;
        newBadges: {
            emoji: string;
            name: string;
            description: string;
            id: string;
        }[];
        lives: any;
    }>;
    placement(req: any, courseId: string): Promise<{
        questions: any[];
        targetLang: any;
        baseLang: any;
    }>;
    submitPlacement(req: any, courseId: string, dto: ResultsDto): Promise<{
        unitsPassed: number;
        lessonsOpened: number;
        totalUnits: any;
        levelReached: string | null;
    }>;
    checkpoint(req: any, courseId: string, unitId: string): Promise<{
        title: any;
        exercises: any;
        targetLang: any;
        baseLang: any;
    }>;
    completeCheckpoint(req: any, courseId: string, unitId: string, dto: ResultsDto): Promise<{
        passed: boolean;
        score: number;
    } | {
        xpGained: number;
        starsGained: number;
        perfect: boolean;
        streak: number;
        streakGrew: boolean;
        freezeUsed: number;
        goalReached: boolean;
        todayXp: number;
        dailyGoal: any;
        capped: boolean;
        gold: boolean;
        newBadges: {
            emoji: string;
            name: string;
            description: string;
            id: string;
        }[];
        lives: any;
        passed: boolean;
        score: number;
    }>;
    mock(req: any, courseId: string): Promise<{
        exercises: any;
        minutes: number;
        targetLang: any;
        baseLang: any;
    }>;
    completeMock(req: any, courseId: string, dto: ResultsDto): Promise<{
        xpGained: number;
        starsGained: number;
        perfect: boolean;
        streak: number;
        streakGrew: boolean;
        freezeUsed: number;
        goalReached: boolean;
        todayXp: number;
        dailyGoal: any;
        capped: boolean;
        gold: boolean;
        newBadges: {
            emoji: string;
            name: string;
            description: string;
            id: string;
        }[];
        lives: any;
        score: number;
    }>;
    words(req: any, courseId: string): Promise<{
        word: any;
        romanization: any;
        meaning: any;
        strength: number;
    }[]>;
    story(req: any, courseId: string, storyId: string): Promise<{
        _id: string;
        title: any;
        level: any;
        lines: any;
        questions: any;
        targetLang: any;
        baseLang: any;
    }>;
    completeStory(req: any, courseId: string, storyId: string, dto: StoryCompleteDto): Promise<{
        xpGained: number;
        starsGained: number;
        perfect: boolean;
        streak: number;
        streakGrew: boolean;
        freezeUsed: number;
        goalReached: boolean;
        todayXp: number;
        dailyGoal: any;
        capped: boolean;
        gold: boolean;
        newBadges: {
            emoji: string;
            name: string;
            description: string;
            id: string;
        }[];
        lives: any;
    }>;
    lesson(req: any, courseId: string, lessonId: string): Promise<{
        lives: number | null;
        _id: string;
        title: any;
        targetLang: any;
        baseLang: any;
        exercises: any;
    }>;
    complete(req: any, courseId: string, lessonId: string, dto: CompleteLessonDto): Promise<{
        xpGained: number;
        starsGained: number;
        perfect: boolean;
        streak: number;
        streakGrew: boolean;
        freezeUsed: number;
        goalReached: boolean;
        todayXp: number;
        dailyGoal: any;
        capped: boolean;
        gold: boolean;
        newBadges: {
            emoji: string;
            name: string;
            description: string;
            id: string;
        }[];
        lives: any;
    }>;
}
export {};

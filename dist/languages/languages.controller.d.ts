import { LanguagesService } from './languages.service';
import { BuyDto, CompleteLessonDto, CourseDto, DraftDto, ExplainDto, LessonDto, ResultsDto, SpendLivesDto, StoryCompleteDto, UnitDto, UpdateCourseDto, UpdateLanguageProfileDto, UpdateLessonDto } from './dto/languages.dto';
declare class MoveDto {
    dir: 'up' | 'down';
}
export declare class LanguagesController {
    private readonly service;
    constructor(service: LanguagesService);
    adminCourses(): any;
    createCourse(dto: CourseDto): Promise<any>;
    updateCourse(id: string, dto: UpdateCourseDto): Promise<any>;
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
        streak: any;
        freezes: any;
        freezeUsedOnNext: number;
        stars: any;
        lives: number;
        livesMax: number;
        unlimitedLives: boolean;
        nextLifeAt: string | null;
        division: any;
        badges: any;
        longestStreak: any;
        dailyGoal: any;
        todayXp: any;
        weekXp: any;
        totalXp: any;
        reminders: any;
        doneToday: boolean;
    }>;
    updateMe(req: any, dto: UpdateLanguageProfileDto): Promise<{
        streak: any;
        freezes: any;
        freezeUsedOnNext: number;
        stars: any;
        lives: number;
        livesMax: number;
        unlimitedLives: boolean;
        nextLifeAt: string | null;
        division: any;
        badges: any;
        longestStreak: any;
        dailyGoal: any;
        todayXp: any;
        weekXp: any;
        totalXp: any;
        reminders: any;
        doneToday: boolean;
    }>;
    shop(req: any): Promise<{
        stars: any;
        items: ({
            id: string;
            price: 50;
            owned: any;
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
        stars: any;
        items: ({
            id: string;
            price: 50;
            owned: any;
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
        earnedAt: {} | null;
        emoji: string;
        name: string;
        description: string;
        id: string;
    }[]>;
    friends(req: any): Promise<{
        friends: any;
        quest: {
            target: number;
            total: any;
            done: boolean;
        };
        myXp: any;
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
        division: any;
        promoteTop: number;
        relegateBottom: number;
        groupSize: number;
        myXp: any;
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
            streak: any;
            freezes: any;
            freezeUsedOnNext: number;
            stars: any;
            lives: number;
            livesMax: number;
            unlimitedLives: boolean;
            nextLifeAt: string | null;
            division: any;
            badges: any;
            longestStreak: any;
            dailyGoal: any;
            todayXp: any;
            weekXp: any;
            totalXp: any;
            reminders: any;
            doneToday: boolean;
        };
        courses: any;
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
            streak: any;
            freezes: any;
            freezeUsedOnNext: number;
            stars: any;
            lives: number;
            livesMax: number;
            unlimitedLives: boolean;
            nextLifeAt: string | null;
            division: any;
            badges: any;
            longestStreak: any;
            dailyGoal: any;
            todayXp: any;
            weekXp: any;
            totalXp: any;
            reminders: any;
            doneToday: boolean;
        };
        dueCount: any;
        mistakesCount: any;
        bestMock: any;
        finished: number;
    }>;
    practice(req: any, courseId: string, kind?: string): Promise<{
        dueCount: any;
        exercises: any;
        targetLang: any;
        baseLang: any;
    }>;
    completePractice(req: any, courseId: string, dto: ResultsDto): Promise<{
        xpGained: number;
        starsGained: number;
        perfect: boolean;
        streak: any;
        streakGrew: boolean;
        freezeUsed: number;
        goalReached: boolean;
        todayXp: any;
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
        streak: any;
        streakGrew: boolean;
        freezeUsed: number;
        goalReached: boolean;
        todayXp: any;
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
        streak: any;
        streakGrew: boolean;
        freezeUsed: number;
        goalReached: boolean;
        todayXp: any;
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
        strength: {};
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
        streak: any;
        streakGrew: boolean;
        freezeUsed: number;
        goalReached: boolean;
        todayXp: any;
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
        streak: any;
        streakGrew: boolean;
        freezeUsed: number;
        goalReached: boolean;
        todayXp: any;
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

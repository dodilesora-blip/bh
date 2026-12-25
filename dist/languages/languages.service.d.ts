import { OnModuleInit } from '@nestjs/common';
import { Model } from 'mongoose';
import { ConfigService } from '@nestjs/config';
import { LanguageCourseDocument, LanguageFollowDocument, LanguageMemoryDocument, LanguageProfileDocument } from './schemas/language.schemas';
import { SubscriptionDocument } from '../payments/schemas/subscription.schema';
import { UserDocument } from '../users/schemas/user.schema';
import { CompleteLessonDto, CourseDto, DraftDto, ExplainDto, LessonDto, ResultsDto, StoryCompleteDto, UnitDto, UpdateCourseDto, UpdateLanguageProfileDto, UpdateLessonDto } from './dto/languages.dto';
import { NotificationsService } from '../notifications/notifications.service';
export declare class LanguagesService implements OnModuleInit {
    private courseModel;
    private profileModel;
    private memoryModel;
    private userModel;
    private followModel;
    private subscriptionModel;
    private notifications;
    private config;
    private readonly logger;
    constructor(courseModel: Model<LanguageCourseDocument>, profileModel: Model<LanguageProfileDocument>, memoryModel: Model<LanguageMemoryDocument>, userModel: Model<UserDocument>, followModel: Model<LanguageFollowDocument>, subscriptionModel: Model<SubscriptionDocument>, notifications: NotificationsService, config: ConfigService);
    onModuleInit(): Promise<void>;
    private syncStarterContent;
    private profileOf;
    private fresh;
    me(userId: string): Promise<{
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
    private livesNow;
    private livesPatch;
    private hasPlan;
    updateMe(userId: string, dto: UpdateLanguageProfileDto): Promise<{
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
    courses(userId: string, uiLang?: string): Promise<{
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
    private lessonsOf;
    path(userId: string, courseId: string, uiLang?: string): Promise<{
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
    lesson(userId: string, courseId: string, lessonId: string): Promise<{
        lives: number | null;
        _id: string;
        title: any;
        targetLang: any;
        baseLang: any;
        exercises: any;
    }>;
    complete(userId: string, courseId: string, lessonId: string, dto: CompleteLessonDto): Promise<{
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
    private award;
    private locate;
    private findCourse;
    private remember;
    private finishedExercises;
    practice(userId: string, courseId: string, kind?: 'review' | 'mistakes'): Promise<{
        dueCount: any;
        exercises: any;
        targetLang: any;
        baseLang: any;
    }>;
    completePractice(userId: string, courseId: string, dto: ResultsDto): Promise<{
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
    dueCount(userId: string, courseId: any): Promise<any>;
    placement(userId: string, courseId: string): Promise<{
        questions: any[];
        targetLang: any;
        baseLang: any;
    }>;
    submitPlacement(userId: string, courseId: string, dto: ResultsDto): Promise<{
        unitsPassed: number;
        lessonsOpened: number;
        totalUnits: any;
        levelReached: string | null;
    }>;
    league(userId: string): Promise<{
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
    adminCourses(): any;
    createCourse(dto: CourseDto): Promise<any>;
    updateCourse(id: string, dto: UpdateCourseDto): Promise<any>;
    deleteCourse(id: string): Promise<{
        deleted: boolean;
    }>;
    addUnit(courseId: string, dto: UnitDto): Promise<any>;
    updateUnit(courseId: string, unitId: string, dto: UnitDto): Promise<any>;
    moveUnit(courseId: string, unitId: string, dir: 'up' | 'down'): Promise<any>;
    deleteUnit(courseId: string, unitId: string): Promise<any>;
    addLesson(courseId: string, unitId: string, dto: LessonDto): Promise<any>;
    updateLesson(courseId: string, unitId: string, lessonId: string, dto: UpdateLessonDto): Promise<any>;
    deleteLesson(courseId: string, unitId: string, lessonId: string): Promise<any>;
    private cleanExercise;
    private mutate;
    private unit;
    private oid;
    draft(dto: DraftDto): Promise<{
        exercises: any[];
    }>;
    private usualHour;
    remindStreaks(): Promise<void>;
    settleDivisions(): Promise<void>;
    weeklyReports(): Promise<void>;
    shop(userId: string): Promise<{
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
    buy(userId: string, item: 'freeze' | 'refill'): Promise<{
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
    spendLives(userId: string, count: number): Promise<{
        lives: null;
    } | {
        lives: number;
    }>;
    badges(userId: string): Promise<{
        earnedAt: {} | null;
        emoji: string;
        name: string;
        description: string;
        id: string;
    }[]>;
    private unitOf;
    checkpoint(userId: string, courseId: string, unitId: string): Promise<{
        title: any;
        exercises: any;
        targetLang: any;
        baseLang: any;
    }>;
    completeCheckpoint(userId: string, courseId: string, unitId: string, dto: ResultsDto): Promise<{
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
    mock(userId: string, courseId: string): Promise<{
        exercises: any;
        minutes: number;
        targetLang: any;
        baseLang: any;
    }>;
    completeMock(userId: string, courseId: string, dto: ResultsDto): Promise<{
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
    words(userId: string, courseId: string): Promise<{
        word: any;
        romanization: any;
        meaning: any;
        strength: {};
    }[]>;
    explain(dto: ExplainDto): Promise<{
        text: string;
    }>;
    story(userId: string, courseId: string, storyId: string): Promise<{
        _id: string;
        title: any;
        level: any;
        lines: any;
        questions: any;
        targetLang: any;
        baseLang: any;
    }>;
    completeStory(userId: string, courseId: string, storyId: string, dto: StoryCompleteDto): Promise<{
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
    follow(userId: string, followId: string): Promise<{
        following: boolean;
    }>;
    unfollow(userId: string, followId: string): Promise<{
        following: boolean;
    }>;
    friends(userId: string): Promise<{
        friends: any;
        quest: {
            target: number;
            total: any;
            done: boolean;
        };
        myXp: any;
    }>;
}

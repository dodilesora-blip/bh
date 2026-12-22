import { OnModuleInit } from '@nestjs/common';
import { Model, Types } from 'mongoose';
import { ConfigService } from '@nestjs/config';
import { LanguageCourse, LanguageCourseDocument, LanguageFollowDocument, LanguageMemoryDocument, LanguageProfileDocument } from './schemas/language.schemas';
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
    private livesNow;
    private livesPatch;
    private hasPlan;
    updateMe(userId: string, dto: UpdateLanguageProfileDto): Promise<{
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
    courses(userId: string, uiLang?: string): Promise<{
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
    private award;
    private locate;
    private findCourse;
    private remember;
    private finishedExercises;
    practice(userId: string, courseId: string, kind?: 'review' | 'mistakes'): Promise<{
        dueCount: number;
        exercises: any[];
        targetLang: any;
        baseLang: any;
    }>;
    completePractice(userId: string, courseId: string, dto: ResultsDto): Promise<{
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
    dueCount(userId: string, courseId: any): Promise<number>;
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
    adminCourses(): import("mongoose").Query<(import("mongoose").FlattenMaps<LanguageCourseDocument> & Required<{
        _id: Types.ObjectId;
    }> & {
        __v: number;
    })[], import("mongoose").Document<unknown, {}, LanguageCourseDocument, {}, {}> & LanguageCourse & import("mongoose").Document<Types.ObjectId, any, any, Record<string, any>, {}> & Required<{
        _id: Types.ObjectId;
    }> & {
        __v: number;
    }, {}, LanguageCourseDocument, "find", {}>;
    createCourse(dto: CourseDto): Promise<import("mongoose").Document<unknown, {}, LanguageCourseDocument, {}, {}> & LanguageCourse & import("mongoose").Document<Types.ObjectId, any, any, Record<string, any>, {}> & Required<{
        _id: Types.ObjectId;
    }> & {
        __v: number;
    }>;
    updateCourse(id: string, dto: UpdateCourseDto): Promise<import("mongoose").FlattenMaps<LanguageCourseDocument> & Required<{
        _id: Types.ObjectId;
    }> & {
        __v: number;
    }>;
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
    buy(userId: string, item: 'freeze' | 'refill'): Promise<{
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
    spendLives(userId: string, count: number): Promise<{
        lives: null;
    } | {
        lives: number;
    }>;
    badges(userId: string): Promise<{
        earnedAt: Date | null;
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
    words(userId: string, courseId: string): Promise<{
        word: any;
        romanization: any;
        meaning: any;
        strength: number;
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
    follow(userId: string, followId: string): Promise<{
        following: boolean;
    }>;
    unfollow(userId: string, followId: string): Promise<{
        following: boolean;
    }>;
    friends(userId: string): Promise<{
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
}

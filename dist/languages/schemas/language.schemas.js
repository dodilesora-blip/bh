"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var _a, _b, _c, _d, _e;
Object.defineProperty(exports, "__esModule", { value: true });
exports.LanguageFollowSchema = exports.LanguageFollow = exports.LanguageMemorySchema = exports.LanguageMemory = exports.LanguageProfileSchema = exports.LanguageProfile = exports.LanguageCourseSchema = exports.LanguageCourse = exports.StorySchema = exports.Story = exports.UnitSchema = exports.Unit = exports.LessonSchema = exports.Lesson = exports.ExerciseSchema = exports.Exercise = exports.EXERCISE_TYPES = exports.LANGS = void 0;
const mongoose_1 = require("@nestjs/mongoose");
const mongoose_2 = require("mongoose");
exports.LANGS = ['fr', 'en', 'zh'];
exports.EXERCISE_TYPES = ['choice', 'tiles', 'type', 'match', 'fill', 'listen', 'speak'];
let Exercise = class Exercise {
    type;
    instruction;
    prompt;
    promptRomanization;
    promptLang;
    answers;
    options;
    optionsRomanization;
    pairs;
    answerLang;
    explanation;
};
exports.Exercise = Exercise;
__decorate([
    (0, mongoose_1.Prop)({ enum: exports.EXERCISE_TYPES, required: true }),
    __metadata("design:type", String)
], Exercise.prototype, "type", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: 'translate' }),
    __metadata("design:type", String)
], Exercise.prototype, "instruction", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: '' }),
    __metadata("design:type", String)
], Exercise.prototype, "prompt", void 0);
__decorate([
    (0, mongoose_1.Prop)(),
    __metadata("design:type", String)
], Exercise.prototype, "promptRomanization", void 0);
__decorate([
    (0, mongoose_1.Prop)({ enum: exports.LANGS }),
    __metadata("design:type", String)
], Exercise.prototype, "promptLang", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: [String], default: [] }),
    __metadata("design:type", Array)
], Exercise.prototype, "answers", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: [String], default: [] }),
    __metadata("design:type", Array)
], Exercise.prototype, "options", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: [String], default: undefined }),
    __metadata("design:type", Array)
], Exercise.prototype, "optionsRomanization", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: [{ left: String, right: String, _id: false }], default: [] }),
    __metadata("design:type", Array)
], Exercise.prototype, "pairs", void 0);
__decorate([
    (0, mongoose_1.Prop)({ enum: exports.LANGS }),
    __metadata("design:type", String)
], Exercise.prototype, "answerLang", void 0);
__decorate([
    (0, mongoose_1.Prop)(),
    __metadata("design:type", String)
], Exercise.prototype, "explanation", void 0);
exports.Exercise = Exercise = __decorate([
    (0, mongoose_1.Schema)({ _id: true })
], Exercise);
exports.ExerciseSchema = mongoose_1.SchemaFactory.createForClass(Exercise);
let Lesson = class Lesson {
    title;
    exercises;
    isPublished;
};
exports.Lesson = Lesson;
__decorate([
    (0, mongoose_1.Prop)({ required: true, trim: true }),
    __metadata("design:type", String)
], Lesson.prototype, "title", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: [exports.ExerciseSchema], default: [] }),
    __metadata("design:type", Array)
], Lesson.prototype, "exercises", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: true }),
    __metadata("design:type", Boolean)
], Lesson.prototype, "isPublished", void 0);
exports.Lesson = Lesson = __decorate([
    (0, mongoose_1.Schema)({ _id: true })
], Lesson);
exports.LessonSchema = mongoose_1.SchemaFactory.createForClass(Lesson);
let Unit = class Unit {
    title;
    description;
    level;
    lessons;
    tips;
    seedKey;
};
exports.Unit = Unit;
__decorate([
    (0, mongoose_1.Prop)({ required: true, trim: true }),
    __metadata("design:type", String)
], Unit.prototype, "title", void 0);
__decorate([
    (0, mongoose_1.Prop)({ trim: true }),
    __metadata("design:type", String)
], Unit.prototype, "description", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: 'A1' }),
    __metadata("design:type", String)
], Unit.prototype, "level", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: [exports.LessonSchema], default: [] }),
    __metadata("design:type", Array)
], Unit.prototype, "lessons", void 0);
__decorate([
    (0, mongoose_1.Prop)(),
    __metadata("design:type", String)
], Unit.prototype, "tips", void 0);
__decorate([
    (0, mongoose_1.Prop)(),
    __metadata("design:type", String)
], Unit.prototype, "seedKey", void 0);
exports.Unit = Unit = __decorate([
    (0, mongoose_1.Schema)({ _id: true })
], Unit);
exports.UnitSchema = mongoose_1.SchemaFactory.createForClass(Unit);
let Story = class Story {
    title;
    level;
    unitSeedKey;
    lines;
    questions;
    isPublished;
    seedKey;
};
exports.Story = Story;
__decorate([
    (0, mongoose_1.Prop)({ required: true, trim: true }),
    __metadata("design:type", String)
], Story.prototype, "title", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: 'A1' }),
    __metadata("design:type", String)
], Story.prototype, "level", void 0);
__decorate([
    (0, mongoose_1.Prop)(),
    __metadata("design:type", String)
], Story.prototype, "unitSeedKey", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: [{ speaker: String, text: String, romanization: String, translation: String, _id: false }], default: [] }),
    __metadata("design:type", Array)
], Story.prototype, "lines", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: [exports.ExerciseSchema], default: [] }),
    __metadata("design:type", Array)
], Story.prototype, "questions", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: true }),
    __metadata("design:type", Boolean)
], Story.prototype, "isPublished", void 0);
__decorate([
    (0, mongoose_1.Prop)(),
    __metadata("design:type", String)
], Story.prototype, "seedKey", void 0);
exports.Story = Story = __decorate([
    (0, mongoose_1.Schema)({ _id: true })
], Story);
exports.StorySchema = mongoose_1.SchemaFactory.createForClass(Story);
let LanguageCourse = class LanguageCourse {
    slug;
    targetLang;
    baseLang;
    title;
    description;
    order;
    isPublished;
    units;
    stories;
};
exports.LanguageCourse = LanguageCourse;
__decorate([
    (0, mongoose_1.Prop)({ required: true, unique: true, trim: true }),
    __metadata("design:type", String)
], LanguageCourse.prototype, "slug", void 0);
__decorate([
    (0, mongoose_1.Prop)({ enum: exports.LANGS, required: true }),
    __metadata("design:type", String)
], LanguageCourse.prototype, "targetLang", void 0);
__decorate([
    (0, mongoose_1.Prop)({ enum: exports.LANGS, required: true }),
    __metadata("design:type", String)
], LanguageCourse.prototype, "baseLang", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: Object, default: {} }),
    __metadata("design:type", Object)
], LanguageCourse.prototype, "title", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: Object, default: {} }),
    __metadata("design:type", Object)
], LanguageCourse.prototype, "description", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: 0 }),
    __metadata("design:type", Number)
], LanguageCourse.prototype, "order", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: false, index: true }),
    __metadata("design:type", Boolean)
], LanguageCourse.prototype, "isPublished", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: [exports.UnitSchema], default: [] }),
    __metadata("design:type", Array)
], LanguageCourse.prototype, "units", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: [exports.StorySchema], default: [] }),
    __metadata("design:type", Array)
], LanguageCourse.prototype, "stories", void 0);
exports.LanguageCourse = LanguageCourse = __decorate([
    (0, mongoose_1.Schema)({ timestamps: true })
], LanguageCourse);
exports.LanguageCourseSchema = mongoose_1.SchemaFactory.createForClass(LanguageCourse);
let LanguageProfile = class LanguageProfile {
    userId;
    streak;
    longestStreak;
    lastDay;
    dailyGoal;
    todayKey;
    todayXp;
    totalXp;
    weekKey;
    weekXp;
    reminders;
    courses;
    freezes;
    stars;
    lives;
    livesAt;
    badges;
    lessonsDone;
    perfectLessons;
    division;
    activeDays;
    activeHours;
    reportedWeek;
    settledWeek;
    remindedDay;
};
exports.LanguageProfile = LanguageProfile;
__decorate([
    (0, mongoose_1.Prop)({ type: mongoose_2.Types.ObjectId, ref: 'User', required: true, unique: true }),
    __metadata("design:type", typeof (_a = typeof mongoose_2.Types !== "undefined" && mongoose_2.Types.ObjectId) === "function" ? _a : Object)
], LanguageProfile.prototype, "userId", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: 0 }),
    __metadata("design:type", Number)
], LanguageProfile.prototype, "streak", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: 0 }),
    __metadata("design:type", Number)
], LanguageProfile.prototype, "longestStreak", void 0);
__decorate([
    (0, mongoose_1.Prop)(),
    __metadata("design:type", String)
], LanguageProfile.prototype, "lastDay", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: 20 }),
    __metadata("design:type", Number)
], LanguageProfile.prototype, "dailyGoal", void 0);
__decorate([
    (0, mongoose_1.Prop)(),
    __metadata("design:type", String)
], LanguageProfile.prototype, "todayKey", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: 0 }),
    __metadata("design:type", Number)
], LanguageProfile.prototype, "todayXp", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: 0 }),
    __metadata("design:type", Number)
], LanguageProfile.prototype, "totalXp", void 0);
__decorate([
    (0, mongoose_1.Prop)(),
    __metadata("design:type", String)
], LanguageProfile.prototype, "weekKey", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: 0 }),
    __metadata("design:type", Number)
], LanguageProfile.prototype, "weekXp", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: true }),
    __metadata("design:type", Boolean)
], LanguageProfile.prototype, "reminders", void 0);
__decorate([
    (0, mongoose_1.Prop)({
        type: [{
                courseId: mongoose_2.Types.ObjectId, completed: [String], xp: Number,
                gold: { type: [String], default: [] }, checkpoints: { type: [String], default: [] },
                stories: { type: [String], default: [] }, bestMock: { type: Number, default: 0 }, _id: false,
            }],
        default: [],
    }),
    __metadata("design:type", Array)
], LanguageProfile.prototype, "courses", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: 0 }),
    __metadata("design:type", Number)
], LanguageProfile.prototype, "freezes", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: 0 }),
    __metadata("design:type", Number)
], LanguageProfile.prototype, "stars", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: 5 }),
    __metadata("design:type", Number)
], LanguageProfile.prototype, "lives", void 0);
__decorate([
    (0, mongoose_1.Prop)(),
    __metadata("design:type", Date)
], LanguageProfile.prototype, "livesAt", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: [{ id: String, at: Date, _id: false }], default: [] }),
    __metadata("design:type", Array)
], LanguageProfile.prototype, "badges", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: 0 }),
    __metadata("design:type", Number)
], LanguageProfile.prototype, "lessonsDone", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: 0 }),
    __metadata("design:type", Number)
], LanguageProfile.prototype, "perfectLessons", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: 0 }),
    __metadata("design:type", Number)
], LanguageProfile.prototype, "division", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: [String], default: [] }),
    __metadata("design:type", Array)
], LanguageProfile.prototype, "activeDays", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: [Number], default: () => Array(24).fill(0) }),
    __metadata("design:type", Array)
], LanguageProfile.prototype, "activeHours", void 0);
__decorate([
    (0, mongoose_1.Prop)(),
    __metadata("design:type", String)
], LanguageProfile.prototype, "reportedWeek", void 0);
__decorate([
    (0, mongoose_1.Prop)(),
    __metadata("design:type", String)
], LanguageProfile.prototype, "settledWeek", void 0);
__decorate([
    (0, mongoose_1.Prop)(),
    __metadata("design:type", String)
], LanguageProfile.prototype, "remindedDay", void 0);
exports.LanguageProfile = LanguageProfile = __decorate([
    (0, mongoose_1.Schema)({ timestamps: true })
], LanguageProfile);
exports.LanguageProfileSchema = mongoose_1.SchemaFactory.createForClass(LanguageProfile);
exports.LanguageProfileSchema.index({ lastDay: 1, streak: 1 });
let LanguageMemory = class LanguageMemory {
    userId;
    courseId;
    exerciseId;
    box;
    due;
    seen;
    wrong;
};
exports.LanguageMemory = LanguageMemory;
__decorate([
    (0, mongoose_1.Prop)({ type: mongoose_2.Types.ObjectId, ref: 'User', required: true }),
    __metadata("design:type", typeof (_b = typeof mongoose_2.Types !== "undefined" && mongoose_2.Types.ObjectId) === "function" ? _b : Object)
], LanguageMemory.prototype, "userId", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: mongoose_2.Types.ObjectId, required: true }),
    __metadata("design:type", typeof (_c = typeof mongoose_2.Types !== "undefined" && mongoose_2.Types.ObjectId) === "function" ? _c : Object)
], LanguageMemory.prototype, "courseId", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    __metadata("design:type", String)
], LanguageMemory.prototype, "exerciseId", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: 0, min: 0, max: 5 }),
    __metadata("design:type", Number)
], LanguageMemory.prototype, "box", void 0);
__decorate([
    (0, mongoose_1.Prop)({ required: true }),
    __metadata("design:type", Date)
], LanguageMemory.prototype, "due", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: 0 }),
    __metadata("design:type", Number)
], LanguageMemory.prototype, "seen", void 0);
__decorate([
    (0, mongoose_1.Prop)({ default: 0 }),
    __metadata("design:type", Number)
], LanguageMemory.prototype, "wrong", void 0);
exports.LanguageMemory = LanguageMemory = __decorate([
    (0, mongoose_1.Schema)({ timestamps: true })
], LanguageMemory);
exports.LanguageMemorySchema = mongoose_1.SchemaFactory.createForClass(LanguageMemory);
exports.LanguageMemorySchema.index({ userId: 1, exerciseId: 1 }, { unique: true });
exports.LanguageMemorySchema.index({ userId: 1, courseId: 1, due: 1 });
let LanguageFollow = class LanguageFollow {
    userId;
    followId;
};
exports.LanguageFollow = LanguageFollow;
__decorate([
    (0, mongoose_1.Prop)({ type: mongoose_2.Types.ObjectId, ref: 'User', required: true }),
    __metadata("design:type", typeof (_d = typeof mongoose_2.Types !== "undefined" && mongoose_2.Types.ObjectId) === "function" ? _d : Object)
], LanguageFollow.prototype, "userId", void 0);
__decorate([
    (0, mongoose_1.Prop)({ type: mongoose_2.Types.ObjectId, ref: 'User', required: true }),
    __metadata("design:type", typeof (_e = typeof mongoose_2.Types !== "undefined" && mongoose_2.Types.ObjectId) === "function" ? _e : Object)
], LanguageFollow.prototype, "followId", void 0);
exports.LanguageFollow = LanguageFollow = __decorate([
    (0, mongoose_1.Schema)({ timestamps: true })
], LanguageFollow);
exports.LanguageFollowSchema = mongoose_1.SchemaFactory.createForClass(LanguageFollow);
exports.LanguageFollowSchema.index({ userId: 1, followId: 1 }, { unique: true });
//# sourceMappingURL=language.schemas.js.map
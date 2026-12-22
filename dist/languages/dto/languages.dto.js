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
Object.defineProperty(exports, "__esModule", { value: true });
exports.SpendLivesDto = exports.BuyDto = exports.StoryCompleteDto = exports.ExplainDto = exports.DraftDto = exports.UpdateLessonDto = exports.LessonDto = exports.UnitDto = exports.UpdateCourseDto = exports.CourseDto = exports.ExerciseDto = exports.UpdateLanguageProfileDto = exports.ResultsDto = exports.CompleteLessonDto = exports.ExerciseResultDto = void 0;
const class_transformer_1 = require("class-transformer");
const class_validator_1 = require("class-validator");
const language_schemas_1 = require("../schemas/language.schemas");
const LANG_LIST = language_schemas_1.LANGS;
class ExerciseResultDto {
    exerciseId;
    correct;
    unitId;
}
exports.ExerciseResultDto = ExerciseResultDto;
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(1, 40),
    __metadata("design:type", String)
], ExerciseResultDto.prototype, "exerciseId", void 0);
__decorate([
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], ExerciseResultDto.prototype, "correct", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(1, 40),
    __metadata("design:type", String)
], ExerciseResultDto.prototype, "unitId", void 0);
class CompleteLessonDto {
    mistakes;
    total;
    livesLost;
    results;
}
exports.CompleteLessonDto = CompleteLessonDto;
__decorate([
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(0),
    (0, class_validator_1.Max)(100),
    __metadata("design:type", Number)
], CompleteLessonDto.prototype, "mistakes", void 0);
__decorate([
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(1),
    (0, class_validator_1.Max)(100),
    __metadata("design:type", Number)
], CompleteLessonDto.prototype, "total", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(0),
    (0, class_validator_1.Max)(100),
    __metadata("design:type", Number)
], CompleteLessonDto.prototype, "livesLost", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ArrayMaxSize)(60),
    (0, class_validator_1.ValidateNested)({ each: true }),
    (0, class_transformer_1.Type)(() => ExerciseResultDto),
    __metadata("design:type", Array)
], CompleteLessonDto.prototype, "results", void 0);
class ResultsDto {
    results;
}
exports.ResultsDto = ResultsDto;
__decorate([
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ArrayMaxSize)(60),
    (0, class_validator_1.ValidateNested)({ each: true }),
    (0, class_transformer_1.Type)(() => ExerciseResultDto),
    __metadata("design:type", Array)
], ResultsDto.prototype, "results", void 0);
class UpdateLanguageProfileDto {
    dailyGoal;
    reminders;
}
exports.UpdateLanguageProfileDto = UpdateLanguageProfileDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsIn)([10, 20, 30, 50]),
    __metadata("design:type", Number)
], UpdateLanguageProfileDto.prototype, "dailyGoal", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], UpdateLanguageProfileDto.prototype, "reminders", void 0);
class PairDto {
    left;
    right;
}
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(1, 120),
    __metadata("design:type", String)
], PairDto.prototype, "left", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(1, 120),
    __metadata("design:type", String)
], PairDto.prototype, "right", void 0);
class ExerciseDto {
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
}
exports.ExerciseDto = ExerciseDto;
__decorate([
    (0, class_validator_1.IsIn)(language_schemas_1.EXERCISE_TYPES),
    __metadata("design:type", String)
], ExerciseDto.prototype, "type", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsIn)(['translate', 'meaning', 'pairs', 'complete', 'listen', 'speak']),
    __metadata("design:type", String)
], ExerciseDto.prototype, "instruction", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(300),
    __metadata("design:type", String)
], ExerciseDto.prototype, "prompt", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(300),
    __metadata("design:type", String)
], ExerciseDto.prototype, "promptRomanization", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsIn)(LANG_LIST),
    __metadata("design:type", String)
], ExerciseDto.prototype, "promptLang", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ArrayMaxSize)(10),
    (0, class_validator_1.IsString)({ each: true }),
    (0, class_validator_1.MaxLength)(300, { each: true }),
    __metadata("design:type", Array)
], ExerciseDto.prototype, "answers", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ArrayMaxSize)(16),
    (0, class_validator_1.IsString)({ each: true }),
    (0, class_validator_1.MaxLength)(120, { each: true }),
    __metadata("design:type", Array)
], ExerciseDto.prototype, "options", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ArrayMaxSize)(16),
    (0, class_validator_1.IsString)({ each: true }),
    (0, class_validator_1.MaxLength)(120, { each: true }),
    __metadata("design:type", Array)
], ExerciseDto.prototype, "optionsRomanization", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ArrayMaxSize)(6),
    (0, class_validator_1.ValidateNested)({ each: true }),
    (0, class_transformer_1.Type)(() => PairDto),
    __metadata("design:type", Array)
], ExerciseDto.prototype, "pairs", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsIn)(LANG_LIST),
    __metadata("design:type", String)
], ExerciseDto.prototype, "answerLang", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(300),
    __metadata("design:type", String)
], ExerciseDto.prototype, "explanation", void 0);
class CourseDto {
    slug;
    targetLang;
    baseLang;
    titleEn;
    titleFr;
    descriptionEn;
    descriptionFr;
}
exports.CourseDto = CourseDto;
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(3, 60),
    __metadata("design:type", String)
], CourseDto.prototype, "slug", void 0);
__decorate([
    (0, class_validator_1.IsIn)(LANG_LIST),
    __metadata("design:type", String)
], CourseDto.prototype, "targetLang", void 0);
__decorate([
    (0, class_validator_1.IsIn)(LANG_LIST),
    __metadata("design:type", String)
], CourseDto.prototype, "baseLang", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(2, 60),
    __metadata("design:type", String)
], CourseDto.prototype, "titleEn", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(2, 60),
    __metadata("design:type", String)
], CourseDto.prototype, "titleFr", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(300),
    __metadata("design:type", String)
], CourseDto.prototype, "descriptionEn", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(300),
    __metadata("design:type", String)
], CourseDto.prototype, "descriptionFr", void 0);
class UpdateCourseDto {
    titleEn;
    titleFr;
    descriptionEn;
    descriptionFr;
    isPublished;
    order;
}
exports.UpdateCourseDto = UpdateCourseDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(2, 60),
    __metadata("design:type", String)
], UpdateCourseDto.prototype, "titleEn", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(2, 60),
    __metadata("design:type", String)
], UpdateCourseDto.prototype, "titleFr", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(300),
    __metadata("design:type", String)
], UpdateCourseDto.prototype, "descriptionEn", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(300),
    __metadata("design:type", String)
], UpdateCourseDto.prototype, "descriptionFr", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], UpdateCourseDto.prototype, "isPublished", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(0),
    (0, class_validator_1.Max)(999),
    __metadata("design:type", Number)
], UpdateCourseDto.prototype, "order", void 0);
class UnitDto {
    title;
    description;
    tips;
    level;
}
exports.UnitDto = UnitDto;
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(2, 80),
    __metadata("design:type", String)
], UnitDto.prototype, "title", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(200),
    __metadata("design:type", String)
], UnitDto.prototype, "description", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(2000),
    __metadata("design:type", String)
], UnitDto.prototype, "tips", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsIn)(['A1', 'A2', 'B1', 'B2', 'C1', 'C2']),
    __metadata("design:type", String)
], UnitDto.prototype, "level", void 0);
class LessonDto {
    title;
}
exports.LessonDto = LessonDto;
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(2, 80),
    __metadata("design:type", String)
], LessonDto.prototype, "title", void 0);
class UpdateLessonDto {
    title;
    isPublished;
    exercises;
}
exports.UpdateLessonDto = UpdateLessonDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(2, 80),
    __metadata("design:type", String)
], UpdateLessonDto.prototype, "title", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], UpdateLessonDto.prototype, "isPublished", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ArrayMaxSize)(30),
    (0, class_validator_1.ValidateNested)({ each: true }),
    (0, class_transformer_1.Type)(() => ExerciseDto),
    __metadata("design:type", Array)
], UpdateLessonDto.prototype, "exercises", void 0);
class DraftDto {
    targetLang;
    baseLang;
    theme;
    level;
}
exports.DraftDto = DraftDto;
__decorate([
    (0, class_validator_1.IsIn)(LANG_LIST),
    __metadata("design:type", String)
], DraftDto.prototype, "targetLang", void 0);
__decorate([
    (0, class_validator_1.IsIn)(LANG_LIST),
    __metadata("design:type", String)
], DraftDto.prototype, "baseLang", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(3, 120),
    __metadata("design:type", String)
], DraftDto.prototype, "theme", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsIn)(['A1', 'A2', 'B1', 'B2', 'C1', 'C2']),
    __metadata("design:type", String)
], DraftDto.prototype, "level", void 0);
class ExplainDto {
    targetLang;
    baseLang;
    prompt;
    expected;
    given;
}
exports.ExplainDto = ExplainDto;
__decorate([
    (0, class_validator_1.IsIn)(LANG_LIST),
    __metadata("design:type", String)
], ExplainDto.prototype, "targetLang", void 0);
__decorate([
    (0, class_validator_1.IsIn)(LANG_LIST),
    __metadata("design:type", String)
], ExplainDto.prototype, "baseLang", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(1, 300),
    __metadata("design:type", String)
], ExplainDto.prototype, "prompt", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(1, 300),
    __metadata("design:type", String)
], ExplainDto.prototype, "expected", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(300),
    __metadata("design:type", String)
], ExplainDto.prototype, "given", void 0);
class StoryCompleteDto {
    correct;
    total;
}
exports.StoryCompleteDto = StoryCompleteDto;
__decorate([
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(0),
    (0, class_validator_1.Max)(20),
    __metadata("design:type", Number)
], StoryCompleteDto.prototype, "correct", void 0);
__decorate([
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(1),
    (0, class_validator_1.Max)(20),
    __metadata("design:type", Number)
], StoryCompleteDto.prototype, "total", void 0);
class BuyDto {
    item;
}
exports.BuyDto = BuyDto;
__decorate([
    (0, class_validator_1.IsIn)(['freeze', 'refill']),
    __metadata("design:type", String)
], BuyDto.prototype, "item", void 0);
class SpendLivesDto {
    count;
}
exports.SpendLivesDto = SpendLivesDto;
__decorate([
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(1),
    (0, class_validator_1.Max)(5),
    __metadata("design:type", Number)
], SpendLivesDto.prototype, "count", void 0);
//# sourceMappingURL=languages.dto.js.map
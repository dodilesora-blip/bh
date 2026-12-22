import { ConfigService } from '@nestjs/config';
import { Document, Model } from 'mongoose';
import { MessageDocument } from '../chat/schemas/message.schema';
import { ReviewDocument } from '../reviews/schemas/review.schema';
export declare const TRANSLATION_LANGUAGES: readonly ["en", "fr"];
export type TranslationLanguage = (typeof TRANSLATION_LANGUAGES)[number];
export declare class Translation {
    key: string;
    text: string;
    createdAt: Date;
}
export type TranslationDocument = Translation & Document;
export declare const TranslationSchema: import("mongoose").Schema<Translation, Model<Translation, any, any, any, Document<unknown, any, Translation, any, {}> & Translation & {
    _id: import("mongoose").Types.ObjectId;
} & {
    __v: number;
}, any>, {}, {}, {}, {}, import("mongoose").DefaultSchemaOptions, Translation, Document<unknown, {}, import("mongoose").FlatRecord<Translation>, {}, import("mongoose").DefaultSchemaOptions> & import("mongoose").FlatRecord<Translation> & {
    _id: import("mongoose").Types.ObjectId;
} & {
    __v: number;
}>;
export declare function translationPrompt(target: TranslationLanguage): string;
export declare function wrapUserText(text: string): string;
export declare class TranslationsService {
    private readonly translationModel;
    private readonly messageModel;
    private readonly reviewModel;
    private readonly logger;
    private readonly client;
    private readonly model;
    constructor(translationModel: Model<TranslationDocument>, messageModel: Model<MessageDocument>, reviewModel: Model<ReviewDocument>, config: ConfigService);
    get enabled(): boolean;
    translateMessage(userId: string, messageId: string, target: TranslationLanguage): Promise<{
        text: string;
        sameAsOriginal: boolean;
    }>;
    translateReview(userId: string, reviewId: string, target: TranslationLanguage): Promise<{
        text: string;
        sameAsOriginal: boolean;
    }>;
    private translate;
    private requestTranslation;
}

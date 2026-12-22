import { TranslationLanguage, TranslationsService } from './translations.service';
declare class TranslateDto {
    target: TranslationLanguage;
}
export declare class TranslationsController {
    private readonly translations;
    constructor(translations: TranslationsService);
    status(): {
        enabled: boolean;
    };
    message(id: string, dto: TranslateDto, req: any): Promise<{
        text: string;
        sameAsOriginal: boolean;
    }>;
    review(id: string, dto: TranslateDto, req: any): Promise<{
        text: string;
        sameAsOriginal: boolean;
    }>;
}
export declare class TranslationsModule {
}
export {};

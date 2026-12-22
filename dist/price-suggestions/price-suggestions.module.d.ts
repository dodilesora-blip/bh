import { PriceSuggestionsService } from './price-suggestions.service';
export declare class PriceSuggestionsController {
    private readonly suggestions;
    constructor(suggestions: PriceSuggestionsService);
    forListing(propertyId: string, req: any): Promise<import("./price-suggestions.service").PriceSuggestion>;
}
export declare class PriceSuggestionsModule {
}

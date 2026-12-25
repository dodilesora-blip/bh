import type { ValidationError } from 'class-validator';
export declare function refusedFields(errors: ValidationError[], parent?: string): {
    field: string;
    rules: string[];
}[];
export declare const maskPhone: (phone?: string | null) => string;

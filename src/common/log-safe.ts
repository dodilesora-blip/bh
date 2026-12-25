import type { ValidationError } from 'class-validator';

/**
 * What a refused form may leave in the log: which field, and why. Never the values: class-validator
 * keeps the whole form in `target` and `value`, so passwords and phone numbers would be written down.
 */
export function refusedFields(errors: ValidationError[], parent = ''): { field: string; rules: string[] }[] {
  return errors.flatMap((e) => {
    const field = parent ? `${parent}.${e.property}` : e.property;
    return [
      ...(e.constraints ? [{ field, rules: Object.keys(e.constraints) }] : []),
      ...refusedFields(e.children ?? [], field),
    ];
  });
}

/** The last two digits are enough to follow one payment in the log */
export const maskPhone = (phone?: string | null) => (phone ? `…${String(phone).slice(-2)}` : 'none');

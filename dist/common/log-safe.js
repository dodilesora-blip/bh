"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.maskPhone = void 0;
exports.refusedFields = refusedFields;
function refusedFields(errors, parent = '') {
    return errors.flatMap((e) => {
        const field = parent ? `${parent}.${e.property}` : e.property;
        return [
            ...(e.constraints ? [{ field, rules: Object.keys(e.constraints) }] : []),
            ...refusedFields(e.children ?? [], field),
        ];
    });
}
const maskPhone = (phone) => (phone ? `…${String(phone).slice(-2)}` : 'none');
exports.maskPhone = maskPhone;
//# sourceMappingURL=log-safe.js.map
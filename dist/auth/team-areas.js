"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TEAM_REFUND_LIMIT_XAF = exports.isTeamArea = exports.Area = exports.AREA_KEY = exports.TEAM_AREAS = void 0;
exports.hasArea = hasArea;
exports.assertCanRefund = assertCanRefund;
const common_1 = require("@nestjs/common");
exports.TEAM_AREAS = [
    'listings',
    'users',
    'verification',
    'issues',
    'reports',
    'support',
    'finance_view',
    'finance_refunds',
    'students',
    'content',
    'essentials',
    'notifications',
    'publish_for_host',
];
exports.AREA_KEY = 'teamAreas';
const Area = (...areas) => (0, common_1.SetMetadata)(exports.AREA_KEY, areas);
exports.Area = Area;
const isTeamArea = (a) => exports.TEAM_AREAS.includes(a);
exports.isTeamArea = isTeamArea;
const isAdmin = (user) => user?.role === 'admin';
function hasArea(user, ...areas) {
    if (isAdmin(user))
        return true;
    const mine = Array.isArray(user?.staffPermissions)
        ? user.staffPermissions
        : [];
    return areas.length > 0 && areas.every((a) => mine.includes(a));
}
exports.TEAM_REFUND_LIMIT_XAF = Number(process.env.TEAM_REFUND_LIMIT_XAF) > 0
    ? Number(process.env.TEAM_REFUND_LIMIT_XAF)
    : 100_000;
function assertCanRefund(user, amount) {
    if (isAdmin(user))
        return;
    if (!hasArea(user, 'finance_refunds')) {
        throw new common_1.ForbiddenException({
            message: 'Refunds need the "Finances, refunds" access.',
            code: 'TEAM_NO_REFUNDS',
        });
    }
    if (!amount || amount > exports.TEAM_REFUND_LIMIT_XAF) {
        throw new common_1.ForbiddenException({
            message: `Refunds above ${exports.TEAM_REFUND_LIMIT_XAF.toLocaleString('fr-FR')} XAF, and full refunds, are done by the owner.`,
            code: 'TEAM_REFUND_LIMIT',
            limit: exports.TEAM_REFUND_LIMIT_XAF,
        });
    }
}
//# sourceMappingURL=team-areas.js.map
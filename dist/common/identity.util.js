"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.isIdentityVerified = isIdentityVerified;
function isIdentityVerified(user) {
    return user?.identityVerification?.status === 'verified' || user?.hostProfile?.verificationStatus === 'verified';
}
//# sourceMappingURL=identity.util.js.map
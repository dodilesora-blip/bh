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
var AppleAuth_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.AppleAuth = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const APPLE = 'https://appleid.apple.com';
const KEYS_TTL_MS = 6 * 60 * 60 * 1000;
const KEYS_RETRY_MS = 60 * 1000;
let AppleAuth = AppleAuth_1 = class AppleAuth {
    config;
    logger = new common_1.Logger(AppleAuth_1.name);
    keys = { at: 0, list: [] };
    constructor(config) {
        this.config = config;
    }
    get bundleId() {
        return this.config.get('APPLE_BUNDLE_ID') || 'com.horohouse.app';
    }
    async fetchKeys() {
        const res = await fetch(`${APPLE}/auth/keys`, { signal: AbortSignal.timeout(8000) });
        if (!res.ok)
            throw new Error(`Apple keys: ${res.status}`);
        return (await res.json()).keys ?? [];
    }
    async publicKey(kid) {
        const find = () => this.keys.list.find((k) => k.kid === kid);
        const age = Date.now() - this.keys.at;
        if (age > KEYS_TTL_MS || (!find() && age > KEYS_RETRY_MS)) {
            try {
                this.keys = { at: Date.now(), list: await this.fetchKeys() };
            }
            catch (e) {
                this.logger.warn(`Could not load Apple's keys: ${e?.message}`);
                if (!find())
                    throw new common_1.ServiceUnavailableException('Apple sign-in is not available right now');
            }
        }
        const jwk = find();
        if (!jwk)
            throw new common_1.UnauthorizedException('Apple sign-in could not be checked');
        return crypto.createPublicKey({ key: jwk, format: 'jwk' });
    }
    async verify(identityToken, nonce) {
        const kid = jwt.decode(identityToken, { complete: true })?.header?.kid;
        if (!kid)
            throw new common_1.UnauthorizedException('Apple sign-in could not be checked');
        const key = await this.publicKey(kid);
        let claims;
        try {
            claims = jwt.verify(identityToken, key, { algorithms: ['RS256'], issuer: APPLE, audience: this.bundleId });
        }
        catch (e) {
            this.logger.warn(`Apple token refused: ${e?.message}`);
            throw new common_1.UnauthorizedException('Apple sign-in could not be checked');
        }
        const hashed = crypto.createHash('sha256').update(nonce).digest('hex');
        if (!claims.sub || claims.nonce !== hashed) {
            throw new common_1.UnauthorizedException('Apple sign-in could not be checked');
        }
        return {
            appleId: String(claims.sub),
            email: claims.email ? String(claims.email).trim().toLowerCase() : undefined,
            emailVerified: claims.email_verified === true || claims.email_verified === 'true',
        };
    }
    clientSecret() {
        const team = this.config.get('APPLE_TEAM_ID');
        const kid = this.config.get('APPLE_KEY_ID');
        const key = this.config.get('APPLE_PRIVATE_KEY');
        if (!team || !kid || !key)
            return null;
        return jwt.sign({}, key.replace(/\\n/g, '\n'), {
            algorithm: 'ES256', keyid: kid, issuer: team, subject: this.bundleId, audience: APPLE, expiresIn: '5m',
        });
    }
    async post(path, form) {
        const res = await fetch(`${APPLE}${path}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams(form).toString(),
            signal: AbortSignal.timeout(8000),
        });
        if (!res.ok)
            throw new Error(`Apple ${path}: ${res.status}`);
        return res.json().catch(() => ({}));
    }
    async refreshTokenFor(authorizationCode) {
        try {
            const secret = this.clientSecret();
            if (!secret || !authorizationCode)
                return null;
            const r = await this.post('/auth/token', {
                client_id: this.bundleId, client_secret: secret, code: authorizationCode, grant_type: 'authorization_code',
            });
            return r?.refresh_token ?? null;
        }
        catch (e) {
            this.logger.warn(`No Apple token kept: ${e?.message}`);
            return null;
        }
    }
    async revoke(refreshToken) {
        try {
            const secret = this.clientSecret();
            if (!secret)
                return false;
            await this.post('/auth/revoke', {
                client_id: this.bundleId, client_secret: secret, token: refreshToken, token_type_hint: 'refresh_token',
            });
            return true;
        }
        catch (e) {
            this.logger.warn(`Apple access not revoked: ${e?.message}`);
            return false;
        }
    }
};
exports.AppleAuth = AppleAuth;
exports.AppleAuth = AppleAuth = AppleAuth_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [config_1.ConfigService])
], AppleAuth);
//# sourceMappingURL=apple-auth.js.map
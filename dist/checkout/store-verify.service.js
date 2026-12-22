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
var StoreVerifyService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.StoreVerifyService = exports.StorePurchaseRejected = void 0;
exports.accountTokenFor = accountTokenFor;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const crypto = require("crypto");
class StorePurchaseRejected extends Error {
    code;
    constructor(code, message) {
        super(message);
        this.code = code;
    }
}
exports.StorePurchaseRejected = StorePurchaseRejected;
const b64url = (b) => Buffer.from(b).toString('base64').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
function accountTokenFor(userId) {
    const h = crypto.createHash('sha256').update(`horohouse:${userId}`).digest('hex');
    return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-${((parseInt(h[16], 16) & 0x3) | 0x8).toString(16)}${h.slice(17, 20)}-${h.slice(20, 32)}`;
}
let StoreVerifyService = StoreVerifyService_1 = class StoreVerifyService {
    config;
    logger = new common_1.Logger(StoreVerifyService_1.name);
    googleToken = null;
    constructor(config) {
        this.config = config;
    }
    isConfigured(platform) {
        return platform === 'ios'
            ? !!(this.config.get('APPLE_IAP_ISSUER_ID') && this.config.get('APPLE_IAP_KEY_ID') && this.config.get('APPLE_IAP_PRIVATE_KEY'))
            : !!this.config.get('GOOGLE_PLAY_SERVICE_ACCOUNT_JSON');
    }
    async verify(platform, productId, proof) {
        if (!this.isConfigured(platform)) {
            throw new common_1.ServiceUnavailableException({
                code: 'STORE_BILLING_NOT_SET_UP',
                message: platform === 'ios' ? 'Apple purchases aren’t set up on the server yet.' : 'Google Play purchases aren’t set up on the server yet.',
            });
        }
        return platform === 'ios' ? this.verifyApple(productId, proof) : this.verifyGoogle(productId, proof);
    }
    async consumeGoogle(productId, purchaseToken) {
        const pkg = this.googlePackage();
        const url = `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${encodeURIComponent(pkg)}/purchases/products/${encodeURIComponent(productId)}/tokens/${encodeURIComponent(purchaseToken)}:consume`;
        const res = await fetch(url, { method: 'POST', headers: { Authorization: `Bearer ${await this.googleAccessToken()}` } });
        if (!res.ok && res.status !== 400) {
            this.logger.warn(`Google consume failed (${res.status}) for ${productId}`);
        }
    }
    appleJwt() {
        const now = Math.floor(Date.now() / 1000);
        const header = { alg: 'ES256', kid: this.config.get('APPLE_IAP_KEY_ID'), typ: 'JWT' };
        const payload = {
            iss: this.config.get('APPLE_IAP_ISSUER_ID'),
            iat: now,
            exp: now + 20 * 60,
            aud: 'appstoreconnect-v1',
            bid: this.appleBundle(),
        };
        const data = `${b64url(JSON.stringify(header))}.${b64url(JSON.stringify(payload))}`;
        const key = String(this.config.get('APPLE_IAP_PRIVATE_KEY')).replace(/\\n/g, '\n');
        const sig = crypto.sign('sha256', Buffer.from(data), { key, dsaEncoding: 'ieee-p1363' });
        return `${data}.${b64url(sig)}`;
    }
    appleBundle() {
        return this.config.get('APPLE_BUNDLE_ID') || 'com.horohouse.app';
    }
    async verifyApple(productId, transactionId) {
        if (!/^\d{1,30}$/.test(transactionId))
            throw new StorePurchaseRejected('BAD_PROOF', 'Invalid Apple transaction id.');
        const jwt = this.appleJwt();
        let body = null;
        for (const host of ['https://api.storekit.itunes.apple.com', 'https://api.storekit-sandbox.itunes.apple.com']) {
            const res = await fetch(`${host}/inApps/v1/transactions/${transactionId}`, { headers: { Authorization: `Bearer ${jwt}` } });
            if (res.status === 404)
                continue;
            if (!res.ok)
                throw new common_1.ServiceUnavailableException('Could not reach Apple to check the purchase. Try again.');
            body = await res.json();
            break;
        }
        if (!body?.signedTransactionInfo)
            throw new StorePurchaseRejected('NOT_FOUND', 'Apple doesn’t know this purchase.');
        const tx = JSON.parse(Buffer.from(String(body.signedTransactionInfo).split('.')[1], 'base64url').toString('utf8'));
        if (tx.bundleId !== this.appleBundle())
            throw new StorePurchaseRejected('WRONG_APP', 'This purchase is for another app.');
        if (tx.productId !== productId)
            throw new StorePurchaseRejected('WRONG_PRODUCT', 'This purchase is for another product.');
        if (tx.revocationDate)
            throw new StorePurchaseRejected('REFUNDED', 'This purchase was refunded.');
        return {
            platform: 'ios',
            reference: `apple:${tx.transactionId}`,
            productId: tx.productId,
            accountToken: tx.appAccountToken ? String(tx.appAccountToken).toLowerCase() : undefined,
            environment: tx.environment,
            price: typeof tx.price === 'number' && tx.currency ? { amount: tx.price / 1000, currency: tx.currency } : undefined,
        };
    }
    googlePackage() {
        return this.config.get('GOOGLE_PLAY_PACKAGE_NAME') || 'com.horohouse.app';
    }
    async googleAccessToken() {
        if (this.googleToken && this.googleToken.until > Date.now() + 60_000)
            return this.googleToken.value;
        let account;
        try {
            account = JSON.parse(String(this.config.get('GOOGLE_PLAY_SERVICE_ACCOUNT_JSON')));
        }
        catch {
            throw new common_1.ServiceUnavailableException('GOOGLE_PLAY_SERVICE_ACCOUNT_JSON is not valid JSON');
        }
        const now = Math.floor(Date.now() / 1000);
        const tokenUri = account.token_uri || 'https://oauth2.googleapis.com/token';
        const claim = {
            iss: account.client_email,
            scope: 'https://www.googleapis.com/auth/androidpublisher',
            aud: tokenUri,
            iat: now,
            exp: now + 3600,
        };
        const data = `${b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))}.${b64url(JSON.stringify(claim))}`;
        const sig = crypto.sign('sha256', Buffer.from(data), String(account.private_key).replace(/\\n/g, '\n'));
        const res = await fetch(tokenUri, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${data}.${b64url(sig)}` }).toString(),
        });
        if (!res.ok)
            throw new common_1.ServiceUnavailableException('Could not sign in to Google Play to check the purchase.');
        const json = await res.json();
        this.googleToken = { value: json.access_token, until: Date.now() + (Number(json.expires_in) || 3600) * 1000 };
        return this.googleToken.value;
    }
    async verifyGoogle(productId, purchaseToken) {
        if (!purchaseToken || purchaseToken.length > 4096)
            throw new StorePurchaseRejected('BAD_PROOF', 'Invalid Google purchase token.');
        const pkg = this.googlePackage();
        const url = `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${encodeURIComponent(pkg)}/purchases/products/${encodeURIComponent(productId)}/tokens/${encodeURIComponent(purchaseToken)}`;
        const res = await fetch(url, { headers: { Authorization: `Bearer ${await this.googleAccessToken()}` } });
        if (res.status === 404 || res.status === 400)
            throw new StorePurchaseRejected('NOT_FOUND', 'Google doesn’t know this purchase.');
        if (!res.ok)
            throw new common_1.ServiceUnavailableException('Could not reach Google Play to check the purchase. Try again.');
        const p = await res.json();
        if (p.purchaseState === 2)
            throw new StorePurchaseRejected('PENDING', 'The payment isn’t complete yet.');
        if (p.purchaseState !== 0)
            throw new StorePurchaseRejected('CANCELLED', 'This purchase was cancelled.');
        return {
            platform: 'android',
            reference: `google:${p.orderId || crypto.createHash('sha256').update(purchaseToken).digest('hex')}`,
            productId,
            accountToken: p.obfuscatedExternalAccountId ? String(p.obfuscatedExternalAccountId).toLowerCase() : undefined,
            environment: p.purchaseType === 0 ? 'Test' : 'Production',
        };
    }
};
exports.StoreVerifyService = StoreVerifyService;
exports.StoreVerifyService = StoreVerifyService = StoreVerifyService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [config_1.ConfigService])
], StoreVerifyService);
//# sourceMappingURL=store-verify.service.js.map
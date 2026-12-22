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
var NearbyService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.NearbyService = exports.NEARBY_RADIUS = void 0;
exports.distanceM = distanceM;
exports.pickNearby = pickNearby;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const axios_1 = require("axios");
exports.NEARBY_RADIUS = 2000;
const PER_CATEGORY = 5;
const SERVERS = [
    'https://overpass-api.de/api/interpreter',
    'https://overpass.kumi.systems/api/interpreter',
];
function categoryOf(tags) {
    const a = tags.amenity;
    if (a === 'place_of_worship') {
        if (tags.religion === 'muslim')
            return 'mosque';
        if (tags.religion === 'christian' || !tags.religion)
            return 'church';
        return null;
    }
    if (a === 'hospital' || a === 'clinic' || a === 'doctors')
        return 'hospital';
    if (a === 'pharmacy' || tags.healthcare === 'pharmacy')
        return 'pharmacy';
    if (a === 'restaurant' || a === 'fast_food' || a === 'cafe')
        return 'restaurant';
    if (a === 'school' ||
        a === 'university' ||
        a === 'college' ||
        a === 'kindergarten')
        return 'school';
    if (a === 'marketplace' ||
        tags.shop === 'supermarket' ||
        tags.shop === 'mall')
        return 'market';
    if (a === 'bank' || a === 'atm')
        return 'bank';
    if (a === 'fuel')
        return 'fuel';
    if (a === 'bus_station' || tags.highway === 'bus_stop' || a === 'taxi')
        return 'transport';
    return null;
}
function distanceM(lat1, lon1, lat2, lon2) {
    const R = 6371000;
    const rad = (d) => (d * Math.PI) / 180;
    const dLat = rad(lat2 - lat1);
    const dLon = rad(lon2 - lon1);
    const h = Math.sin(dLat / 2) ** 2 +
        Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
    return Math.round(2 * R * Math.asin(Math.sqrt(h)));
}
function pickNearby(elements, lat, lon) {
    const byCat = new Map();
    const seen = new Set();
    for (const el of elements ?? []) {
        const tags = el?.tags ?? {};
        const cat = categoryOf(tags);
        if (!cat)
            continue;
        const pLat = Number(el.lat ?? el.center?.lat);
        const pLon = Number(el.lon ?? el.center?.lon);
        if (!Number.isFinite(pLat) || !Number.isFinite(pLon))
            continue;
        const name = (tags.name || tags['name:fr'] || tags['name:en'] || '').trim() || null;
        const key = `${cat}|${name ?? ''}|${pLat.toFixed(3)}|${pLon.toFixed(3)}`;
        if (seen.has(key))
            continue;
        seen.add(key);
        const list = byCat.get(cat) ?? [];
        list.push({
            category: cat,
            name,
            distance: distanceM(lat, lon, pLat, pLon),
            lat: pLat,
            lon: pLon,
        });
        byCat.set(cat, list);
    }
    const out = [];
    for (const list of byCat.values()) {
        list.sort((a, b) => (a.name ? 0 : 1) - (b.name ? 0 : 1) || a.distance - b.distance);
        out.push(...list.slice(0, PER_CATEGORY).sort((a, b) => a.distance - b.distance));
    }
    return out.sort((a, b) => a.distance - b.distance);
}
let NearbyService = NearbyService_1 = class NearbyService {
    logger = new common_1.Logger(NearbyService_1.name);
    userAgent;
    queue = Promise.resolve();
    cache = new Map();
    constructor(config) {
        const contact = config.get('NOMINATIM_EMAIL') ??
            config.get('FROM_EMAIL') ??
            '';
        this.userAgent = `HoroHouse/1.0${contact ? ` (${contact})` : ''}`;
    }
    async around(lat, lon) {
        const key = `${lat.toFixed(4)},${lon.toFixed(4)}`;
        const hit = this.cache.get(key);
        if (hit && Date.now() - hit.at < 24 * 60 * 60 * 1000)
            return hit.places;
        const r = exports.NEARBY_RADIUS;
        const at = `(around:${r},${lat},${lon})`;
        const query = `[out:json][timeout:20];(
      nwr${at}["amenity"~"^(place_of_worship|hospital|clinic|doctors|pharmacy|restaurant|fast_food|cafe|school|university|college|kindergarten|marketplace|bank|atm|fuel|bus_station|taxi)$"];
      nwr${at}["shop"~"^(supermarket|mall)$"];
    );out center tags 400;`;
        const run = this.queue.then(async () => {
            let lastErr;
            for (const url of SERVERS) {
                try {
                    const res = await axios_1.default.post(url, `data=${encodeURIComponent(query)}`, {
                        headers: {
                            'User-Agent': this.userAgent,
                            'Content-Type': 'application/x-www-form-urlencoded',
                        },
                        timeout: 60000,
                    });
                    return pickNearby(res.data?.elements ?? [], lat, lon);
                }
                catch (err) {
                    lastErr = err;
                }
            }
            throw lastErr;
        });
        this.queue = run.catch(() => undefined);
        try {
            const places = await run;
            if (this.cache.size > 2000)
                this.cache.delete(this.cache.keys().next().value);
            this.cache.set(key, { at: Date.now(), places });
            return places;
        }
        catch (err) {
            this.logger.warn(`Overpass failed: ${err?.message}`);
            throw new common_1.ServiceUnavailableException('Nearby places are unavailable right now');
        }
    }
};
exports.NearbyService = NearbyService;
exports.NearbyService = NearbyService = NearbyService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [config_1.ConfigService])
], NearbyService);
//# sourceMappingURL=nearby.service.js.map
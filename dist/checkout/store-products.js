"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.STORE_BOOST_HOURS = exports.STORE_BOOSTS = exports.STORE_CYCLES = exports.STORE_PLANS = exports.STORE_PRODUCT_PREFIX = void 0;
exports.storeProductId = storeProductId;
exports.parseStoreProductId = parseStoreProductId;
exports.allStoreProducts = allStoreProducts;
exports.STORE_PRODUCT_PREFIX = 'com.horohouse.app';
exports.STORE_PLANS = ['host_starter', 'host_growth', 'host_pro', 'host_elite'];
exports.STORE_CYCLES = ['monthly', 'quarterly', 'yearly'];
exports.STORE_BOOSTS = ['standard', 'featured', 'homepage', 'social_media'];
exports.STORE_BOOST_HOURS = [24, 168, 720];
function storeProductId(p) {
    return p.purpose === 'subscription'
        ? `${exports.STORE_PRODUCT_PREFIX}.plan.${p.planName}.${p.billingCycle}`
        : `${exports.STORE_PRODUCT_PREFIX}.boost.${p.boostType}.${p.duration}`;
}
function parseStoreProductId(id) {
    const plan = new RegExp(`^${exports.STORE_PRODUCT_PREFIX.replace(/\./g, '\\.')}\\.plan\\.([a-z_]+)\\.([a-z]+)$`).exec(id);
    if (plan && exports.STORE_PLANS.includes(plan[1]) && exports.STORE_CYCLES.includes(plan[2])) {
        return { purpose: 'subscription', planName: plan[1], billingCycle: plan[2] };
    }
    const boost = new RegExp(`^${exports.STORE_PRODUCT_PREFIX.replace(/\./g, '\\.')}\\.boost\\.([a-z_]+)\\.(\\d+)$`).exec(id);
    if (boost && exports.STORE_BOOSTS.includes(boost[1]) && exports.STORE_BOOST_HOURS.includes(Number(boost[2]))) {
        return { purpose: 'boost', boostType: boost[1], duration: Number(boost[2]) };
    }
    return null;
}
function allStoreProducts() {
    return [
        ...exports.STORE_PLANS.flatMap((planName) => exports.STORE_CYCLES.map((billingCycle) => storeProductId({ purpose: 'subscription', planName, billingCycle }))),
        ...exports.STORE_BOOSTS.flatMap((boostType) => exports.STORE_BOOST_HOURS.map((duration) => storeProductId({ purpose: 'boost', boostType, duration }))),
    ];
}
//# sourceMappingURL=store-products.js.map
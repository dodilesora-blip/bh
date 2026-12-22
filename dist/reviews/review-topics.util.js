"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.REVIEW_TOPICS = void 0;
exports.fold = fold;
exports.topicsOf = topicsOf;
exports.countMentions = countMentions;
exports.isReviewTopic = isReviewTopic;
exports.REVIEW_TOPICS = [
    'location', 'cleanliness', 'hospitality', 'comfort', 'value', 'security', 'wifi', 'quiet',
];
const WORDS = {
    location: ['location', 'located', 'emplacement', 'situ', 'quartier', 'neighbo', 'central', 'centre', 'proche', 'close to', 'near!', 'walking distance', 'accessible'],
    cleanliness: ['clean', 'propre', 'proprete', 'spotless', 'tidy', 'impeccable', 'nettoy'],
    hospitality: ['host!', 'hosts!', 'hote!', 'hotes!', 'hotesse', 'welcom', 'accueil', 'friendly', 'chaleureu', 'sympa', 'helpful', 'disponible', 'responsive', 'reactif', 'kind!', 'gentil', 'aimable', 'hospitalit'],
    comfort: ['comfort', 'confort', 'cosy', 'cozy', 'spacious', 'spacieu', 'lit!', 'lits!', 'bed!', 'beds!', 'literie', 'matelas', 'mattress'],
    value: ['value', 'price', 'prix', 'worth', 'rapport qualit', 'affordable', 'abordable', 'cheap', 'bon marche'],
    security: ['safe', 'secur', 'securi', 'gardien', 'guard', 'watchman', 'surveill'],
    wifi: ['wifi', 'wi-fi', 'internet', 'connexion', 'connection'],
    quiet: ['quiet', 'calm', 'calme', 'tranquil', 'peaceful', 'paisible', 'silenc'],
};
function fold(text) {
    return String(text ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const stem = (s) => (s.endsWith('!') ? `${escape(s.slice(0, -1))}(?![a-z])` : escape(s));
const MATCHERS = Object.fromEntries(exports.REVIEW_TOPICS.map((topic) => [topic, new RegExp(`(^|[^a-z])(${WORDS[topic].map(stem).join('|')})`)]));
function topicsOf(text) {
    const folded = fold(text);
    return exports.REVIEW_TOPICS.filter((topic) => MATCHERS[topic].test(folded));
}
function countMentions(texts) {
    const counts = new Map();
    for (const text of texts)
        for (const topic of topicsOf(text))
            counts.set(topic, (counts.get(topic) ?? 0) + 1);
    return [...counts.entries()].map(([topic, count]) => ({ topic, count })).sort((a, b) => b.count - a.count);
}
function isReviewTopic(value) {
    return typeof value === 'string' && exports.REVIEW_TOPICS.includes(value);
}
//# sourceMappingURL=review-topics.util.js.map
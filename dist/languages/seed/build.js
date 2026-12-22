"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.starterCourses = starterCourses;
const phrases_1 = require("./phrases");
const phrases_advanced_1 = require("./phrases-advanced");
const FR_EN_UNITS = [...phrases_1.FR_EN_UNITS, ...phrases_advanced_1.FR_EN_ADVANCED];
const ZH_UNITS = [...phrases_1.ZH_UNITS, ...phrases_advanced_1.ZH_ADVANCED];
const PINYIN = new Map();
for (const u of ZH_UNITS)
    for (const l of u.lessons)
        for (const p of l.phrases) {
            const w = p.zh.split(/\s+/).filter(Boolean);
            const py = p.py.split(/\s+/).filter(Boolean);
            if (w.length === 1)
                PINYIN.set(w[0], p.py);
            else if (w.length === py.length)
                w.forEach((x, i) => { if (!PINYIN.has(x))
                    PINYIN.set(x, py[i]); });
        }
const romanize = (opts, lang) => (lang === 'zh' ? opts.map((o) => PINYIN.get(o) ?? '') : undefined);
const words = (s) => s.replace(/[?!.,]/g, ' ').split(/\s+/).filter(Boolean);
const show = (s, lang) => (lang === 'zh' ? s.replace(/\s+/g, '') : s);
function shuffle(arr, seed) {
    const a = [...arr];
    let x = seed || 1;
    for (let i = a.length - 1; i > 0; i--) {
        x = (x * 9301 + 49297) % 233280;
        const j = Math.floor((x / 233280) * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}
function lessonExercises(items, pool, target, base, seed) {
    const ex = [];
    const others = (it) => {
        const seen = new Set([it.target]);
        return pool.filter((p) => (seen.has(p.target) ? false : (seen.add(p.target), true)));
    };
    items.forEach((it, i) => {
        const wrong = shuffle(others(it), seed + i).slice(0, 3).map((o) => o.base);
        ex.push({
            type: 'choice', instruction: 'meaning', prompt: show(it.target, target), promptRomanization: it.romanization,
            promptLang: target, answers: [it.base], options: shuffle([it.base, ...wrong], seed * 7 + i), pairs: [], answerLang: base,
        });
        const own = words(it.target);
        const decoys = shuffle([...new Set(others(it).flatMap((o) => words(o.target)).filter((w) => !own.includes(w)))], seed + 31 * i).slice(0, Math.min(3, Math.max(2, 6 - own.length)));
        const bank = shuffle([...own, ...decoys], seed * 13 + i);
        ex.push({
            type: 'tiles', instruction: 'translate', prompt: it.base, promptLang: base,
            answers: [own.join(' ')], options: bank, optionsRomanization: romanize(bank, target), pairs: [], answerLang: target,
        });
    });
    const four = shuffle(items, seed + 5).slice(0, 4);
    ex.push({
        type: 'match', instruction: 'pairs', prompt: '', answers: [], options: [],
        pairs: four.map((it) => ({ left: show(it.target, target), right: it.base })), promptLang: target, answerLang: base,
    });
    const typable = items.filter((it) => words(it.base).length <= 8);
    shuffle(typable.length >= 2 ? typable : items, seed + 9).slice(0, 2).forEach((it) => {
        ex.push({
            type: 'type', instruction: 'translate', prompt: show(it.target, target), promptRomanization: it.romanization,
            promptLang: target, answers: [it.base], options: [], pairs: [], answerLang: base,
        });
    });
    shuffle(items, seed + 23).slice(0, 2).forEach((it, k) => {
        if (target === 'zh') {
            const opts = shuffle([it.target, ...shuffle(others(it), seed + 29 + k).slice(0, 3).map((o) => o.target)], seed + 37 + k).map((o) => show(o, 'zh'));
            ex.push({
                type: 'listen', instruction: 'listen', prompt: show(it.target, target), promptLang: target,
                answers: [show(it.target, target)], options: opts, optionsRomanization: opts.map((o) => pool.find((x) => show(x.target, 'zh') === o)?.romanization ?? ''),
                pairs: [], answerLang: target, explanation: it.base,
            });
        }
        else if (words(it.target).length <= 12) {
            ex.push({
                type: 'listen', instruction: 'listen', prompt: it.target, promptLang: target,
                answers: [it.target], options: [], pairs: [], answerLang: target, explanation: it.base,
            });
        }
    });
    const say = shuffle(items, seed + 47)[0];
    if (say) {
        ex.push({
            type: 'speak', instruction: 'speak', prompt: show(say.target, target), promptRomanization: say.romanization,
            promptLang: target, answers: [show(say.target, target)], options: [], pairs: [], answerLang: target, explanation: say.base,
        });
    }
    const longer = items.filter((it) => words(it.target).length >= 3);
    shuffle(longer, seed + 17).slice(0, 2).forEach((it, k) => {
        const w = words(it.target);
        const idx = (seed + k) % w.length;
        const missing = w[idx];
        const blanked = w.map((x, j) => (j === idx ? '___' : x)).join(target === 'zh' ? '' : ' ');
        const decoys = shuffle([...new Set(pool.flatMap((o) => words(o.target)).filter((x) => x !== missing))], seed + 41 + k).slice(0, 3);
        const opts = shuffle([missing, ...decoys], seed * 3 + k);
        ex.push({
            type: 'fill', instruction: 'complete', prompt: blanked, promptRomanization: it.romanization, promptLang: target,
            answers: [missing], options: opts, optionsRomanization: romanize(opts, target), pairs: [], answerLang: target, explanation: it.base,
        });
    });
    return ex;
}
function buildStory(slug, story, target, base) {
    const b = base === 'fr' ? 'fr' : 'en';
    return {
        seedKey: `${slug}:story:${story.key}`,
        unitSeedKey: `${slug}:u${story.unitIndex}`,
        title: story.title[b],
        level: story.level,
        isPublished: true,
        lines: story.lines.map((l) => ({
            speaker: l.speaker,
            text: target === 'zh' ? l.zh : l[target],
            romanization: target === 'zh' ? l.py : undefined,
            translation: target === 'zh' ? l[b] : l[base],
        })),
        questions: story.questions.map((q) => ({
            type: 'choice', instruction: 'meaning', prompt: q.q[b], promptLang: base,
            answers: [q.options[q.answer][b]], options: q.options.map((o) => o[b]), pairs: [], answerLang: base,
        })),
    };
}
function buildCourse(slug, target, base, order, title, description, units, toItem, story) {
    const all = units.flatMap((u) => u.lessons.flatMap((l) => l.phrases.map(toItem)));
    let seed = 11;
    return {
        slug, targetLang: target, baseLang: base, order, title, description, isPublished: true,
        stories: story ? [buildStory(slug, story, target, base)] : [],
        units: units.map((u, ui) => ({
            title: u.title[base === 'fr' ? 'fr' : 'en'],
            level: u.level,
            seedKey: `${slug}:u${ui}`,
            tips: u.tips ? u.tips[base === 'fr' ? 'fr' : 'en'] : undefined,
            lessons: u.lessons.map((l) => {
                seed += 7;
                const items = l.phrases.map(toItem);
                const unitPool = u.lessons.flatMap((x) => x.phrases.map(toItem));
                const pool = unitPool.length >= 8 ? unitPool : all;
                return { title: l.title[base === 'fr' ? 'fr' : 'en'], isPublished: true, exercises: lessonExercises(items, pool, target, base, seed) };
            }),
        })),
    };
}
function starterCourses() {
    return [
        buildCourse('french-for-english-speakers', 'fr', 'en', 1, { en: 'French', fr: 'Français' }, { en: 'French for campus, housing and daily life in Cameroon.', fr: 'Le français du campus, du logement et du quotidien.' }, FR_EN_UNITS, (p) => ({ target: p.fr, base: p.en }), phrases_1.ROOM_STORY),
        buildCourse('english-for-french-speakers', 'en', 'fr', 2, { en: 'English', fr: 'Anglais' }, { en: 'English for campus, housing and daily life.', fr: "L'anglais du campus, du logement et du quotidien." }, FR_EN_UNITS, (p) => ({ target: p.en, base: p.fr }), phrases_1.ROOM_STORY),
        buildCourse('chinese-for-english-speakers', 'zh', 'en', 3, { en: 'Chinese', fr: 'Chinois' }, { en: 'Mandarin Chinese basics with pinyin.', fr: 'Les bases du chinois mandarin avec le pinyin.' }, ZH_UNITS, (p) => ({ target: p.zh, base: p.en, romanization: p.py }), phrases_1.MARKET_STORY),
        buildCourse('chinese-for-french-speakers', 'zh', 'fr', 4, { en: 'Chinese', fr: 'Chinois' }, { en: 'Mandarin Chinese basics with pinyin.', fr: 'Les bases du chinois mandarin avec le pinyin.' }, ZH_UNITS, (p) => ({ target: p.zh, base: p.fr, romanization: p.py }), phrases_1.MARKET_STORY),
    ];
}
//# sourceMappingURL=build.js.map
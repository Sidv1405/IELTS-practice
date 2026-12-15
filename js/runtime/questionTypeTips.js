(function initQuestionTypeTips(global) {
    'use strict';

    // After a reading test is checked, groups the wrong answers by question
    // type and returns study tips for each type. Tips come from the
    // self-written content in assets/lessons/question_tips_vi.lessons.js; this
    // file holds no learner-facing text of its own. The Chinese interface keeps
    // the upstream behaviour and shows no tips.

    const TYPE_ORDER = [
        'true-false-not-given', 'yes-no-not-given', 'multiple-choice', 'heading-matching',
        'matching-information', 'matching-features', 'matching-people-ideas', 'summary-completion',
        'sentence-completion', 'short-answer', 'table-completion', 'flow-chart', 'diagram-labelling', 'other'
    ];

    function tipSet() {
        const sets = global.__QUESTION_TYPE_TIPS__ || {};
        return sets['vi-VN'] || null;
    }

    function questionNumber(questionId) {
        const match = String(questionId || '').match(/(\d+)/);
        return match ? Number(match[1]) : null;
    }

    function isWrong(entry) {
        return !!entry && entry.isCorrect === false;
    }

    // entries: answerComparison values; typeOf: questionId -> type id.
    function buildTips(entries, typeOf, locale) {
        if (String(locale || '').toLowerCase().startsWith('zh')) return [];
        const set = tipSet();
        if (!set || !set.types) return [];
        const byType = new Map();
        (Array.isArray(entries) ? entries : []).forEach((entry) => {
            if (!isWrong(entry)) return;
            let type = typeof typeOf === 'function' ? typeOf(entry.questionId) : null;
            if (!type || !set.types[type]) type = 'other';
            if (!set.types[type]) return;
            if (!byType.has(type)) byType.set(type, []);
            const number = questionNumber(entry.questionId);
            if (number !== null && byType.get(type).indexOf(number) === -1) byType.get(type).push(number);
        });
        return TYPE_ORDER
            .filter((type) => byType.has(type))
            .map((type) => ({
                type,
                numbers: byType.get(type).sort((a, b) => a - b),
                tips: set.types[type].slice()
            }));
    }

    global.QuestionTypeTips = {
        buildTips,
        source: () => (tipSet() && tipSet().source) || null,
        _internals: { questionNumber, TYPE_ORDER }
    };
})(typeof window !== 'undefined' ? window : globalThis);

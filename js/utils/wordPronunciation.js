(function (global) {
    'use strict';

    // Android WebView has no Web Speech API, so inside the Capacitor shell the
    // device's own text-to-speech engine is used through the TextToSpeech plugin.
    // Practice pages run in a same-origin layer, so the host window is checked too.
    function nativeTextToSpeech() {
        const candidates = [global];
        try {
            if (global.parent && global.parent !== global) candidates.push(global.parent);
        } catch (_) { }
        for (const candidate of candidates) {
            try {
                const capacitor = candidate.Capacitor;
                const plugin = capacitor && capacitor.Plugins && capacitor.Plugins.TextToSpeech;
                if (capacitor && typeof capacitor.isNativePlatform === 'function' && capacitor.isNativePlatform()
                    && plugin && typeof plugin.speak === 'function') {
                    return plugin;
                }
            } catch (_) { }
        }
        return null;
    }

    function isWebSpeechAvailable() {
        return !!global.speechSynthesis && typeof global.SpeechSynthesisUtterance === 'function';
    }

    function isAvailable() {
        return !!nativeTextToSpeech() || isWebSpeechAvailable();
    }

    function speak(word) {
        if (!word) return;
        const nativeSpeech = nativeTextToSpeech();
        if (nativeSpeech) {
            Promise.resolve()
                .then(() => nativeSpeech.speak({
                    text: String(word),
                    lang: 'en-US',
                    rate: 0.9,
                    pitch: 1.0,
                    volume: 1.0,
                    queueStrategy: 0
                }))
                .catch((error) => {
                    console.warn('[WordPronunciation] 朗读失败:', error);
                });
            return;
        }
        if (!isWebSpeechAvailable()) return;
        try {
            const utterance = new global.SpeechSynthesisUtterance(word);
            utterance.lang = 'en-US';
            utterance.rate = 0.9;
            global.speechSynthesis.cancel();
            global.speechSynthesis.speak(utterance);
        } catch (error) {
            console.warn('[WordPronunciation] 朗读失败:', error);
        }
    }

    global.WordPronunciation = { isAvailable, speak };
})(window);

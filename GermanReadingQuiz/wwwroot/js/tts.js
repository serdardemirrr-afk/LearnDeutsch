// UC-02 | KR-03, KR-04: Tarayici ici cumle bazli Almanca (de-DE) Web Speech API seslendirme betigi

(function () {
    "use strict";

    const playBtn = document.getElementById("tts-play-btn");
    const stopBtn = document.getElementById("tts-stop-btn");
    const warningBox = document.getElementById("tts-warning");
    const statusLabel = document.getElementById("tts-status");
    const articleContainer = document.getElementById("article-tts-text");

    if (!playBtn || !stopBtn || !articleContainer) {
        return;
    }

    let isCancelled = false;
    let voicesLoaded = false;
    let selectedGermanVoice = null;

    function showWarning(message) {
        if (!warningBox) return;
        if (message) {
            warningBox.textContent = message;
        }
        warningBox.classList.remove("d-none");
    }

    function hideWarning() {
        if (!warningBox) return;
        warningBox.classList.add("d-none");
    }

    function setPlayingState(playing, statusText) {
        playBtn.disabled = playing;
        stopBtn.disabled = !playing;
        if (statusLabel) {
            statusLabel.textContent = statusText || "";
        }
    }

    function findGermanVoice(voices) {
        const exact = voices.find((v) => v.lang && v.lang.toLowerCase() === "de-de");
        if (exact) return exact;
        return voices.find((v) => v.lang && v.lang.toLowerCase().startsWith("de")) || null;
    }

    function inspectVoices() {
        if (!("speechSynthesis" in window)) {
            showWarning("Tarayıcınızda Web Speech API desteklenmiyor. Okuma ve test işlevlerini kullanmaya devam edebilirsiniz.");
            return;
        }

        const voices = window.speechSynthesis.getVoices();
        if (!voices || voices.length === 0) {
            return;
        }

        voicesLoaded = true;
        selectedGermanVoice = findGermanVoice(voices);
        if (!selectedGermanVoice) {
            showWarning("Tarayıcınızda veya cihazınızda Almanca (de-DE) ses paketi bulunamadı. Okuma ve test işlevlerini kullanmaya devam edebilirsiniz.");
        } else {
            hideWarning();
        }
    }

    function splitIntoSentences(text) {
        const normalized = text.replace(/\s+/g, " ").trim();
        if (!normalized) return [];
        const matches = normalized.match(/[^.!?]+[.!?]+|[^.!?]+$/g);
        return matches ? matches.map((s) => s.trim()).filter(Boolean) : [normalized];
    }

    function stopSpeech() {
        isCancelled = true;
        if ("speechSynthesis" in window) {
            window.speechSynthesis.cancel();
        }
        setPlayingState(false, "");
    }

    if (!("speechSynthesis" in window)) {
        showWarning("Tarayıcınızda Web Speech API desteklenmiyor. Okuma ve test işlevlerini kullanmaya devam edebilirsiniz.");
    } else {
        inspectVoices();
        if (typeof window.speechSynthesis.addEventListener === "function") {
            window.speechSynthesis.addEventListener("voiceschanged", inspectVoices);
        }
    }

    playBtn.addEventListener("click", function () {
        if (!("speechSynthesis" in window)) {
            showWarning("Tarayıcınızda Web Speech API desteklenmiyor. Okuma ve test işlevlerini kullanmaya devam edebilirsiniz.");
            return;
        }

        const voices = window.speechSynthesis.getVoices();
        if (voices && voices.length > 0) {
            voicesLoaded = true;
            selectedGermanVoice = findGermanVoice(voices);
        }

        if (voicesLoaded && !selectedGermanVoice) {
            showWarning("Tarayıcınızda veya cihazınızda Almanca (de-DE) ses paketi bulunamadı. Okuma ve test işlevlerini kullanmaya devam edebilirsiniz.");
            return;
        }

        const text = articleContainer.textContent || "";
        const sentences = splitIntoSentences(text);
        if (sentences.length === 0) {
            return;
        }

        window.speechSynthesis.cancel();
        isCancelled = false;

        function speakNext(index) {
            if (isCancelled || index >= sentences.length) {
                setPlayingState(false, "");
                return;
            }

            setPlayingState(true, "Cümle " + (index + 1) + " / " + sentences.length);

            const utterance = new SpeechSynthesisUtterance(sentences[index]);
            utterance.lang = "de-DE";
            utterance.rate = 0.95;
            if (selectedGermanVoice) {
                utterance.voice = selectedGermanVoice;
            }

            utterance.onend = function () {
                if (!isCancelled) {
                    speakNext(index + 1);
                }
            };

            utterance.onerror = function () {
                setPlayingState(false, "");
                if (!isCancelled) {
                    showWarning("Sesli okuma başlatılamadı; cihazınızda Almanca (de-DE) ses motoru kurulu olmayabilir.");
                }
            };

            window.speechSynthesis.speak(utterance);
        }

        speakNext(0);
    });

    stopBtn.addEventListener("click", stopSpeech);
    window.addEventListener("beforeunload", stopSpeech);
})();

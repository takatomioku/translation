class VoiceTranslator {
    constructor() {
        this.recognition = null;
        this.synthesis = window.speechSynthesis;
        this.isListening = false;
        this.currentMode = 'ja-en';
        this.currentInputLang = 'ja';
        this.currentOutputLang = 'en';

        this.initElements();
        this.initRecognition();
        this.bindEvents();
        this.loadHistory();
    }

    initElements() {
        this.startBtn = document.getElementById('startBtn');
        this.stopBtn = document.getElementById('stopBtn');
        this.clearBtn = document.getElementById('clearBtn');
        this.languageMode = document.getElementById('languageMode');
        this.status = document.getElementById('status');
        this.currentLanguage = document.getElementById('currentLanguage');
        this.inputText = document.getElementById('inputText');
        this.outputText = document.getElementById('outputText');
        this.history = document.getElementById('history');
    }

    initRecognition() {
        if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
            this.showError('お使いのブラウザは音声認識をサポートしていません。Chrome、Edge、Safari等をお使いください。');
            return;
        }

        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        this.recognition = new SpeechRecognition();

        this.recognition.continuous = true;
        this.recognition.interimResults = true;
        this.recognition.lang = this.currentInputLang + '-JP';

        this.recognition.onstart = () => {
            this.isListening = true;
            this.updateStatus('音声を聞いています...');
            this.startBtn.disabled = true;
            this.stopBtn.disabled = false;
            this.inputText.classList.add('active', 'listening');
        };

        this.recognition.onresult = (event) => {
            let finalTranscript = '';
            let interimTranscript = '';

            for (let i = event.resultIndex; i < event.results.length; i++) {
                const transcript = event.results[i][0].transcript;
                if (event.results[i].isFinal) {
                    finalTranscript += transcript;
                } else {
                    interimTranscript += transcript;
                }
            }

            this.inputText.textContent = finalTranscript + interimTranscript;

            if (finalTranscript) {
                this.translateText(finalTranscript);
            }
        };

        this.recognition.onerror = (event) => {
            console.error('音声認識エラー:', event.error);
            this.showError(`音声認識エラー: ${event.error}`);
            this.stopListening();
        };

        this.recognition.onend = () => {
            if (this.isListening) {
                setTimeout(() => {
                    if (this.isListening) {
                        this.recognition.start();
                    }
                }, 100);
            }
        };
    }

    bindEvents() {
        this.startBtn.addEventListener('click', () => this.startListening());
        this.stopBtn.addEventListener('click', () => this.stopListening());
        this.clearBtn.addEventListener('click', () => this.clearAll());
        this.languageMode.addEventListener('change', (e) => this.changeLanguageMode(e.target.value));
    }

    startListening() {
        if (!this.recognition) {
            this.showError('音声認識が初期化されていません。');
            return;
        }

        try {
            this.recognition.start();
        } catch (error) {
            console.error('音声認識開始エラー:', error);
            this.showError('音声認識を開始できませんでした。');
        }
    }

    stopListening() {
        this.isListening = false;
        if (this.recognition) {
            this.recognition.stop();
        }
        this.updateStatus('停止しました');
        this.startBtn.disabled = false;
        this.stopBtn.disabled = true;
        this.inputText.classList.remove('active', 'listening');
    }

    changeLanguageMode(mode) {
        this.currentMode = mode;

        if (mode === 'ja-en') {
            this.currentInputLang = 'auto';
            this.currentOutputLang = 'auto';
            this.currentLanguage.textContent = '認識言語: 自動検出（日本語⇔英語）';
        } else if (mode === 'ja-vi') {
            this.currentInputLang = 'auto';
            this.currentOutputLang = 'auto';
            this.currentLanguage.textContent = '認識言語: 自動検出（日本語⇔ベトナム語）';
        }

        if (this.recognition) {
            this.recognition.lang = 'ja-JP';
        }

        this.inputText.textContent = 'ここに音声認識結果が表示されます';
        this.outputText.textContent = 'ここに翻訳結果が表示されます';
    }

    async translateText(text) {
        if (!text.trim()) return;

        try {
            this.updateStatus('言語検出中...');

            const detectedLang = await this.detectLanguage(text);
            console.log('検出された言語:', detectedLang);

            let sourceLang, targetLang, voiceLang;

            if (this.currentMode === 'ja-en') {
                if (detectedLang === 'ja') {
                    sourceLang = 'ja';
                    targetLang = 'en';
                    voiceLang = 'en';
                    this.currentLanguage.textContent = '検出言語: 日本語 → 英語';
                } else {
                    sourceLang = 'en';
                    targetLang = 'ja';
                    voiceLang = 'ja';
                    this.currentLanguage.textContent = '検出言語: 英語 → 日本語';
                }
            } else if (this.currentMode === 'ja-vi') {
                if (detectedLang === 'ja') {
                    sourceLang = 'ja';
                    targetLang = 'vi';
                    voiceLang = 'vi';
                    this.currentLanguage.textContent = '検出言語: 日本語 → ベトナム語';
                } else {
                    sourceLang = 'vi';
                    targetLang = 'ja';
                    voiceLang = 'ja';
                    this.currentLanguage.textContent = '検出言語: ベトナム語 → 日本語';
                }
            }

            this.updateStatus('翻訳中...');

            const translation = await this.callTranslationAPI(text, sourceLang, targetLang);

            this.outputText.textContent = translation;
            this.outputText.classList.add('active');

            this.speakText(translation, voiceLang);

            this.addToHistory(text, translation, `${sourceLang} → ${targetLang}`);

            this.updateStatus('翻訳完了');

            setTimeout(() => {
                this.outputText.classList.remove('active');
            }, 2000);

        } catch (error) {
            console.error('翻訳エラー:', error);
            this.showError('翻訳に失敗しました: ' + error.message);
            this.updateStatus('翻訳エラー');
        }
    }

    async detectLanguage(text) {
        const hiraganaPattern = /[\u3040-\u309F]/;
        const katakanaPattern = /[\u30A0-\u30FF]/;
        const kanjiPattern = /[\u4E00-\u9FAF]/;
        const vietnamesePattern = /[àáâãèéêìíòóôõùúýăđĩũơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/i;

        if (hiraganaPattern.test(text) || katakanaPattern.test(text) || kanjiPattern.test(text)) {
            return 'ja';
        }

        if (vietnamesePattern.test(text)) {
            return 'vi';
        }

        return 'en';
    }

    async callTranslationAPI(text, sourceLang, targetLang) {
        const apiUrl = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=${sourceLang}|${targetLang}`;

        const response = await fetch(apiUrl);

        if (!response.ok) {
            throw new Error(`翻訳APIエラー: ${response.status}`);
        }

        const data = await response.json();

        if (data.responseStatus !== 200) {
            throw new Error('翻訳APIからエラーレスポンスを受信しました');
        }

        return data.responseData.translatedText;
    }

    speakText(text, lang) {
        if (this.synthesis.speaking) {
            this.synthesis.cancel();
        }

        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = this.getVoiceLang(lang);
        utterance.rate = 0.8;
        utterance.volume = 0.8;

        const voices = this.synthesis.getVoices();
        const voice = voices.find(v => v.lang.startsWith(utterance.lang));
        if (voice) {
            utterance.voice = voice;
        }

        utterance.onerror = (event) => {
            console.error('音声合成エラー:', event.error);
        };

        this.synthesis.speak(utterance);
    }

    getVoiceLang(lang) {
        const langMap = {
            'ja': 'ja-JP',
            'en': 'en-US',
            'vi': 'vi-VN'
        };
        return langMap[lang] || 'en-US';
    }

    addToHistory(original, translated, direction) {
        const historyItem = {
            original,
            translated,
            timestamp: new Date().toLocaleString('ja-JP'),
            mode: this.currentMode,
            direction: direction || 'unknown'
        };

        let history = JSON.parse(localStorage.getItem('translationHistory') || '[]');
        history.unshift(historyItem);
        history = history.slice(0, 50);
        localStorage.setItem('translationHistory', JSON.stringify(history));

        this.renderHistory();
    }

    loadHistory() {
        this.renderHistory();
    }

    renderHistory() {
        const history = JSON.parse(localStorage.getItem('translationHistory') || '[]');

        if (history.length === 0) {
            this.history.innerHTML = '<div style="text-align: center; color: #999;">履歴はありません</div>';
            return;
        }

        this.history.innerHTML = history.map(item => `
            <div class="history-item">
                <div class="original">${this.escapeHtml(item.original)}</div>
                <div class="translated">${this.escapeHtml(item.translated)}</div>
                <div class="timestamp">${item.timestamp} (${item.direction || item.mode})</div>
            </div>
        `).join('');
    }

    clearAll() {
        this.inputText.textContent = 'ここに音声認識結果が表示されます';
        this.outputText.textContent = 'ここに翻訳結果が表示されます';
        this.inputText.classList.remove('active');
        this.outputText.classList.remove('active');

        localStorage.removeItem('translationHistory');
        this.renderHistory();

        this.updateStatus('クリアしました');
    }

    updateStatus(message) {
        this.status.textContent = message;
    }

    showError(message) {
        const errorDiv = document.createElement('div');
        errorDiv.className = 'error';
        errorDiv.textContent = message;

        document.querySelector('.container').insertBefore(errorDiv, document.querySelector('.controls'));

        setTimeout(() => {
            errorDiv.remove();
        }, 5000);
    }

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
}

window.addEventListener('load', () => {
    new VoiceTranslator();
});

if ('speechSynthesis' in window) {
    window.speechSynthesis.onvoiceschanged = () => {
        console.log('音声が読み込まれました');
    };
}
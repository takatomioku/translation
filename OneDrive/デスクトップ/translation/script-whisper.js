class AdvancedVoiceTranslator {
    constructor() {
        this.apiKey = '';
        this.mediaRecorder = null;
        this.audioChunks = [];
        this.isRecording = false;
        this.currentMode = 'ja-en';
        this.engineMode = 'whisper';
        this.recordingStartTime = null;
        this.recordingTimer = null;
        this.audioContext = null;
        this.analyser = null;
        this.canvas = null;
        this.canvasContext = null;
        this.animationId = null;

        // Web Speech API用
        this.recognition = null;
        this.synthesis = window.speechSynthesis;

        this.initElements();
        this.initAudioVisualization();
        this.initWebSpeechAPI();
        this.bindEvents();
        this.loadSettings();
        this.loadHistory();
    }

    initElements() {
        // API設定
        this.apiKeyInput = document.getElementById('apiKey');
        this.saveApiKeyBtn = document.getElementById('saveApiKey');
        this.toggleApiKeyBtn = document.getElementById('toggleApiKey');
        this.apiStatus = document.getElementById('apiStatus');

        // コントロール
        this.startBtn = document.getElementById('startBtn');
        this.stopBtn = document.getElementById('stopBtn');
        this.processBtn = document.getElementById('processBtn');
        this.clearBtn = document.getElementById('clearBtn');

        // 選択肢
        this.engineMode = document.getElementById('engineMode');
        this.languageMode = document.getElementById('languageMode');

        // ステータス
        this.status = document.getElementById('status');
        this.currentLanguage = document.getElementById('currentLanguage');
        this.recordingTime = document.getElementById('recordingTime');

        // 結果表示
        this.inputText = document.getElementById('inputText');
        this.outputText = document.getElementById('outputText');
        this.confidence = document.getElementById('confidence');
        this.translationDirection = document.getElementById('translationDirection');

        // 履歴
        this.history = document.getElementById('history');
        this.exportHistoryBtn = document.getElementById('exportHistory');
        this.importHistoryBtn = document.getElementById('importHistory');
        this.importFile = document.getElementById('importFile');

        // 比較モード
        this.comparisonMode = document.getElementById('comparisonMode');
        this.toggleComparisonBtn = document.getElementById('toggleComparison');
        this.whisperResult = document.getElementById('whisperResult');
        this.webSpeechResult = document.getElementById('webSpeechResult');
        this.whisperScore = document.getElementById('whisperScore');
        this.webSpeechScore = document.getElementById('webSpeechScore');
    }

    initAudioVisualization() {
        this.canvas = document.getElementById('audioCanvas');
        this.canvasContext = this.canvas.getContext('2d');

        // キャンバスのサイズ調整
        const resizeCanvas = () => {
            const rect = this.canvas.getBoundingClientRect();
            this.canvas.width = rect.width * window.devicePixelRatio;
            this.canvas.height = rect.height * window.devicePixelRatio;
            this.canvasContext.scale(window.devicePixelRatio, window.devicePixelRatio);
        };

        resizeCanvas();
        window.addEventListener('resize', resizeCanvas);
    }

    initWebSpeechAPI() {
        if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
            console.warn('Web Speech APIがサポートされていません');
            return;
        }

        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        this.recognition = new SpeechRecognition();

        this.recognition.continuous = false;
        this.recognition.interimResults = false;
        this.recognition.lang = 'ja-JP';

        this.recognition.onresult = (event) => {
            if (event.results.length > 0) {
                const result = event.results[0][0];
                this.webSpeechResult.textContent = result.transcript;
                this.webSpeechScore.textContent = (result.confidence * 100).toFixed(1) + '%';
            }
        };

        this.recognition.onerror = (event) => {
            console.error('Web Speech API エラー:', event.error);
            this.webSpeechResult.textContent = 'エラー: ' + event.error;
            this.webSpeechScore.textContent = '0%';
        };
    }

    bindEvents() {
        // API設定
        this.saveApiKeyBtn.addEventListener('click', () => this.saveApiKey());
        this.toggleApiKeyBtn.addEventListener('click', () => this.toggleApiKeyVisibility());

        // 録音コントロール
        this.startBtn.addEventListener('click', () => this.startRecording());
        this.stopBtn.addEventListener('click', () => this.stopRecording());
        this.processBtn.addEventListener('click', () => this.processAudio());
        this.clearBtn.addEventListener('click', () => this.clearAll());

        // 設定変更
        this.engineMode.addEventListener('change', (e) => this.changeEngineMode(e.target.value));
        this.languageMode.addEventListener('change', (e) => this.changeLanguageMode(e.target.value));

        // 履歴
        this.exportHistoryBtn.addEventListener('click', () => this.exportHistory());
        this.importHistoryBtn.addEventListener('click', () => this.importFile.click());
        this.importFile.addEventListener('change', (e) => this.importHistory(e));

        // 比較モード
        this.toggleComparisonBtn.addEventListener('click', () => this.toggleComparisonMode());

        // キーボードショートカット
        document.addEventListener('keydown', (e) => {
            if (e.ctrlKey && e.key === 'r') {
                e.preventDefault();
                if (!this.isRecording) {
                    this.startRecording();
                } else {
                    this.stopRecording();
                }
            }
        });
    }

    saveApiKey() {
        const key = this.apiKeyInput.value.trim();
        if (!key) {
            this.showError('APIキーを入力してください');
            return;
        }

        if (!key.startsWith('sk-')) {
            this.showError('有効なOpenAI APIキーを入力してください');
            return;
        }

        this.apiKey = key;
        localStorage.setItem('openai_api_key', key);
        this.apiStatus.textContent = 'APIキーが設定されました';
        this.apiStatus.className = 'api-status success';
        this.showSuccess('APIキーが保存されました');
    }

    toggleApiKeyVisibility() {
        const input = this.apiKeyInput;
        if (input.type === 'password') {
            input.type = 'text';
            this.toggleApiKeyBtn.textContent = '🙈';
        } else {
            input.type = 'password';
            this.toggleApiKeyBtn.textContent = '👁️';
        }
    }

    changeEngineMode(mode) {
        this.engineMode = mode;
        localStorage.setItem('engine_mode', mode);

        if (mode === 'whisper') {
            this.startBtn.textContent = '🎤 録音開始';
            this.currentLanguage.textContent = '認識言語: Whisper自動検出';
        } else {
            this.startBtn.textContent = '🎤 リアルタイム開始';
            this.currentLanguage.textContent = '認識言語: Web Speech API';
        }
    }

    changeLanguageMode(mode) {
        this.currentMode = mode;
        localStorage.setItem('language_mode', mode);
        this.clearAll();
    }

    async startRecording() {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({
                audio: {
                    echoCancellation: true,
                    noiseSuppression: true,
                    autoGainControl: true,
                    sampleRate: 44100
                }
            });

            this.audioChunks = [];
            this.mediaRecorder = new MediaRecorder(stream, {
                mimeType: 'audio/webm;codecs=opus'
            });

            this.mediaRecorder.ondataavailable = (event) => {
                if (event.data.size > 0) {
                    this.audioChunks.push(event.data);
                }
            };

            this.mediaRecorder.onstop = () => {
                stream.getTracks().forEach(track => track.stop());
                this.stopAudioVisualization();
            };

            this.mediaRecorder.start();
            this.isRecording = true;
            this.recordingStartTime = Date.now();

            // UI更新
            this.startBtn.disabled = true;
            this.stopBtn.disabled = false;
            this.processBtn.disabled = true;
            this.status.textContent = '録音中...';
            this.inputText.classList.add('recording');

            // 録音時間表示
            this.recordingTimer = setInterval(() => {
                const elapsed = Math.floor((Date.now() - this.recordingStartTime) / 1000);
                this.recordingTime.textContent = `録音時間: ${elapsed}秒`;
            }, 1000);

            // 音声視覚化開始
            this.startAudioVisualization(stream);

            // Web Speech APIも同時実行（比較モード用）
            if (this.comparisonMode.style.display !== 'none' && this.recognition) {
                this.recognition.start();
            }

        } catch (error) {
            console.error('録音開始エラー:', error);
            this.showError('マイクにアクセスできません: ' + error.message);
        }
    }

    stopRecording() {
        if (this.mediaRecorder && this.isRecording) {
            this.mediaRecorder.stop();
            this.isRecording = false;

            // UI更新
            this.startBtn.disabled = false;
            this.stopBtn.disabled = true;
            this.processBtn.disabled = false;
            this.status.textContent = '録音完了 - 処理ボタンを押してください';
            this.inputText.classList.remove('recording');

            // タイマー停止
            if (this.recordingTimer) {
                clearInterval(this.recordingTimer);
                this.recordingTimer = null;
            }

            // Web Speech API停止
            if (this.recognition) {
                this.recognition.stop();
            }
        }
    }

    startAudioVisualization(stream) {
        this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
        this.analyser = this.audioContext.createAnalyser();
        const source = this.audioContext.createMediaStreamSource(stream);

        source.connect(this.analyser);
        this.analyser.fftSize = 256;

        const bufferLength = this.analyser.frequencyBinCount;
        const dataArray = new Uint8Array(bufferLength);

        const draw = () => {
            if (!this.isRecording) return;

            this.animationId = requestAnimationFrame(draw);
            this.analyser.getByteFrequencyData(dataArray);

            this.canvasContext.clearRect(0, 0, this.canvas.width, this.canvas.height);

            const barWidth = (this.canvas.width / bufferLength) * 2.5;
            let barHeight;
            let x = 0;

            for (let i = 0; i < bufferLength; i++) {
                barHeight = (dataArray[i] / 255) * this.canvas.height;

                const r = barHeight + 25 * (i / bufferLength);
                const g = 250 * (i / bufferLength);
                const b = 50;

                this.canvasContext.fillStyle = `rgb(${r},${g},${b})`;
                this.canvasContext.fillRect(x, this.canvas.height - barHeight, barWidth, barHeight);

                x += barWidth + 1;
            }
        };

        draw();
    }

    stopAudioVisualization() {
        if (this.animationId) {
            cancelAnimationFrame(this.animationId);
            this.animationId = null;
        }
        if (this.audioContext) {
            this.audioContext.close();
            this.audioContext = null;
        }
        // キャンバスクリア
        this.canvasContext.clearRect(0, 0, this.canvas.width, this.canvas.height);
    }

    async processAudio() {
        if (this.audioChunks.length === 0) {
            this.showError('録音されたデータがありません');
            return;
        }

        try {
            this.processBtn.disabled = true;
            this.processBtn.classList.add('processing');
            this.status.textContent = '音声認識中...';

            let recognitionResult = '';
            let confidence = 0;

            if (this.engineMode === 'whisper') {
                if (!this.apiKey) {
                    this.showError('OpenAI APIキーが設定されていません');
                    return;
                }

                const result = await this.transcribeWithWhisper();
                recognitionResult = result.text;
                confidence = result.confidence;
                this.whisperResult.textContent = recognitionResult;
                this.whisperScore.textContent = (confidence * 100).toFixed(1) + '%';
            } else {
                // Web Speech APIの結果を使用
                recognitionResult = this.webSpeechResult.textContent;
                confidence = parseFloat(this.webSpeechScore.textContent) / 100;
            }

            if (!recognitionResult || recognitionResult.trim() === '') {
                this.showError('音声認識に失敗しました');
                return;
            }

            // 結果表示
            this.inputText.textContent = recognitionResult;
            this.confidence.textContent = (confidence * 100).toFixed(1) + '%';
            this.inputText.classList.add('active');

            // 翻訳実行
            await this.translateText(recognitionResult);

        } catch (error) {
            console.error('音声処理エラー:', error);
            this.showError('音声処理に失敗しました: ' + error.message);
        } finally {
            this.processBtn.disabled = false;
            this.processBtn.classList.remove('processing');
        }
    }

    async transcribeWithWhisper() {
        const audioBlob = new Blob(this.audioChunks, { type: 'audio/webm' });

        // WebMをWAVに変換
        const audioBuffer = await audioBlob.arrayBuffer();
        const audioContext = new (window.AudioContext || window.webkitAudioContext)();
        const decodedAudio = await audioContext.decodeAudioData(audioBuffer);

        // WAVファイル作成
        const wavBlob = this.audioBufferToWav(decodedAudio);

        const formData = new FormData();
        formData.append('file', wavBlob, 'audio.wav');
        formData.append('model', 'whisper-1');
        formData.append('language', 'ja');
        formData.append('response_format', 'verbose_json');

        const response = await fetch('https://api.openai.com/v1/audio/transcriptions', {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${this.apiKey}`
            },
            body: formData
        });

        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(`Whisper API エラー: ${errorData.error?.message || response.statusText}`);
        }

        const data = await response.json();

        return {
            text: data.text,
            confidence: data.segments?.[0]?.avg_logprob ? Math.exp(data.segments[0].avg_logprob) : 0.9
        };
    }

    audioBufferToWav(audioBuffer) {
        const numOfChan = audioBuffer.numberOfChannels;
        const length = audioBuffer.length * numOfChan * 2 + 44;
        const buffer = new ArrayBuffer(length);
        const view = new DataView(buffer);

        // WAVヘッダー書き込み
        const writeString = (offset, string) => {
            for (let i = 0; i < string.length; i++) {
                view.setUint8(offset + i, string.charCodeAt(i));
            }
        };

        writeString(0, 'RIFF');
        view.setUint32(4, length - 8, true);
        writeString(8, 'WAVE');
        writeString(12, 'fmt ');
        view.setUint32(16, 16, true);
        view.setUint16(20, 1, true);
        view.setUint16(22, numOfChan, true);
        view.setUint32(24, audioBuffer.sampleRate, true);
        view.setUint32(28, audioBuffer.sampleRate * 2 * numOfChan, true);
        view.setUint16(32, numOfChan * 2, true);
        view.setUint16(34, 16, true);
        writeString(36, 'data');
        view.setUint32(40, audioBuffer.length * numOfChan * 2, true);

        // PCMデータ書き込み
        let offset = 44;
        for (let i = 0; i < audioBuffer.length; i++) {
            for (let channel = 0; channel < numOfChan; channel++) {
                const sample = Math.max(-1, Math.min(1, audioBuffer.getChannelData(channel)[i]));
                view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7FFF, true);
                offset += 2;
            }
        }

        return new Blob([buffer], { type: 'audio/wav' });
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

    async translateText(text) {
        if (!text.trim()) return;

        try {
            this.status.textContent = '言語検出中...';

            const detectedLang = await this.detectLanguage(text);
            console.log('検出された言語:', detectedLang);

            let sourceLang, targetLang, voiceLang;

            if (this.currentMode === 'ja-en') {
                if (detectedLang === 'ja') {
                    sourceLang = 'ja';
                    targetLang = 'en';
                    voiceLang = 'en';
                    this.translationDirection.textContent = '日本語 → 英語';
                } else {
                    sourceLang = 'en';
                    targetLang = 'ja';
                    voiceLang = 'ja';
                    this.translationDirection.textContent = '英語 → 日本語';
                }
            } else if (this.currentMode === 'ja-vi') {
                if (detectedLang === 'ja') {
                    sourceLang = 'ja';
                    targetLang = 'vi';
                    voiceLang = 'vi';
                    this.translationDirection.textContent = '日本語 → ベトナム語';
                } else {
                    sourceLang = 'vi';
                    targetLang = 'ja';
                    voiceLang = 'ja';
                    this.translationDirection.textContent = 'ベトナム語 → 日本語';
                }
            }

            this.status.textContent = '翻訳中...';

            const translation = await this.callTranslationAPI(text, sourceLang, targetLang);

            this.outputText.textContent = translation;
            this.outputText.classList.add('active');

            this.speakText(translation, voiceLang);

            this.addToHistory(text, translation, `${sourceLang} → ${targetLang}`, this.engineMode);

            this.status.textContent = '翻訳完了';

            setTimeout(() => {
                this.inputText.classList.remove('active');
                this.outputText.classList.remove('active');
            }, 3000);

        } catch (error) {
            console.error('翻訳エラー:', error);
            this.showError('翻訳に失敗しました: ' + error.message);
            this.status.textContent = '翻訳エラー';
        }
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

    addToHistory(original, translated, direction, engine) {
        const historyItem = {
            original,
            translated,
            timestamp: new Date().toLocaleString('ja-JP'),
            mode: this.currentMode,
            direction: direction || 'unknown',
            engine: engine || 'unknown',
            confidence: this.confidence.textContent || '--'
        };

        let history = JSON.parse(localStorage.getItem('translationHistory') || '[]');
        history.unshift(historyItem);
        history = history.slice(0, 100); // 履歴を100件に制限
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
                <div class="engine-info">
                    ${item.engine || 'unknown'} | 精度: ${item.confidence || '--'}
                </div>
            </div>
        `).join('');
    }

    toggleComparisonMode() {
        if (this.comparisonMode.style.display === 'none') {
            this.comparisonMode.style.display = 'block';
            this.toggleComparisonBtn.textContent = '比較モード: ON';
        } else {
            this.comparisonMode.style.display = 'none';
            this.toggleComparisonBtn.textContent = '比較モード: OFF';
        }
    }

    exportHistory() {
        const history = JSON.parse(localStorage.getItem('translationHistory') || '[]');
        const dataStr = JSON.stringify(history, null, 2);
        const dataBlob = new Blob([dataStr], { type: 'application/json' });

        const link = document.createElement('a');
        link.href = URL.createObjectURL(dataBlob);
        link.download = `translation-history-${new Date().toISOString().split('T')[0]}.json`;
        link.click();

        this.showSuccess('履歴をエクスポートしました');
    }

    importHistory(event) {
        const file = event.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const importedHistory = JSON.parse(e.target.result);
                if (Array.isArray(importedHistory)) {
                    localStorage.setItem('translationHistory', JSON.stringify(importedHistory));
                    this.renderHistory();
                    this.showSuccess('履歴をインポートしました');
                } else {
                    this.showError('無効な履歴ファイルです');
                }
            } catch (error) {
                this.showError('ファイルの読み込みに失敗しました');
            }
        };
        reader.readAsText(file);
    }

    clearAll() {
        this.inputText.textContent = 'ここに音声認識結果が表示されます';
        this.outputText.textContent = 'ここに翻訳結果が表示されます';
        this.confidence.textContent = '--';
        this.translationDirection.textContent = '--';
        this.recordingTime.textContent = '録音時間: 0秒';

        this.inputText.classList.remove('active', 'recording');
        this.outputText.classList.remove('active');

        // 比較結果もクリア
        this.whisperResult.textContent = '--';
        this.webSpeechResult.textContent = '--';
        this.whisperScore.textContent = '--';
        this.webSpeechScore.textContent = '--';

        this.status.textContent = 'クリアしました';
    }

    loadSettings() {
        // APIキー
        const savedApiKey = localStorage.getItem('openai_api_key');
        if (savedApiKey) {
            this.apiKey = savedApiKey;
            this.apiKeyInput.value = savedApiKey;
            this.apiStatus.textContent = 'APIキーが設定されています';
            this.apiStatus.className = 'api-status success';
        }

        // エンジンモード
        const savedEngineMode = localStorage.getItem('engine_mode');
        if (savedEngineMode) {
            this.engineMode.value = savedEngineMode;
            this.changeEngineMode(savedEngineMode);
        }

        // 言語モード
        const savedLanguageMode = localStorage.getItem('language_mode');
        if (savedLanguageMode) {
            this.languageMode.value = savedLanguageMode;
            this.changeLanguageMode(savedLanguageMode);
        }
    }

    showError(message) {
        const errorDiv = document.createElement('div');
        errorDiv.className = 'error';
        errorDiv.textContent = message;

        document.querySelector('.container').insertBefore(errorDiv, document.querySelector('.engine-selector'));

        setTimeout(() => {
            errorDiv.remove();
        }, 5000);
    }

    showSuccess(message) {
        const successDiv = document.createElement('div');
        successDiv.className = 'success';
        successDiv.textContent = message;

        document.querySelector('.container').insertBefore(successDiv, document.querySelector('.engine-selector'));

        setTimeout(() => {
            successDiv.remove();
        }, 3000);
    }

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
}

// アプリケーション初期化
window.addEventListener('load', () => {
    new AdvancedVoiceTranslator();
});

// 音声合成の準備
if ('speechSynthesis' in window) {
    window.speechSynthesis.onvoiceschanged = () => {
        console.log('音声が読み込まれました');
    };
}
# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is a collection of browser-based voice translation applications supporting Japanese-English and Japanese-Vietnamese translation using Web Speech API and MyMemory Translation API.

## Application Architecture

### Core Applications

**Primary Apps (Language-Specific):**
- `index-improved.html` - Japanese ⇔ English translator (recommended for production use)
- `vietnamese-translator.html` - Japanese ⇔ Vietnamese translator with Vietnamese voice engine support

**Legacy/Alternative Apps:**
- `index.html` - Original basic translator
- `test-simple.html` - Minimal testing app for troubleshooting
- `index-whisper.html` - OpenAI Whisper API integration (requires API key)
- `index-vietnamese-fixed.html` - Advanced Vietnamese translator with diagnostics

### Application Selection Strategy

Use the app selection logic from `アプリ使い分けガイド.md`:
- **English translation**: Use `index-improved.html` - has perfect voice output and real-time translation
- **Vietnamese translation**: Use `vietnamese-translator.html` - includes fallback voice options and phonetic display
- **Troubleshooting**: Use `test-simple.html` - minimal functionality for debugging

## Technical Architecture

### Language Detection Pattern
All apps use regex-based language detection:
```javascript
const isJapanese = /[\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FAF]/.test(text);
const isVietnamese = /[àáâãèéêìíòóôõùúýăđĩũơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/i.test(text);
```

### Translation API Integration
Uses MyMemory Translation API (free tier):
```javascript
const apiUrl = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=${sourceLang}|${targetLang}`;
```

### Voice Engine Handling
- **English**: Uses browser's built-in English voices (reliable)
- **Vietnamese**: Implements fallback strategy when Vietnamese voices unavailable:
  1. Try native Vietnamese voices
  2. Fall back to English voice reading Vietnamese text
  3. Provide alternative text-based options

### Application Structure Pattern
Each app follows this class-based structure:
```
Class Constructor
├── initElements() - DOM element binding
├── initSpeechRecognition() - Web Speech API setup
├── loadVoices() - Voice engine detection
└── bindEvents() - Event listener setup

Core Methods
├── startRecording() - Begin voice input
├── stopAndTranslate() - End recording and process
├── translateText() - Language detection and API call
├── speakTextAdvanced() - Voice output with fallbacks
└── addToHistory() - LocalStorage persistence
```

## Common Development Tasks

### Testing Voice Functionality
```javascript
// Use built-in test functions in Vietnamese app
testJapanese() - Test Japanese voice
testVietnamese() - Test Vietnamese voice
checkVoices() - List available voices
```

### Running Applications
Simply open HTML files in browser - no build process required.
- Requires HTTPS or localhost for microphone access
- Chrome/Edge recommended for best Web Speech API support

### Adding New Language Support
1. Add language detection regex in `detectLanguage()` method
2. Update `translateText()` method with new language pair
3. Add voice mapping in `speakTextAdvanced()` method
4. Update UI language selector options

### Debugging Voice Issues
1. Check `navigator.mediaDevices.getUserMedia` permissions
2. Verify `window.speechSynthesis.getVoices()` availability
3. Use `test-simple.html` for basic functionality verification
4. For Vietnamese: expect voice fallback to be normal behavior

## Browser Compatibility Requirements

- **Chrome**: Full support (recommended)
- **Edge**: Full support
- **Safari**: Limited Web Speech API support
- **Firefox**: Partial support, some features may not work

## External Dependencies

- **MyMemory Translation API**: Free tier, no API key required
- **Web Speech API**: Browser native, requires microphone permissions
- **OpenAI Whisper API**: Only for `index-whisper.html` (requires API key setup)

## Local Storage Usage

Apps store translation history and settings in localStorage:
```javascript
// History keys by app
'fastTranslationHistory' - index-improved.html
'vietnameseTranslationHistory' - vietnamese-translator.html
'translationHistory' - legacy apps

// Settings
'language_mode', 'engine_mode', 'fastTranslatorSettings'
```
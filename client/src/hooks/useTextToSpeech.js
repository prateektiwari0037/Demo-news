import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  buildNarrationChunks,
  filterVoicesForLanguage,
  isSpeechSynthesisSupported,
  loadTtsPreferences,
  saveTtsPreferences,
  selectBestVoice,
} from '../utils/textToSpeech';

// Global session token to ensure only one active narration session at a time
let activeSessionId = 0;

export const useTextToSpeech = ({
  headline = '',
  subheadline = '',
  content = '',
  language = 'hi',
  uiLang = 'hi',
}) => {
  const supported = isSpeechSynthesisSupported();
  const savedPrefs = useMemo(() => loadTtsPreferences(), []);

  const [voices, setVoices] = useState([]);
  const [voicesLoaded, setVoicesLoaded] = useState(false);
  const [status, setStatus] = useState('idle'); // idle | playing | paused | stopped | completed | error
  const [error, setError] = useState('');
  const [rate, setRateState] = useState(savedPrefs.rate);
  const [volume, setVolumeState] = useState(savedPrefs.volume);
  const [selectedVoiceURI, setSelectedVoiceURI] = useState(savedPrefs.voiceURI || '');
  const [currentIndex, setCurrentIndex] = useState(0);

  const sessionRef = useRef(0);
  const indexRef = useRef(0);
  const rateRef = useRef(rate);
  const volumeRef = useRef(volume);
  const voiceRef = useRef(null);
  const statusRef = useRef(status);

  rateRef.current = rate;
  volumeRef.current = volume;
  statusRef.current = status;

  const chunks = useMemo(
    () => buildNarrationChunks({ headline, subheadline, content }),
    [headline, subheadline, content]
  );

  // Load voices dynamically and listen for voiceschanged
  useEffect(() => {
    if (!supported) return undefined;

    const load = () => {
      const list = window.speechSynthesis.getVoices() || [];
      if (list.length > 0) {
        setVoices(list);
        setVoicesLoaded(true);
      }
    };

    load();
    if (typeof window.speechSynthesis.addEventListener === 'function') {
      window.speechSynthesis.addEventListener('voiceschanged', load);
      return () => window.speechSynthesis.removeEventListener('voiceschanged', load);
    }
    window.speechSynthesis.onvoiceschanged = load;
    return () => {
      if (window.speechSynthesis) window.speechSynthesis.onvoiceschanged = null;
    };
  }, [supported]);

  const availableVoices = useMemo(
    () => filterVoicesForLanguage(voices, language),
    [voices, language]
  );

  const activeVoice = useMemo(
    () => selectBestVoice(voices, language, selectedVoiceURI),
    [voices, language, selectedVoiceURI]
  );

  voiceRef.current = activeVoice;

  const cancelSpeech = useCallback(() => {
    activeSessionId += 1;
    sessionRef.current = activeSessionId;
    if (supported) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore browser cancel errors
      }
    }
  }, [supported]);

  // Stop narration on unmount or when article content/language changes
  useEffect(() => {
    return () => {
      cancelSpeech();
    };
  }, [cancelSpeech]);

  const speakChunkAt = useCallback(
    (idx, mySession) => {
      if (!supported) return;
      if (mySession !== activeSessionId) return;

      if (idx >= chunks.length) {
        setStatus('completed');
        setCurrentIndex(chunks.length);
        indexRef.current = 0;
        return;
      }

      const text = chunks[idx];
      const utterance = new window.SpeechSynthesisUtterance(text);
      utterance.lang = language === 'en' ? 'en-IN' : 'hi-IN';
      utterance.rate = rateRef.current;
      utterance.volume = volumeRef.current;
      if (voiceRef.current) {
        utterance.voice = voiceRef.current;
      }

      utterance.onend = () => {
        if (mySession !== activeSessionId) return;
        const nextIdx = idx + 1;
        indexRef.current = nextIdx;
        setCurrentIndex(nextIdx);
        speakChunkAt(nextIdx, mySession);
      };

      utterance.onerror = (ev) => {
        if (mySession !== activeSessionId) return;
        if (ev?.error === 'canceled' || ev?.error === 'interrupted') return;
        setStatus('error');
        setError(
          uiLang === 'en'
            ? 'Audio narration could not be played on this device.'
            : 'इस डिवाइस पर ऑडियो वाचन प्रारंभ नहीं हो सका।'
        );
      };

      try {
        window.speechSynthesis.speak(utterance);
      } catch {
        setStatus('error');
        setError(
          uiLang === 'en'
            ? 'Failed to initialize speech synthesis.'
            : 'स्पीच सिंथेसिस प्रारंभ करने में त्रुटि हुई।'
        );
      }
    },
    [supported, chunks, language, uiLang]
  );

  const playFrom = useCallback(
    (startIdx = 0) => {
      setError('');
      if (!supported) {
        setStatus('error');
        setError(
          uiLang === 'en'
            ? 'Your browser does not support text-to-speech.'
            : 'आपका ब्राउज़र टेक्स्ट-टू-स्पीच का समर्थन नहीं करता है।'
        );
        return;
      }

      if (chunks.length === 0) {
        setStatus('error');
        setError(
          uiLang === 'en'
            ? 'No readable article text available for narration.'
            : 'वाचन के लिए समाचार सामग्री उपलब्ध नहीं है।'
        );
        return;
      }

      if (voicesLoaded && availableVoices.length === 0) {
        setStatus('error');
        setError(
          language === 'hi'
            ? uiLang === 'en'
              ? 'No Hindi (hi-IN) voice is available on this browser/device.'
              : 'इस ब्राउज़र/डिवाइस पर हिंदी (hi-IN) आवाज़ उपलब्ध नहीं है।'
            : uiLang === 'en'
            ? 'No English voice is available on this browser/device.'
            : 'इस ब्राउज़र/डिवाइस पर अंग्रेजी आवाज़ उपलब्ध नहीं है।'
        );
        return;
      }

      cancelSpeech();
      const mySession = activeSessionId;
      const safeIdx = Math.max(0, Math.min(startIdx, chunks.length - 1));
      indexRef.current = safeIdx;
      setCurrentIndex(safeIdx);
      setStatus('playing');
      speakChunkAt(safeIdx, mySession);
    },
    [supported, chunks, voicesLoaded, availableVoices.length, language, uiLang, cancelSpeech, speakChunkAt]
  );

  const play = useCallback(() => {
    if (statusRef.current === 'paused') {
      if (supported) {
        try {
          window.speechSynthesis.resume();
          setStatus('playing');
          return;
        } catch {
          // Fallback: restart current sentence
        }
      }
      playFrom(indexRef.current);
      return;
    }
    const resumeIdx =
      statusRef.current === 'completed' || statusRef.current === 'stopped'
        ? 0
        : indexRef.current;
    playFrom(resumeIdx);
  }, [supported, playFrom]);

  const pause = useCallback(() => {
    if (!supported || statusRef.current !== 'playing') return;
    try {
      window.speechSynthesis.pause();
      setStatus('paused');
    } catch {
      // Fallback: cancel and keep indexRef so play() resumes from current sentence
      cancelSpeech();
      setStatus('paused');
    }
  }, [supported, cancelSpeech]);

  const stop = useCallback(() => {
    cancelSpeech();
    indexRef.current = 0;
    setCurrentIndex(0);
    setStatus('stopped');
    setError('');
  }, [cancelSpeech]);

  const restart = useCallback(() => {
    playFrom(0);
  }, [playFrom]);

  const setRate = useCallback(
    (nextRate) => {
      rateRef.current = nextRate;
      setRateState(nextRate);
      saveTtsPreferences({ rate: nextRate });
      if (statusRef.current === 'playing') {
        playFrom(indexRef.current);
      }
    },
    [playFrom]
  );

  const setVolume = useCallback(
    (nextVol) => {
      const clamped = Math.min(1, Math.max(0, Number(nextVol)));
      volumeRef.current = clamped;
      setVolumeState(clamped);
      saveTtsPreferences({ volume: clamped });
      if (statusRef.current === 'playing') {
        playFrom(indexRef.current);
      }
    },
    [playFrom]
  );

  const setVoiceURI = useCallback(
    (uri) => {
      setSelectedVoiceURI(uri);
      saveTtsPreferences({ voiceURI: uri });
      if (statusRef.current === 'playing') {
        playFrom(indexRef.current);
      }
    },
    [playFrom]
  );

  const progressPercent =
    chunks.length > 0 ? Math.min(100, Math.round((currentIndex / chunks.length) * 100)) : 0;

  return {
    supported,
    status,
    error,
    rate,
    volume,
    voices: availableVoices,
    activeVoice,
    currentIndex,
    totalChunks: chunks.length,
    progressPercent,
    play,
    pause,
    stop,
    restart,
    setRate,
    setVolume,
    setVoiceURI,
  };
};

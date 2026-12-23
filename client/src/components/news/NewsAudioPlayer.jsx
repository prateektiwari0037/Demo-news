import { useMemo } from 'react';
import { Mic, Pause, Play, Square, AlertCircle } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useTextToSpeech } from '../../hooks/useTextToSpeech';
import { resolveArticleLanguages } from '../../utils/textToSpeech';

export const NewsAudioPlayer = ({ article }) => {
  const { lang: uiLang, t } = useLanguage();
  const { primaryLang, versions } = useMemo(
    () => resolveArticleLanguages(article),
    [article]
  );

  const activeContent = versions[primaryLang] || {
    headline: '',
    subheadline: '',
    content: '',
  };

  const tts = useTextToSpeech({
    headline: activeContent.headline,
    subheadline: activeContent.subheadline,
    content: activeContent.content,
    language: primaryLang,
    uiLang,
  });

  const isPlaying = tts.status === 'playing';
  const isPaused = tts.status === 'paused';

  const handleToggle = () => {
    if (isPlaying) tts.pause();
    else tts.play();
  };

  return (
    <div className="my-4 flex flex-wrap items-center gap-2 no-print">
      <button
        type="button"
        onClick={handleToggle}
        className={`inline-flex items-center gap-2 px-3.5 py-2 border text-xs sm:text-sm font-bold transition-colors ${
          isPlaying
            ? 'bg-brand text-white border-brand hover:bg-brand-dark'
            : 'bg-paper-subtle text-ink border-paper-border hover:border-brand'
        }`}
        aria-label={
          isPlaying
            ? t('वाचन रोकें', 'Pause listening')
            : isPaused
            ? t('फिर से सुनें', 'Resume listening')
            : t('खबर सुनें', 'Listen to News')
        }
      >
        <Mic className={`w-4 h-4 ${isPlaying ? 'text-white' : 'text-brand'}`} />
        {isPlaying ? (
          <>
            <Pause className="w-3.5 h-3.5" />
            <span>{t('रोकें', 'Pause')}</span>
          </>
        ) : isPaused ? (
          <>
            <Play className="w-3.5 h-3.5" />
            <span>{t('जारी रखें', 'Resume')}</span>
          </>
        ) : (
          <span>{t('खबर सुनें', 'Listen to News')}</span>
        )}
      </button>

      {(isPlaying || isPaused) && (
        <button
          type="button"
          onClick={tts.stop}
          className="inline-flex items-center gap-1 px-2.5 py-2 border border-paper-border bg-white text-xs font-semibold text-ink hover:border-brand"
          aria-label={t('बंद करें', 'Stop')}
          title={t('बंद करें', 'Stop')}
        >
          <Square className="w-3.5 h-3.5 text-brand" />
          <span>{t('बंद', 'Stop')}</span>
        </button>
      )}

      {tts.error && (
        <span role="alert" className="inline-flex items-center gap-1 text-xs text-red-700">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          {tts.error}
        </span>
      )}
    </div>
  );
};

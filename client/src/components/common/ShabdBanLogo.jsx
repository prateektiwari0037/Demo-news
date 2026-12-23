import { useLanguage } from '../../context/LanguageContext';

export const ShabdBanLogo = ({ size = 'md', showTagline = false }) => {
  const { isEnglish } = useLanguage();
  const heightCls =
    size === 'lg'
      ? 'h-8 sm:h-10 md:h-11 max-w-[175px] sm:max-w-[200px]'
      : size === 'sm'
      ? 'h-6 max-w-[110px]'
      : 'h-7 sm:h-8 max-w-[140px]';
  const hindiSizeCls =
    size === 'lg'
      ? 'text-3xl sm:text-4xl'
      : size === 'sm'
      ? 'text-xl'
      : 'text-2xl';

  return (
    <span className="inline-flex flex-col items-start select-none">
      <span className="logo-plate inline-flex items-center">
        {isEnglish ? (
          <img
            src="/shabdban-logo.png"
            alt="ShabdBan"
            className={`${heightCls} w-auto object-contain`}
          />
        ) : (
          <span role="img" aria-label="शब्दबाण" className="inline-flex flex-col items-start">
            <span className={`${hindiSizeCls} font-extrabold leading-none tracking-tight`}>
              <span style={{ color: '#AD181E' }}>शब्द</span>
              <span style={{ color: '#B9840C' }}>बाण</span>
            </span>
            <span
              aria-hidden="true"
              className="mt-0.5 w-full aspect-[2000/180] bg-bottom bg-no-repeat"
              style={{
                backgroundImage: "url('/shabdban-logo.png')",
                backgroundSize: '100% auto',
              }}
            />
          </span>
        )}
      </span>
      {(size === 'lg' || showTagline) && (
        <span className="text-[9px] sm:text-[10px] font-bold tracking-[0.12em] text-gold-dark uppercase mt-0.5 pl-0.5 leading-tight">
          {isEnglish ? 'Sharp Edge of Truth • Digital News' : 'सच की पैनी धार • डिजिटल समाचार'}
        </span>
      )}
    </span>
  );
};

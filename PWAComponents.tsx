import React, {useState} from 'react';
import {Download, Share, WifiOff, X} from 'lucide-react';
import {THEME} from './constants';
import {useOnlineStatus, usePWAInstall} from './usePWAInstall';
import {gameAudio} from './utils/helper';

interface PWAInstallButtonProps {
  variant?: 'header' | 'menu';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'menu',
}) => {
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleInstallClick = () => {
    gameAudio.playCrispClick();
    if (isInstallable) {
      void install();
    } else if (isIOS) {
      setShowIOSGuide(true);
    }
  };

  if (!isInstallable && !isIOS) {
    return null;
  }

  return (
    <>
      {variant === 'header' ? (
        <button
          type="button"
          onClick={handleInstallClick}
          aria-label={isIOS ? 'Install on iOS' : 'Install App'}
          className="shrink-0 flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#34261E] text-cyan-300 font-bold text-xs border border-cyan-400/60 hover:bg-[#423026] active:scale-95 transition">
          <Download size={14} className="shrink-0" />
          <span className="max-[480px]:hidden">
            {isIOS ? 'Install' : 'Install App'}
          </span>
        </button>
      ) : (
        <button
          type="button"
          onClick={handleInstallClick}
          className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-gradient-to-b from-cyan-400/20 to-cyan-600/20 text-cyan-200 font-bold text-xs sm:text-sm border border-cyan-400/60 hover:bg-cyan-500/25 active:scale-95 transition flex items-center justify-center gap-2">
          <Download size={16} className="text-cyan-300 shrink-0" />
          <span>{isIOS ? 'Install on iPhone / iPad' : 'Install App for Offline Play'}</span>
        </button>
      )}

      {showIOSGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="ios-install-heading"
          data-overlay-container=""
          data-playground-modal="true"
          className="fixed inset-0 z-[55] flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-[#231A15] border-2 border-cyan-400/80 p-5 shadow-2xl text-[#FFF5E4] flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <h3
                id="ios-install-heading"
                className="text-xl font-black text-cyan-300"
                style={{fontFamily: THEME.fonts.display}}>
                Install on iPhone / iPad
              </h3>
              <button
                type="button"
                aria-label="Close install instructions"
                onClick={() => {
                  gameAudio.playCrispClick();
                  setShowIOSGuide(false);
                }}
                className="p-1.5 rounded-lg bg-[#34261E] text-[#E5CFAF] hover:text-white border border-[#C78A47]/50">
                <X size={16} />
              </button>
            </div>

            <div className="flex flex-col gap-2 text-sm text-[#F5E6D0] bg-[#130E0B] border border-[#C78A47]/40 rounded-xl p-3.5">
              <p className="flex items-start gap-2">
                <span className="font-black text-amber-300">1.</span>
                <span>
                  Tap the{' '}
                  <strong className="inline-flex items-center gap-1 text-cyan-300">
                    Share <Share size={14} />
                  </strong>{' '}
                  button in Safari&apos;s toolbar.
                </span>
              </p>
              <p className="flex items-start gap-2">
                <span className="font-black text-amber-300">2.</span>
                <span>
                  Scroll down and tap{' '}
                  <strong className="text-amber-300">Add to Home Screen</strong>.
                </span>
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                gameAudio.playCrispClick();
                setShowIOSGuide(false);
              }}
              className="w-full min-h-[44px] rounded-xl bg-gradient-to-b from-cyan-300 to-cyan-500 text-[#0B1E24] font-black text-sm border-2 border-cyan-100 shadow hover:brightness-110 active:scale-95 transition">
              Got It
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-3 left-3 z-50 pointer-events-none flex items-center gap-2 rounded-full bg-[#231A15]/95 border border-amber-400/70 px-3 py-1.5 text-xs font-bold text-amber-200 shadow-lg">
      <WifiOff size={13} className="text-amber-400 shrink-0" />
      <span>Offline Mode — Cached game assets active</span>
    </div>
  );
};

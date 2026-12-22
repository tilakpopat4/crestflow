import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import {
  Maximize,
  Minimize,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { cn } from '@/lib/utils';

const videoPlayerVariants = cva(
  'relative w-full overflow-hidden rounded-[22px] bg-[#0B0B0E] group outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F7F7F8]',
  {
    variants: {
      size: {
        sm: 'max-w-md',
        default: 'max-w-2xl',
        lg: 'max-w-4xl',
        full: 'w-full',
      },
    },
    defaultVariants: {
      size: 'default',
    },
  },
);

export interface VideoPlayerProps
  extends React.VideoHTMLAttributes<HTMLVideoElement>,
    VariantProps<typeof videoPlayerVariants> {
  src: string;
  poster?: string;
  showControls?: boolean;
  autoHide?: boolean;
  className?: string;
}

const ALLO_FONT_STYLE: React.CSSProperties = {
  fontFamily: '"Allo", "Inter", system-ui, -apple-system, sans-serif',
  fontVariationSettings: '"ROND" 88',
};

const formatTime = (time: number) => {
  if (!Number.isFinite(time) || time < 0) return '0:00';
  const hours = Math.floor(time / 3600);
  const minutes = Math.floor((time % 3600) / 60);
  const seconds = Math.floor(time % 60);

  if (hours > 0) {
    return `${hours}:${minutes.toString().padStart(2, '0')}:${seconds
      .toString()
      .padStart(2, '0')}`;
  }
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
};

const VideoPlayer = React.forwardRef<HTMLVideoElement, VideoPlayerProps>(
  (
    {
      className,
      size,
      src,
      poster,
      showControls = true,
      autoHide = true,
      autoPlay = false,
      playsInline = true,
      style,
      ...props
    },
    ref,
  ) => {
    const [isPlaying, setIsPlaying] = React.useState(false);
    const [currentTime, setCurrentTime] = React.useState(0);
    const [duration, setDuration] = React.useState(0);
    const [volume, setVolume] = React.useState(1);
    const [isMuted, setIsMuted] = React.useState(false);
    const [isFullscreen, setIsFullscreen] = React.useState(false);
    const [showControlsState, setShowControlsState] = React.useState(true);

    const videoRef = React.useRef<HTMLVideoElement>(null);
    const containerRef = React.useRef<HTMLDivElement>(null);
    const hideControlsTimeoutRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

    React.useImperativeHandle(ref, () => videoRef.current!, []);

    const clearHideTimeout = React.useCallback(() => {
      if (hideControlsTimeoutRef.current) {
        clearTimeout(hideControlsTimeoutRef.current);
        hideControlsTimeoutRef.current = null;
      }
    }, []);

    const resetHideControlsTimeout = React.useCallback(() => {
      clearHideTimeout();
      if (autoHide && isPlaying) {
        hideControlsTimeoutRef.current = setTimeout(() => {
          setShowControlsState(false);
        }, 2800);
      }
    }, [autoHide, clearHideTimeout, isPlaying]);

    const togglePlay = React.useCallback(() => {
      const video = videoRef.current;
      if (!video) return;
      if (video.paused || video.ended) {
        video.play().catch(() => {});
      } else {
        video.pause();
      }
    }, []);

    const toggleMute = React.useCallback(() => {
      const video = videoRef.current;
      if (!video) return;
      video.muted = !video.muted;
      setIsMuted(video.muted);
    }, []);

    const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const newVolume = parseFloat(e.target.value);
      setVolume(newVolume);
      if (videoRef.current) {
        videoRef.current.volume = newVolume;
        videoRef.current.muted = newVolume === 0;
        setIsMuted(newVolume === 0);
      }
    };

    const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
      const newTime = parseFloat(e.target.value);
      setCurrentTime(newTime);
      if (videoRef.current) {
        videoRef.current.currentTime = newTime;
      }
    };

    const toggleFullscreen = React.useCallback(() => {
      if (!document.fullscreenElement) {
        containerRef.current?.requestFullscreen?.().catch(() => {});
      } else {
        document.exitFullscreen?.().catch(() => {});
      }
    }, []);

    const skip = React.useCallback((seconds: number) => {
      const video = videoRef.current;
      if (!video) return;
      const limit = Number.isFinite(video.duration) ? video.duration : 0;
      video.currentTime = Math.max(0, Math.min(limit, video.currentTime + seconds));
    }, []);

    const handleMouseMove = () => {
      setShowControlsState(true);
      resetHideControlsTimeout();
    };

    React.useEffect(() => {
      const video = videoRef.current;
      if (!video) return;

      const handleLoadedMetadata = () => setDuration(video.duration || 0);
      const handleTimeUpdate = () => setCurrentTime(video.currentTime || 0);
      const handlePlay = () => {
        setIsPlaying(true);
        resetHideControlsTimeout();
      };
      const handlePause = () => {
        setIsPlaying(false);
        setShowControlsState(true);
        clearHideTimeout();
      };
      const handleEnded = () => {
        setIsPlaying(false);
        setShowControlsState(true);
        clearHideTimeout();
      };
      const handleSyncVolume = () => {
        setVolume(video.volume);
        setIsMuted(video.muted);
      };

      video.addEventListener('loadedmetadata', handleLoadedMetadata);
      video.addEventListener('timeupdate', handleTimeUpdate);
      video.addEventListener('play', handlePlay);
      video.addEventListener('pause', handlePause);
      video.addEventListener('ended', handleEnded);
      video.addEventListener('volumechange', handleSyncVolume);

      return () => {
        video.removeEventListener('loadedmetadata', handleLoadedMetadata);
        video.removeEventListener('timeupdate', handleTimeUpdate);
        video.removeEventListener('play', handlePlay);
        video.removeEventListener('pause', handlePause);
        video.removeEventListener('ended', handleEnded);
        video.removeEventListener('volumechange', handleSyncVolume);
        clearHideTimeout();
      };
    }, [clearHideTimeout, resetHideControlsTimeout]);

    React.useEffect(() => {
      const handleFullscreenChange = () => {
        setIsFullscreen(Boolean(document.fullscreenElement));
      };
      document.addEventListener('fullscreenchange', handleFullscreenChange);
      return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
    }, []);

    React.useEffect(() => {
      const handleKeyDown = (e: KeyboardEvent) => {
        if (!containerRef.current?.contains(document.activeElement)) return;
        const video = videoRef.current;
        switch (e.key) {
          case ' ':
          case 'k':
            e.preventDefault();
            togglePlay();
            break;
          case 'm':
            e.preventDefault();
            toggleMute();
            break;
          case 'f':
            e.preventDefault();
            toggleFullscreen();
            break;
          case 'ArrowLeft':
            e.preventDefault();
            skip(-10);
            break;
          case 'ArrowRight':
            e.preventDefault();
            skip(10);
            break;
          case 'ArrowUp':
            e.preventDefault();
            if (video) {
              const next = Math.min(1, Number((video.volume + 0.1).toFixed(2)));
              video.volume = next;
              video.muted = next === 0;
            }
            break;
          case 'ArrowDown':
            e.preventDefault();
            if (video) {
              const next = Math.max(0, Number((video.volume - 0.1).toFixed(2)));
              video.volume = next;
              video.muted = next === 0;
            }
            break;
        }
      };

      document.addEventListener('keydown', handleKeyDown);
      return () => document.removeEventListener('keydown', handleKeyDown);
    }, [skip, toggleFullscreen, toggleMute, togglePlay]);

    const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;
    const volumePct = (isMuted ? 0 : volume) * 100;

    return (
      <div
        ref={containerRef}
        style={{ ...ALLO_FONT_STYLE, ...style }}
        className={cn(videoPlayerVariants({ size }), className)}
        onMouseMove={handleMouseMove}
        onMouseLeave={() => {
          if (autoHide && isPlaying) setShowControlsState(false);
        }}
        tabIndex={0}
      >
        <video
          ref={videoRef}
          src={src}
          poster={poster}
          autoPlay={autoPlay}
          playsInline={playsInline}
          preload="metadata"
          className="block h-full w-full object-cover"
          onClick={togglePlay}
          {...props}
        />

        {showControls && (
          <>
            {/* Center glass Play / Pause orb */}
            <div
              className={cn(
                'absolute inset-0 flex items-center justify-center pointer-events-none transition-opacity duration-300 motion-reduce:transition-none',
                !isPlaying || showControlsState ? 'opacity-100' : 'opacity-0',
              )}
            >
              <button
                type="button"
                aria-label={isPlaying ? 'Pause video' : 'Play video'}
                onClick={(e) => {
                  e.stopPropagation();
                  togglePlay();
                }}
                style={{
                  backgroundColor: 'rgba(11, 11, 14, 0.36)',
                  border: '1px solid rgba(255, 255, 255, 0.30)',
                  backdropFilter: 'blur(8px)',
                  WebkitBackdropFilter: 'blur(8px)',
                }}
                className="w-16 h-16 rounded-full flex items-center justify-center text-[#F7F7F8] touch-manipulation [-webkit-tap-highlight-color:transparent] [@media(hover:hover)]:hover:scale-105 active:scale-95 transition-transform duration-160 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none pointer-events-auto cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F7F7F8]"
              >
                {isPlaying ? (
                  <Pause className="w-6 h-6" aria-hidden="true" />
                ) : (
                  <Play className="w-6 h-6 ml-0.5 fill-current" aria-hidden="true" />
                )}
              </button>
            </div>

            {/* Bottom controls overlay */}
            <div
              style={{
                background:
                  'linear-gradient(to top, rgba(11,11,14,0.84) 0%, rgba(11,11,14,0.42) 55%, rgba(11,11,14,0) 100%)',
              }}
              className={cn(
                'absolute bottom-0 left-0 right-0 transition-opacity duration-300 motion-reduce:transition-none pointer-events-none',
                showControlsState ? 'opacity-100' : 'opacity-0',
              )}
            >
              <div className="p-4 space-y-2.5 pointer-events-auto">
                {/* Progress bar */}
                <div className="flex items-center gap-2.5 text-[#F7F7F8]">
                  <span
                    style={ALLO_FONT_STYLE}
                    className="min-w-[34px] text-xs font-medium tabular-nums"
                  >
                    {formatTime(currentTime)}
                  </span>
                  <div className="flex-1 relative flex items-center group/progress">
                    <input
                      type="range"
                      aria-label="Seek video"
                      min={0}
                      max={duration || 0}
                      step={0.1}
                      value={currentTime}
                      onChange={(e) => {
                        e.stopPropagation();
                        handleSeek(e);
                      }}
                      className="w-full h-1 rounded-full appearance-none cursor-pointer
                        [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:h-3
                        [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-[#F7F7F8]
                        [&::-webkit-slider-thumb]:shadow-sm [&::-webkit-slider-thumb]:cursor-pointer
                        [&::-webkit-slider-thumb]:transition-transform [&::-webkit-slider-thumb]:duration-200
                        group-hover/progress:[&::-webkit-slider-thumb]:scale-125"
                      style={{
                        background: `linear-gradient(to right, #F7F7F8 0%, #F7F7F8 ${progressPct}%, rgba(255,255,255,0.28) ${progressPct}%, rgba(255,255,255,0.28) 100%)`,
                      }}
                    />
                  </div>
                  <span
                    style={ALLO_FONT_STYLE}
                    className="min-w-[34px] text-right text-xs font-medium tabular-nums"
                  >
                    {formatTime(duration)}
                  </span>
                </div>

                {/* Transport & utility buttons */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      aria-label="Back 10 seconds"
                      onClick={(e) => {
                        e.stopPropagation();
                        skip(-10);
                      }}
                      className="p-2 text-[#F7F7F8] hover:bg-white/20 rounded-full border-0 bg-transparent transition-colors cursor-pointer"
                    >
                      <SkipBack className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      aria-label={isPlaying ? 'Pause' : 'Play'}
                      onClick={(e) => {
                        e.stopPropagation();
                        togglePlay();
                      }}
                      className="p-2 text-[#F7F7F8] hover:bg-white/20 rounded-full border-0 bg-transparent transition-colors cursor-pointer"
                    >
                      {isPlaying ? (
                        <Pause className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <Play className="w-4 h-4 ml-0.5" aria-hidden="true" />
                      )}
                    </button>
                    <button
                      type="button"
                      aria-label="Forward 10 seconds"
                      onClick={(e) => {
                        e.stopPropagation();
                        skip(10);
                      }}
                      className="p-2 text-[#F7F7F8] hover:bg-white/20 rounded-full border-0 bg-transparent transition-colors cursor-pointer"
                    >
                      <SkipForward className="w-4 h-4" aria-hidden="true" />
                    </button>

                    <div className="flex items-center gap-1.5 group/volume">
                      <button
                        type="button"
                        aria-label={isMuted || volume === 0 ? 'Unmute' : 'Mute'}
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleMute();
                        }}
                        className="p-2 text-[#F7F7F8] hover:bg-white/20 rounded-full border-0 bg-transparent transition-colors cursor-pointer"
                      >
                        {isMuted || volume === 0 ? (
                          <VolumeX className="w-4 h-4" aria-hidden="true" />
                        ) : (
                          <Volume2 className="w-4 h-4" aria-hidden="true" />
                        )}
                      </button>
                      <div className="w-0 group-hover/volume:w-20 group-focus-within/volume:w-20 transition-[width] duration-180 ease-[cubic-bezier(0.23,1,0.32,1)] overflow-hidden flex items-center">
                        <input
                          type="range"
                          aria-label="Volume"
                          min={0}
                          max={1}
                          step={0.05}
                          value={isMuted ? 0 : volume}
                          onChange={(e) => {
                            e.stopPropagation();
                            handleVolumeChange(e);
                          }}
                          className="w-full h-1 rounded-full appearance-none cursor-pointer
                            [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-2.5 [&::-webkit-slider-thumb]:h-2.5
                            [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-[#F7F7F8]
                            [&::-webkit-slider-thumb]:cursor-pointer"
                          style={{
                            background: `linear-gradient(to right, #F7F7F8 0%, #F7F7F8 ${volumePct}%, rgba(255,255,255,0.28) ${volumePct}%, rgba(255,255,255,0.28) 100%)`,
                          }}
                        />
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleFullscreen();
                    }}
                    className="p-2 text-[#F7F7F8] hover:bg-white/20 rounded-full border-0 bg-transparent transition-colors cursor-pointer"
                  >
                    {isFullscreen ? (
                      <Minimize className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Maximize className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    );
  },
);

VideoPlayer.displayName = 'VideoPlayer';

export { VideoPlayer, videoPlayerVariants };
export default VideoPlayer;

import React, { useRef, useState, useEffect } from 'react';
import { 
  Play, 
  Pause, 
  RotateCcw, 
  RotateCw, 
  Volume2, 
  VolumeX, 
  X, 
  Headphones,
  Maximize2
} from 'lucide-react';
import { AudioItem } from '../types';

interface BottomAudioPlayerProps {
  track: AudioItem;
  isPlaying: boolean;
  onTogglePlay: () => void;
  onClose: () => void;
}

export const BottomAudioPlayer: React.FC<BottomAudioPlayerProps> = ({
  track,
  isPlaying,
  onTogglePlay,
  onClose
}) => {
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1);
  const [progress, setProgress] = useState<number>(18);
  const [currentTime, setCurrentTime] = useState<string>('0:42');
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    if (audioRef.current) {
      if (isPlaying) {
        audioRef.current.play().catch(() => {});
      } else {
        audioRef.current.pause();
      }
    }
  }, [isPlaying, track]);

  const handleSpeedChange = () => {
    const speeds = [1, 1.25, 1.5, 2];
    const nextIdx = (speeds.indexOf(playbackSpeed) + 1) % speeds.length;
    const newSpeed = speeds[nextIdx];
    setPlaybackSpeed(newSpeed);
    if (audioRef.current) {
      audioRef.current.playbackRate = newSpeed;
    }
  };

  const handleSkip = (seconds: number) => {
    if (audioRef.current) {
      audioRef.current.currentTime += seconds;
    }
  };

  const handleTimeUpdate = () => {
    if (!audioRef.current) return;
    const curr = audioRef.current.currentTime;
    const dur = audioRef.current.duration || 138;
    setProgress((curr / dur) * 100);

    const mins = Math.floor(curr / 60);
    const secs = Math.floor(curr % 60);
    setCurrentTime(`${mins}:${secs < 10 ? '0' : ''}${secs}`);
  };

  return (
    <div className="fixed bottom-0 inset-x-0 z-50 bg-gray-900/98 backdrop-blur-md text-white border-t border-gray-800 shadow-2xl transition-all">
      <audio
        ref={audioRef}
        src={track.audioUrl}
        onTimeUpdate={handleTimeUpdate}
        onEnded={onTogglePlay}
      />

      {/* Thin Red Top Progress Bar */}
      <div className="w-full bg-gray-800 h-1 cursor-pointer">
        <div 
          className="bg-red-600 h-full transition-all duration-200 relative" 
          style={{ width: `${progress}%` }}
        >
          <span className="absolute right-0 top-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full bg-white shadow-sm -mr-1"></span>
        </div>
      </div>

      <div className="max-w-[1400px] mx-auto px-3 sm:px-6 py-2.5 flex items-center justify-between gap-3">
        {/* Left: Thumbnail & Title */}
        <div className="flex items-center gap-3 overflow-hidden min-w-0 max-w-[40%] sm:max-w-[30%]">
          <div className="relative w-10 h-10 rounded-lg overflow-hidden flex-shrink-0 bg-gray-800">
            <img 
              src={track.coverUrl} 
              alt={track.title} 
              className="w-full h-full object-cover" 
            />
          </div>

          <div className="truncate">
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-bold text-red-400 uppercase tracking-wider truncate">
                {track.category}
              </span>
              {/* Waveform mini visualizer */}
              {isPlaying && (
                <div className="flex items-end gap-0.5 h-3">
                  <span className="w-0.5 bg-red-500 wave-bar-1"></span>
                  <span className="w-0.5 bg-red-500 wave-bar-2"></span>
                  <span className="w-0.5 bg-red-500 wave-bar-3"></span>
                </div>
              )}
            </div>
            <p className="font-serif text-xs font-bold text-white truncate">
              {track.title}
            </p>
            <p className="text-[10px] text-gray-400 truncate hidden sm:block">
              {track.host}
            </p>
          </div>
        </div>

        {/* Center: Playback Controls */}
        <div className="flex items-center gap-2 sm:gap-4">
          {/* Skip -15s */}
          <button
            onClick={() => handleSkip(-15)}
            className="p-1.5 text-gray-400 hover:text-white transition-colors"
            title="Rewind 15 seconds"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          {/* Main Play / Pause Button */}
          <button
            onClick={onTogglePlay}
            className="w-10 h-10 rounded-full bg-red-600 hover:bg-red-700 text-white flex items-center justify-center transition-transform active:scale-95 shadow-md"
            aria-label={isPlaying ? 'Pause Audio' : 'Play Audio'}
          >
            {isPlaying ? (
              <Pause className="w-5 h-5 fill-current" />
            ) : (
              <Play className="w-5 h-5 fill-current ml-0.5" />
            )}
          </button>

          {/* Skip +15s */}
          <button
            onClick={() => handleSkip(15)}
            className="p-1.5 text-gray-400 hover:text-white transition-colors"
            title="Forward 15 seconds"
          >
            <RotateCw className="w-4 h-4" />
          </button>

          {/* Time display */}
          <span className="hidden md:inline-block font-mono text-[11px] text-gray-400 ml-2">
            {currentTime} / {track.duration}
          </span>
        </div>

        {/* Right: Speed Toggle, Volume & Dismiss */}
        <div className="flex items-center gap-2 sm:gap-3">
          <button
            onClick={handleSpeedChange}
            className="px-2 py-0.5 rounded text-[11px] font-bold bg-gray-800 hover:bg-gray-700 text-gray-300 transition-colors"
            title="Change Playback Speed"
          >
            {playbackSpeed}x
          </button>

          <button
            onClick={() => setIsMuted(!isMuted)}
            className="p-1.5 text-gray-400 hover:text-white transition-colors hidden sm:block"
          >
            {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            onClick={onClose}
            className="p-1.5 text-gray-400 hover:text-red-400 transition-colors"
            aria-label="Close Audio Player"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};

import React, { useState, useRef } from 'react';
import { 
  Play, 
  Pause, 
  Volume2, 
  VolumeX, 
  Maximize, 
  Radio, 
  Headphones, 
  Film, 
  Sparkles, 
  Clock, 
  Flame, 
  PictureInPicture,
  TrendingUp,
  Share2
} from 'lucide-react';
import { VideoItem, AudioItem } from '../types';
import { VIDEO_ITEMS, AUDIO_TRACKS } from '../data/newsData';

interface MultimediaHubProps {
  onPlayAudioTrack: (track: AudioItem) => void;
  currentAudioId?: string;
  isAudioPlaying?: boolean;
}

export const MultimediaHub: React.FC<MultimediaHubProps> = ({
  onPlayAudioTrack,
  currentAudioId,
  isAudioPlaying
}) => {
  const [activeVideo, setActiveVideo] = useState<VideoItem>(VIDEO_ITEMS[0]);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [progress, setProgress] = useState<number>(0);
  const [currentTime, setCurrentTime] = useState<string>('0:00');
  const [activeTab, setActiveTab] = useState<'all' | 'shows' | 'shorts'>('all');
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const togglePlay = () => {
    if (!videoRef.current) return;
    if (isPlaying) {
      videoRef.current.pause();
      setIsPlaying(false);
    } else {
      videoRef.current.play().catch(() => {});
      setIsPlaying(true);
    }
  };

  const toggleMute = () => {
    if (!videoRef.current) return;
    videoRef.current.muted = !isMuted;
    setIsMuted(!isMuted);
  };

  const handleTimeUpdate = () => {
    if (!videoRef.current) return;
    const curr = videoRef.current.currentTime;
    const dur = videoRef.current.duration || 1;
    setProgress((curr / dur) * 100);

    const mins = Math.floor(curr / 60);
    const secs = Math.floor(curr % 60);
    setCurrentTime(`${mins}:${secs < 10 ? '0' : ''}${secs}`);
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!videoRef.current) return;
    const seekTo = (parseFloat(e.target.value) / 100) * videoRef.current.duration;
    videoRef.current.currentTime = seekTo;
    setProgress(parseFloat(e.target.value));
  };

  const togglePiP = async () => {
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else if (videoRef.current) {
        await videoRef.current.requestPictureInPicture();
      }
    } catch (err) {
      console.log('PiP not supported or user gesture required', err);
    }
  };

  const selectVideo = (video: VideoItem) => {
    setActiveVideo(video);
    setIsPlaying(true);
    setProgress(0);
    setTimeout(() => {
      if (videoRef.current) {
        videoRef.current.play().catch(() => {});
      }
    }, 150);
  };

  const filteredVideos = VIDEO_ITEMS.filter((v) => {
    if (activeTab === 'shorts') return v.isReel;
    if (activeTab === 'shows') return !v.isReel;
    return true;
  });

  return (
    <section id="watch-listen-hub" className="bg-[#0F172A] text-white py-10 px-3 sm:px-6 lg:px-8 my-6 transition-colors">
      <div className="max-w-[1400px] mx-auto">
        
        {/* Section Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-6 border-b border-gray-800 gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="w-2.5 h-2.5 rounded-full bg-red-600 animate-pulse"></span>
              <span className="text-xs font-bold text-red-500 uppercase tracking-widest">
                iPulse24 Studio
              </span>
            </div>
            <h2 className="font-serif text-2xl sm:text-3xl font-black text-white flex items-center gap-2">
              <span>Watch & Listen</span>
              <span className="text-sm font-sans font-medium px-2 py-0.5 rounded-full bg-red-950 text-red-400 border border-red-800/40">
                Live & On-Demand
              </span>
            </h2>
            <p className="text-xs sm:text-sm text-gray-400 mt-1">
              Streaming original Kenyan investigative reports, social shorts, and the 2-minute daily audio briefing.
            </p>
          </div>

          {/* Filter Pills */}
          <div className="flex items-center gap-1.5 p-1 bg-gray-900 rounded-full border border-gray-800 self-start sm:self-auto text-xs">
            <button
              onClick={() => setActiveTab('all')}
              className={`px-3 py-1 rounded-full font-semibold transition-all ${
                activeTab === 'all' ? 'bg-red-600 text-white' : 'text-gray-400 hover:text-white'
              }`}
            >
              All Media
            </button>
            <button
              onClick={() => setActiveTab('shows')}
              className={`px-3 py-1 rounded-full font-semibold transition-all ${
                activeTab === 'shows' ? 'bg-red-600 text-white' : 'text-gray-400 hover:text-white'
              }`}
            >
              Documentaries
            </button>
            <button
              onClick={() => setActiveTab('shorts')}
              className={`px-3 py-1 rounded-full font-semibold transition-all flex items-center gap-1 ${
                activeTab === 'shorts' ? 'bg-red-600 text-white' : 'text-gray-400 hover:text-white'
              }`}
            >
              <span>🔥</span>
              <span>Reels & Shorts</span>
            </button>
          </div>
        </div>

        {/* 1. VIDEO THEATER & PLAYLIST GRID */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mt-6 items-start">
          
          {/* Main Embedded Player (8 Cols on desktop) */}
          <div className="lg:col-span-8 bg-black rounded-xl overflow-hidden shadow-2xl border border-gray-800 group relative">
            <div className="relative aspect-video w-full bg-black flex items-center justify-center">
              <video
                ref={videoRef}
                src={activeVideo.videoUrl}
                poster={activeVideo.thumbnailUrl}
                onTimeUpdate={handleTimeUpdate}
                onEnded={() => setIsPlaying(false)}
                playsInline
                className="w-full h-full object-contain"
              />

              {/* Central Play button when paused */}
              {!isPlaying && (
                <button
                  onClick={togglePlay}
                  className="absolute z-10 w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-red-600/90 text-white flex items-center justify-center hover:scale-110 active:scale-95 transition-all shadow-xl backdrop-blur-xs group"
                  aria-label="Play Video"
                >
                  <Play className="w-8 h-8 fill-current ml-1" />
                </button>
              )}

              {/* Video Overlay Top Badge */}
              <div className="absolute top-3 left-3 flex items-center gap-2 z-10 pointer-events-none">
                {activeVideo.isLive && (
                  <span className="bg-red-600 text-white text-[11px] font-black uppercase px-2 py-0.5 rounded flex items-center gap-1 shadow-md animate-pulse">
                    <span className="w-2 h-2 rounded-full bg-white"></span>
                    LIVE STREAM
                  </span>
                )}
                <span className="bg-black/70 backdrop-blur-xs text-gray-200 text-[11px] font-semibold px-2 py-0.5 rounded border border-white/10">
                  {activeVideo.category}
                </span>
                <span className="bg-black/70 backdrop-blur-xs text-emerald-400 text-[11px] font-bold px-2 py-0.5 rounded border border-white/10">
                  1080p HD
                </span>
              </div>

              {/* Bottom Custom Video Controls */}
              <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black via-black/80 to-transparent p-3 pt-6 z-10 opacity-95 group-hover:opacity-100 transition-opacity">
                {/* Progress bar */}
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={progress}
                  onChange={handleSeek}
                  className="w-full h-1.5 bg-gray-700 accent-red-600 rounded-lg cursor-pointer mb-2"
                />

                <div className="flex items-center justify-between text-xs text-gray-300">
                  <div className="flex items-center gap-3">
                    <button onClick={togglePlay} className="hover:text-white transition-colors">
                      {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current" />}
                    </button>
                    <button onClick={toggleMute} className="hover:text-white transition-colors">
                      {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                    </button>
                    <span className="text-[11px] font-mono">
                      {currentTime} / {activeVideo.duration}
                    </span>
                  </div>

                  <div className="flex items-center gap-3">
                    <button 
                      onClick={togglePiP} 
                      className="hover:text-white transition-colors flex items-center gap-1 text-[11px]"
                      title="Picture in Picture Mode"
                    >
                      <PictureInPicture className="w-4 h-4" />
                      <span className="hidden sm:inline">PiP</span>
                    </button>
                    <span className="text-gray-400 text-[11px]">{activeVideo.views}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Video metadata under player */}
            <div className="p-4 bg-gray-900/90 border-t border-gray-800">
              <h3 className="font-serif font-bold text-base sm:text-lg text-white leading-snug">
                {activeVideo.title}
              </h3>
              <div className="flex items-center justify-between mt-2 text-xs text-gray-400">
                <span>By {activeVideo.author}</span>
                <span className="text-red-400 font-semibold cursor-pointer hover:underline flex items-center gap-1">
                  <Share2 className="w-3.5 h-3.5" /> Share Broadcast
                </span>
              </div>
            </div>
          </div>

          {/* Video Playlist Sidebar (4 Cols on desktop, horizontal swipe on mobile) */}
          <div className="lg:col-span-4 space-y-3">
            <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-gray-400 pb-1 border-b border-gray-800">
              <span>Up Next Playlist</span>
              <span className="text-red-400">{filteredVideos.length} episodes</span>
            </div>

            <div className="space-y-2.5 max-h-[460px] overflow-y-auto pr-1 no-scrollbar">
              {filteredVideos.map((video) => {
                const isSelected = activeVideo.id === video.id;
                return (
                  <div
                    key={video.id}
                    onClick={() => selectVideo(video)}
                    className={`p-2 rounded-xl flex gap-3 cursor-pointer transition-all border ${
                      isSelected
                        ? 'bg-red-950/40 border-red-600/60 shadow-md'
                        : 'bg-gray-900/60 border-gray-800 hover:bg-gray-800/80 hover:border-gray-700'
                    }`}
                  >
                    {/* Thumbnail */}
                    <div className="relative w-28 sm:w-32 aspect-video flex-shrink-0 rounded-lg overflow-hidden bg-gray-800">
                      <img
                        src={video.thumbnailUrl}
                        alt={video.title}
                        className="w-full h-full object-cover"
                        loading="lazy"
                      />
                      <span className="absolute bottom-1 right-1 bg-black/80 text-[10px] font-mono text-white px-1 rounded">
                        {video.duration}
                      </span>
                      {video.isReel && (
                        <span className="absolute top-1 left-1 bg-red-600 text-white text-[9px] font-bold px-1 rounded">
                          9:16 Reel
                        </span>
                      )}
                    </div>

                    {/* Metadata */}
                    <div className="flex-1 flex flex-col justify-between py-0.5">
                      <p className={`font-serif text-xs font-bold leading-snug line-clamp-2 ${
                        isSelected ? 'text-red-400' : 'text-gray-200'
                      }`}>
                        {video.title}
                      </p>
                      <div className="flex items-center gap-2 text-[10px] text-gray-400">
                        <span className="text-red-400 font-semibold">{video.category}</span>
                        <span>•</span>
                        <span>{video.views}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

        </div>

        {/* 2. AUDIO & PODCAST SECTION ("iPulse24 Listen") */}
        <div className="mt-10 pt-8 border-t border-gray-800">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Headphones className="w-5 h-5 text-red-500" />
              <h3 className="font-serif text-xl font-bold text-white">
                iPulse24 Audio Briefs & Podcasts
              </h3>
            </div>
            <span className="text-xs text-gray-400">Tap any clip to launch bottom audio bar</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {AUDIO_TRACKS.map((track) => {
              const isCurrent = currentAudioId === track.id;
              const isCurrentlyPlaying = isCurrent && isAudioPlaying;

              return (
                <div
                  key={track.id}
                  onClick={() => onPlayAudioTrack(track)}
                  className={`p-4 rounded-xl cursor-pointer transition-all border flex flex-col justify-between ${
                    isCurrent
                      ? 'bg-gradient-to-br from-red-950/60 to-gray-900 border-red-500 shadow-lg ring-1 ring-red-500/50'
                      : 'bg-gray-900/80 border-gray-800 hover:border-gray-700 hover:bg-gray-850'
                  }`}
                >
                  <div className="flex gap-3.5 items-start">
                    <div className="relative w-16 h-16 rounded-lg overflow-hidden flex-shrink-0 bg-gray-800">
                      <img
                        src={track.coverUrl}
                        alt={track.title}
                        className="w-full h-full object-cover"
                        loading="lazy"
                      />
                      <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                        {isCurrentlyPlaying ? (
                          <div className="flex items-end gap-0.5 h-4">
                            <span className="w-1 bg-red-500 rounded-full wave-bar-1" />
                            <span className="w-1 bg-red-500 rounded-full wave-bar-2" />
                            <span className="w-1 bg-red-500 rounded-full wave-bar-3" />
                          </div>
                        ) : (
                          <Play className="w-5 h-5 text-white fill-current" />
                        )}
                      </div>
                    </div>

                    <div className="flex-1">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-red-400">
                        {track.category}
                      </span>
                      <h4 className="font-serif font-bold text-sm text-white leading-snug line-clamp-2 mt-0.5">
                        {track.title}
                      </h4>
                      <p className="text-[11px] text-gray-400 mt-1">Host: {track.host}</p>
                    </div>
                  </div>

                  <p className="text-xs text-gray-300 mt-3 line-clamp-2 leading-relaxed">
                    {track.description}
                  </p>

                  <div className="mt-4 pt-2.5 border-t border-gray-800 flex items-center justify-between text-xs">
                    <span className="text-gray-400 font-mono text-[11px] flex items-center gap-1">
                      <Clock className="w-3 h-3 text-red-400" />
                      {track.duration}
                    </span>
                    <button className="text-red-400 font-bold hover:underline flex items-center gap-1 text-[11px]">
                      {isCurrentlyPlaying ? 'Now Playing' : 'Listen Now'} →
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

      </div>
    </section>
  );
};

import React, { useState } from 'react';
import {
  Play,
  Headphones,
  Clock,
  Share2,
  ExternalLink
} from 'lucide-react';
import { VideoItem, AudioItem, AdUnit, AdSlotState } from '../types';
import { AdSlot } from './AdSlot';
import { hasLiveCreative } from '../lib/adsense';
import { SOCIAL_LINKS } from '../lib/trustPages';

interface MultimediaHubProps {
  /** Published videos (featured/live first). landscape_16_9 → main player list, short_9_16 → Shorts tab. */
  videos: VideoItem[];
  /** Published briefings & podcasts, newest first. */
  briefings: AudioItem[];
  isLoading?: boolean;
  onPlayAudioTrack: (track: AudioItem) => void;
  currentAudioId?: string;
  isAudioPlaying?: boolean;
  /** Optional Watch & Listen banner: only rendered once it has a live creative (no placeholder here). */
  watchListenAd?: AdUnit;
  watchListenAdSlot?: AdSlotState;
  isMonetizationMode?: boolean;
  onOpenAdvertiseModal?: () => void;
}

const youtubeEmbedUrl = (youtubeId: string) =>
  `https://www.youtube-nocookie.com/embed/${encodeURIComponent(youtubeId)}?autoplay=1&rel=0`;

export const MultimediaHub: React.FC<MultimediaHubProps> = ({
  videos,
  briefings,
  isLoading = false,
  onPlayAudioTrack,
  currentAudioId,
  isAudioPlaying,
  watchListenAd,
  watchListenAdSlot,
  isMonetizationMode = false,
  onOpenAdvertiseModal = () => {}
}) => {
  const [activeVideoId, setActiveVideoId] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<'all' | 'shows' | 'shorts'>('all');

  // Default to the featured/newest landscape video; fall back to any video (e.g. only Shorts exist).
  const activeVideo: VideoItem | undefined =
    videos.find((v) => v.id === activeVideoId) ??
    videos.find((v) => !v.isReel) ??
    videos[0];

  // Click-to-play: only the thumbnail loads until the reader taps play (fast on mobile).
  const togglePlay = () => setIsPlaying(true);

  const selectVideo = (video: VideoItem) => {
    setActiveVideoId(video.id);
    setIsPlaying(true);
  };

  const filteredVideos = videos.filter((v) => {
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

          {/* Filter Pills + Official YouTube Link */}
          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            <div className="flex items-center gap-1.5 p-1 bg-gray-900 rounded-full border border-gray-800 text-xs">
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
                <span>Reels &amp; Shorts</span>
              </button>
            </div>
            <a
              href={SOCIAL_LINKS.youtube}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-red-600 hover:bg-red-700 text-white text-xs font-bold transition-colors shadow-sm"
            >
              <Play className="w-3 h-3 fill-current" />
              <span>YouTube Channel</span>
              <ExternalLink className="w-3 h-3 opacity-80" />
            </a>
          </div>
        </div>

        {/* 1. VIDEO THEATER & PLAYLIST GRID */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mt-6 items-start">
          
          {/* Main Embedded Player (8 Cols on desktop) */}
          <div className="lg:col-span-8 bg-black rounded-xl overflow-hidden shadow-2xl border border-gray-800 group relative">
            <div className="relative aspect-video w-full bg-black flex items-center justify-center">
              {!activeVideo ? (
                <p className="text-xs text-gray-400">
                  {isLoading ? '' : 'Videos temporarily unavailable'}
                </p>
              ) : isPlaying ? (
                activeVideo.youtubeId ? (
                  <iframe
                    key={activeVideo.id}
                    src={youtubeEmbedUrl(activeVideo.youtubeId)}
                    title={activeVideo.title}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    referrerPolicy="strict-origin-when-cross-origin"
                    allowFullScreen
                    className="absolute inset-0 w-full h-full border-0"
                  />
                ) : (
                  <div className="absolute inset-0 flex items-center justify-center px-4 text-center">
                    <p className="text-sm font-medium text-gray-300">Videos temporarily unavailable</p>
                  </div>
                )
              ) : (
                <img
                  src={activeVideo.thumbnailUrl}
                  alt={activeVideo.title}
                  className="w-full h-full object-contain"
                  loading="lazy"
                />
              )}

              {/* Central Play button when paused */}
              {activeVideo && !isPlaying && (
                <button
                  onClick={togglePlay}
                  className="absolute z-10 w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-red-600/90 text-white flex items-center justify-center hover:scale-110 active:scale-95 transition-all shadow-xl backdrop-blur-xs group"
                  aria-label="Play Video"
                >
                  <Play className="w-8 h-8 fill-current ml-1" />
                </button>
              )}

              {/* Video Overlay Top Badge (hidden once the YouTube player takes over) */}
              {activeVideo && !isPlaying && (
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
              )}

              {/* Bottom info bar (pre-play). Seek / mute / PiP are handled by YouTube's own controls once playing. */}
              {activeVideo && !isPlaying && (
              <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black via-black/80 to-transparent p-3 pt-6 z-10 opacity-95 group-hover:opacity-100 transition-opacity">
                <div className="flex items-center justify-between text-xs text-gray-300">
                  <div className="flex items-center gap-3">
                    <button onClick={togglePlay} className="hover:text-white transition-colors" aria-label="Play Video">
                      <Play className="w-4 h-4 fill-current" />
                    </button>
                    <span className="text-[11px] font-mono">
                      {activeVideo.duration}
                    </span>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="text-gray-400 text-[11px]">{activeVideo.views}</span>
                  </div>
                </div>
              </div>
              )}
            </div>

            {/* Video metadata under player */}
            <div className="p-4 bg-gray-900/90 border-t border-gray-800">
              <h3 className="font-serif font-bold text-base sm:text-lg text-white leading-snug">
                {activeVideo?.title}
              </h3>
              <div className="flex items-center justify-between mt-2 text-xs text-gray-400">
                <span>{activeVideo ? `By ${activeVideo.author}` : ''}</span>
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
              {!isLoading && filteredVideos.length === 0 && (
                <p className="py-6 text-center text-xs text-gray-500">
                  {videos.length === 0
                    ? 'Videos temporarily unavailable'
                    : activeTab === 'shorts'
                      ? 'No shorts published yet.'
                      : 'No videos published yet.'}
                </p>
              )}
              {filteredVideos.map((video) => {
                const isSelected = activeVideo?.id === video.id;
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

        {/* WATCH & LISTEN BANNER: only shown once a direct creative or a configured AdSense unit exists */}
        {watchListenAd && hasLiveCreative(watchListenAdSlot) && (
          <div className="mt-8">
            <AdSlot
              ad={watchListenAd}
              slot={watchListenAdSlot}
              isMonetizationMode={isMonetizationMode}
              onOpenAdvertiseModal={onOpenAdvertiseModal}
            />
          </div>
        )}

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

          {!isLoading && briefings.length === 0 && (
            <p className="py-6 text-center text-xs text-gray-500">No briefings or podcasts published yet.</p>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {briefings.map((track) => {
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

"use client";

import { useEffect, useRef, useState } from "react";
import { Maximize2, Pause, Play, Volume2, VolumeX } from "lucide-react";

type FilmChapter = {
  readonly label: string;
  readonly timeLabel: string;
  readonly seconds: number;
};

const FILM_SRC = "/marketing/films/confide-45s-social-cut.mp4";
const FILM_POSTER = "/marketing/films/confide-45s-poster.jpg";

const CHAPTERS: ReadonlyArray<FilmChapter> = [
  { label: "The leak", timeLabel: "0:00", seconds: 0 },
  { label: "Confide", timeLabel: "0:08", seconds: 8.4 },
  { label: "Privacy split", timeLabel: "0:20", seconds: 20.2 },
  { label: "Passkey & ZK claim", timeLabel: "0:25", seconds: 25.2 },
];

export default function HeroFilmShowcase() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(true);
  const [currentTime, setCurrentTime] = useState(0);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const handleTimeUpdate = () => setCurrentTime(video.currentTime);
    const handlePlay = () => setIsPlaying(true);
    const handlePause = () => setIsPlaying(false);

    video.addEventListener("timeupdate", handleTimeUpdate);
    video.addEventListener("play", handlePlay);
    video.addEventListener("pause", handlePause);

    return () => {
      video.removeEventListener("timeupdate", handleTimeUpdate);
      video.removeEventListener("play", handlePlay);
      video.removeEventListener("pause", handlePause);
    };
  }, []);

  function togglePlay() {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      void video.play();
    } else {
      video.pause();
    }
  }

  function toggleMute() {
    const video = videoRef.current;
    if (!video) return;
    const nextMuted = !video.muted;
    video.muted = nextMuted;
    setIsMuted(nextMuted);
    if (!nextMuted && video.paused) {
      void video.play();
    }
  }

  function jumpTo(seconds: number) {
    const video = videoRef.current;
    if (!video) return;
    video.currentTime = seconds;
    setCurrentTime(seconds);
    void video.play();
  }

  function enterFullscreen() {
    const video = videoRef.current;
    if (!video) return;
    if (video.requestFullscreen) {
      void video.requestFullscreen();
    }
  }

  let activeIndex = 0;
  for (let i = 0; i < CHAPTERS.length; i += 1) {
    const chapter = CHAPTERS[i];
    if (chapter && currentTime >= chapter.seconds) {
      activeIndex = i;
    }
  }

  return (
    <div className="relative mx-auto w-full max-w-[1040px] lg:mr-0">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-6 -top-10 hidden h-44 w-44 rounded-full bg-[radial-gradient(circle,rgba(130,207,221,0.45),transparent_70%)] blur-xl lg:block"
      />
      <div
        className="absolute -left-8 bottom-28 z-20 hidden items-center gap-3 rounded-2xl border border-ds-line bg-white/95 px-4 py-3 shadow-ds-raised backdrop-blur motion-safe:animate-[float_6s_ease-in-out_infinite] xl:flex"
        aria-hidden="true"
      >
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-ds-green-soft text-[15px] text-ds-green">✓</span>
        <div>
          <p className="m-0 text-[13px] font-semibold text-ds-ink">KYC verified</p>
          <p className="m-0 text-[11.5px] text-ds-muted">Proven in zero knowledge</p>
        </div>
      </div>
      <div
        className="absolute -right-5 top-20 z-20 hidden items-center gap-3 rounded-2xl border border-ds-line bg-ds-ink px-4 py-3 text-white shadow-ds-raised motion-safe:animate-[float_7s_ease-in-out_infinite_reverse] xl:flex"
        aria-hidden="true"
      >
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 font-mono text-[11px]">C…</span>
        <div>
          <p className="m-0 text-[13px] font-semibold">Fresh Passkey wallet</p>
          <p className="m-0 text-[11.5px] text-white/65">No seed phrase · gasless</p>
        </div>
      </div>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-x-6 -bottom-8 -top-4 rounded-[44px] bg-[radial-gradient(ellipse_at_center,rgba(59,130,246,0.14),rgba(34,211,238,0.08)_45%,transparent_75%)] blur-2xl"
      />

      <div className="relative overflow-hidden rounded-[24px] border border-ds-line bg-white shadow-ds-raised ring-1 ring-black/[0.03] transition-transform duration-700 ease-out sm:rounded-[28px] lg:[transform:perspective(1800px)_rotateY(-8deg)_rotateX(3deg)_rotateZ(0.6deg)] lg:hover:[transform:perspective(1800px)_rotateY(0deg)_rotateX(0deg)]">
        <div className="flex items-center gap-3 border-b border-ds-line bg-ds-surface-soft/90 px-4 py-2.5 sm:px-5 sm:py-3">
          <div className="flex shrink-0 gap-1.5" aria-hidden="true">
            <span className="h-2.5 w-2.5 rounded-full bg-ds-line-strong" />
            <span className="h-2.5 w-2.5 rounded-full bg-ds-line-strong" />
            <span className="h-2.5 w-2.5 rounded-full bg-ds-line-strong" />
          </div>
          <span className="ml-1 truncate text-[12px] font-medium text-ds-ink">
            Confide · 45s Product Film
          </span>
          <span className="ml-auto inline-flex shrink-0 items-center gap-1.5 rounded-full bg-ds-blue-soft px-2.5 py-1 text-[11px] font-medium text-ds-blue">
            <span className="h-1.5 w-1.5 rounded-full bg-ds-blue" aria-hidden="true" />
            Stellar Testnet
          </span>
        </div>

        <div className="group relative aspect-video w-full overflow-hidden bg-[#0B1220]">
          <video
            ref={videoRef}
            src={FILM_SRC}
            poster={FILM_POSTER}
            autoPlay
            muted
            loop
            playsInline
            preload="metadata"
            aria-label="Confide 45-second product demo showing private payroll, Privacy Explorer, Passkey smart wallets, and Groth16 ZK claims on Stellar Testnet"
            onClick={togglePlay}
            className="h-full w-full cursor-pointer object-cover"
          />

          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/45 via-black/15 to-transparent" />

          <div className="absolute bottom-3.5 right-3.5 flex items-center gap-2 sm:bottom-5 sm:right-5">
            <button
              type="button"
              onClick={togglePlay}
              aria-label={isPlaying ? "Pause demo video" : "Play demo video"}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/20 bg-[#0B1220]/75 px-3 text-[12px] font-medium text-white backdrop-blur-md transition-colors hover:bg-[#0B1220]/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
            >
              {isPlaying ? (
                <Pause size={14} aria-hidden="true" />
              ) : (
                <Play size={14} aria-hidden="true" />
              )}
              <span className="hidden sm:inline">{isPlaying ? "Pause" : "Play"}</span>
            </button>

            <button
              type="button"
              onClick={toggleMute}
              aria-label={isMuted ? "Unmute demo video" : "Mute demo video"}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/20 bg-[#0B1220]/75 px-3 text-[12px] font-medium text-white backdrop-blur-md transition-colors hover:bg-[#0B1220]/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
            >
              {isMuted ? (
                <VolumeX size={14} aria-hidden="true" />
              ) : (
                <Volume2 size={14} aria-hidden="true" />
              )}
              <span className="hidden sm:inline">{isMuted ? "Sound" : "Mute"}</span>
            </button>

            <button
              type="button"
              onClick={enterFullscreen}
              aria-label="Watch demo video fullscreen"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-[#0B1220]/75 text-white backdrop-blur-md transition-colors hover:bg-[#0B1220]/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
            >
              <Maximize2 size={14} aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      <div
        role="group"
        aria-label="Demo video chapters"
        className="relative z-10 mt-6 flex flex-wrap items-center justify-center gap-2"
      >
        {CHAPTERS.map((chapter, index) => {
          const active = index === activeIndex;
          return (
            <button
              key={chapter.label}
              type="button"
              onClick={() => jumpTo(chapter.seconds)}
              aria-pressed={active}
              className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-[12.5px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ds-blue/35 ${
                active
                  ? "border-ds-ink bg-ds-ink text-white shadow-ds-card"
                  : "border-ds-line bg-white text-ds-muted hover:border-ds-line-strong hover:text-ds-ink"
              }`}
            >
              <span
                className={`font-mono text-[11px] tabular-nums ${
                  active ? "text-white/75" : "text-ds-faint"
                }`}
              >
                {chapter.timeLabel}
              </span>
              {chapter.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

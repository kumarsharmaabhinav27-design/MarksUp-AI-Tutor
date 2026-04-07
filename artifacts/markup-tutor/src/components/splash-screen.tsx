import { useEffect, useState } from "react";

export function SplashScreen({ onDone }: { onDone: () => void }) {
  const [fading, setFading] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setFading(true), 1800);
    const done = setTimeout(() => onDone(), 2400);
    return () => {
      clearTimeout(timer);
      clearTimeout(done);
    };
  }, [onDone]);

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-white transition-opacity duration-500"
      style={{ opacity: fading ? 0 : 1 }}
    >
      <div className="flex flex-col items-center gap-6">
        <img
          src="/logo.png"
          alt="MarkUp AI Tutor"
          className="w-40 h-40 object-contain drop-shadow-sm"
        />
        <div className="text-center">
          <h1 className="text-3xl font-bold text-[#0c2a5e] tracking-tight">
            MarkUp AI Tutor
          </h1>
          <p className="text-sm text-gray-500 mt-1">Your Board Exam Study Companion</p>
        </div>
        <div className="flex gap-1.5 mt-4">
          <span className="w-2 h-2 rounded-full bg-[#39ff14] animate-bounce" style={{ animationDelay: "0ms" }} />
          <span className="w-2 h-2 rounded-full bg-[#39ff14] animate-bounce" style={{ animationDelay: "150ms" }} />
          <span className="w-2 h-2 rounded-full bg-[#39ff14] animate-bounce" style={{ animationDelay: "300ms" }} />
        </div>
      </div>
      <p className="absolute bottom-8 text-xs text-gray-400 font-medium tracking-wide">
        By Abhinav
      </p>
    </div>
  );
}

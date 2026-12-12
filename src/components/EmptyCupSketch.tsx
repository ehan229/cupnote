"use client";

import { DrinkTemp } from "@/types/drink";

/**
 * 极简复古墨线空杯简笔画：仅当用户没有拍照时诚实展示，绝不拿别人的饮品彩图顶替。
 */
export function EmptyCupSketch({
  temp,
  compact = false,
}: {
  temp: DrinkTemp;
  compact?: boolean;
}) {
  return (
    <div className="flex flex-col items-center justify-center w-full h-full select-none text-[#7b6755]">
      {temp === "hot" ? (
        <svg
          viewBox="0 0 120 120"
          className={compact ? "w-8 h-8" : "w-24 h-24"}
          fill="none"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {/* 轻柔热气 */}
          <path d="M46 28c0-5 5-7 5-12" opacity="0.6" />
          <path d="M60 26c0-5 5-7 5-12" opacity="0.6" />
          <path d="M74 28c0-5 5-7 5-12" opacity="0.6" />
          {/* 手工马克杯轮廓 */}
          <path d="M30 44h54v32c0 14-11 24-27 24s-27-10-27-24V44Z" />
          <ellipse cx="57" cy="44" rx="27" ry="6" />
          {/* 把手 */}
          <path d="M84 52c10 0 15 5 15 13s-5 14-15 14" />
          {/* 碟子 */}
          <path d="M22 103c14 5 56 5 70 0" opacity="0.55" />
        </svg>
      ) : (
        <svg
          viewBox="0 0 120 120"
          className={compact ? "w-8 h-8" : "w-24 h-24"}
          fill="none"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {/* 吸管 */}
          <path d="M72 18L63 40" />
          {/* 透明冰饮杯 */}
          <path d="M34 36h52l-7 64a7 7 0 0 1-7 6H48a7 7 0 0 1-7-6l-7-64Z" />
          <ellipse cx="60" cy="36" rx="26" ry="5.5" />
          {/* 液面与两颗小冰块 */}
          <path d="M38 54c8 2 36 2 44 0" opacity="0.55" />
          <rect
            x="44"
            y="62"
            width="12"
            height="12"
            rx="2"
            transform="rotate(-10 50 68)"
            opacity="0.55"
          />
          <rect
            x="61"
            y="66"
            width="12"
            height="12"
            rx="2"
            transform="rotate(12 67 72)"
            opacity="0.55"
          />
        </svg>
      )}
      {!compact && (
        <span className="mt-1 font-typewriter text-[9px] tracking-widest text-[#9c8876] uppercase">
          文字速记 · 未拍照
        </span>
      )}
    </div>
  );
}

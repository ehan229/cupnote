"use client";

import { DrinkRatingStamp, DrinkSource, DrinkTemp, RATING_STAMPS } from "@/types/drink";

export function TempStamp({
  temp,
  tilted = true,
  size = "sm",
}: {
  temp: DrinkTemp;
  tilted?: boolean;
  size?: "xs" | "sm";
}) {
  const isHot = temp === "hot";
  return (
    <span
      className={[
        "ink-stamp font-typewriter inline-flex items-center justify-center rounded-full font-bold uppercase select-none leading-none",
        size === "xs" ? "px-1.5 py-0.5 text-[9px]" : "px-2.5 py-0.5 text-[10px]",
        isHot
          ? "border-[#b93829]/80 text-[#b93829] bg-[#f6ead6]/80"
          : "border-[#3b5875]/80 text-[#3b5875] bg-[#f6ead6]/80",
        tilted ? (isHot ? "-rotate-9" : "-rotate-6") : "",
      ].join(" ")}
    >
      {isHot ? "HOT" : "ICED"}
    </span>
  );
}

export function SourceStamp({
  source,
  size = "sm",
}: {
  source: DrinkSource;
  size?: "xs" | "sm";
}) {
  const isHomemade = source === "homemade";
  return (
    <span
      className={[
        "font-typewriter inline-flex items-center rounded-sm border select-none leading-none tracking-wider",
        size === "xs" ? "px-1.5 py-0.5 text-[9px]" : "px-2 py-0.5 text-[10px]",
        isHomemade
          ? "border-[#4c6444]/60 text-[#4c6444] bg-[#4c6444]/8"
          : "border-[#8d5524]/60 text-[#7d491d] bg-[#8d5524]/8",
      ].join(" ")}
    >
      {isHomemade ? "自制" : "店里"}
    </span>
  );
}

export function RatingStampBadge({
  stamp,
  compact = false,
}: {
  stamp: DrinkRatingStamp;
  compact?: boolean;
}) {
  const meta = RATING_STAMPS[stamp];
  const colorMap = {
    red: "border-[#b93829]/75 text-[#b93829] bg-[#b93829]/6",
    amber: "border-[#a86426]/70 text-[#9c5a1e] bg-[#a86426]/6",
    ink: "border-[#5e4c3e]/55 text-[#5e4c3e] bg-[#5e4c3e]/5",
    muted: "border-[#8a7c70]/50 text-[#7a6c60] bg-[#8a7c70]/8 line-through decoration-[#8a7c70]/60",
  };

  return (
    <span
      className={[
        "font-typewriter inline-flex items-center gap-1 rounded-[3px] border leading-none select-none",
        compact ? "px-1.5 py-0.5 text-[10px]" : "px-2 py-1 text-[11px] font-semibold",
        colorMap[meta.tone],
      ].join(" ")}
    >
      <span>{meta.label}</span>
    </span>
  );
}

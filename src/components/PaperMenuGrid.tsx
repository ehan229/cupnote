"use client";

import { useMemo, useState } from "react";
import {
  Camera,
  Scissors,
  Search,
  Sparkles,
  Store,
  X,
} from "lucide-react";
import {
  DrinkEntry,
  DrinkRatingStamp,
  DrinkSource,
  PRESET_CATEGORIES,
  RATING_STAMPS,
} from "@/types/drink";
import { RatingStampBadge, SourceStamp, TempStamp } from "@/components/InkStamp";
import { EmptyCupSketch } from "@/components/EmptyCupSketch";

interface PaperMenuGridProps {
  drinks: DrinkEntry[];
  customCategories: string[];
  stickerProgressMap: Record<string, { stage: string; pct: number }>;
  onSelectDrink: (drink: DrinkEntry) => void;
  onOpenNewDrink: () => void;
  selectedStoreFilter: string | null;
  onClearStoreFilter: () => void;
}

export function PaperMenuGrid({
  drinks,
  customCategories,
  stickerProgressMap,
  onSelectDrink,
  onOpenNewDrink,
  selectedStoreFilter,
  onClearStoreFilter,
}: PaperMenuGridProps) {
  const [visualMode, setVisualMode] = useState<"sticker" | "photo">("sticker");
  const [sourceFilter, setSourceFilter] = useState<"all" | DrinkSource>("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [stampFilter, setStampFilter] = useState<"all" | DrinkRatingStamp>("all");
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");

  const allCategories = useMemo(() => {
    const presetIds = PRESET_CATEGORIES.map((c) => c.id as string);
    const extraFromDrinks = drinks
      .map((d) => d.category)
      .filter((c) => !presetIds.includes(c));
    const merged = Array.from(new Set([...customCategories, ...extraFromDrinks]));
    return [
      ...PRESET_CATEGORIES.map((c) => ({ id: c.id as string, label: c.label })),
      ...merged.map((c) => ({ id: c, label: c })),
    ];
  }, [drinks, customCategories]);

  const filteredDrinks = useMemo(() => {
    return drinks.filter((d) => {
      if (sourceFilter !== "all" && d.source !== sourceFilter) return false;
      if (categoryFilter !== "all" && d.category !== categoryFilter) return false;
      if (stampFilter !== "all" && d.ratingStamp !== stampFilter) return false;
      if (selectedStoreFilter && d.storeName !== selectedStoreFilter) return false;
      if (query.trim()) {
        const q = query.trim().toLowerCase();
        const hay = [
          d.name,
          d.tastingNote,
          d.storeName,
          d.beanName,
          d.recipeNotes,
          ...d.tags,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [drinks, sourceFilter, categoryFilter, stampFilter, selectedStoreFilter, query]);

  return (
    <div className="pb-32">
      {/* 顶部纸质菜单控制栏：纸面贴纸 / 实拍图鉴 一键切换 + 自制/店里 + 搜索 */}
      <div className="px-4 pt-3 pb-2.5 flex items-center justify-between gap-2">
        <div className="inline-flex items-center rounded-full border border-[#2b2119]/25 bg-[#efe0c8]/80 p-0.5 text-[11px] font-typewriter">
          <button
            type="button"
            onClick={() => setVisualMode("sticker")}
            className={[
              "inline-flex items-center gap-1 rounded-full px-2.5 py-1 transition-all cursor-pointer",
              visualMode === "sticker"
                ? "bg-[#2b2119] text-[#f6ead6] shadow-xs"
                : "text-[#5f4e40] hover:text-[#2b2119]",
            ].join(" ")}
          >
            <Scissors className="w-3 h-3" />
            <span>纸面贴纸</span>
          </button>
          <button
            type="button"
            onClick={() => setVisualMode("photo")}
            className={[
              "inline-flex items-center gap-1 rounded-full px-2.5 py-1 transition-all cursor-pointer",
              visualMode === "photo"
                ? "bg-[#2b2119] text-[#f6ead6] shadow-xs"
                : "text-[#5f4e40] hover:text-[#2b2119]",
            ].join(" ")}
          >
            <Camera className="w-3 h-3" />
            <span>实拍原图</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <div className="inline-flex items-center rounded-full border border-[#2b2119]/20 bg-[#faf1e2]/70 p-0.5 text-[11px] font-typewriter">
            {(
              [
                { id: "all", label: "全部" },
                { id: "homemade", label: "自制" },
                { id: "cafe", label: "店里" },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setSourceFilter(item.id)}
                className={[
                  "rounded-full px-2 py-0.5 transition-colors cursor-pointer",
                  sourceFilter === item.id
                    ? "bg-[#b93829] text-[#fdf7ed]"
                    : "text-[#6c5a4b] hover:text-[#2b2119]",
                ].join(" ")}
              >
                {item.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              setSearchOpen((v) => !v);
              if (searchOpen) setQuery("");
            }}
            aria-label="搜索饮品"
            className="w-7 h-7 rounded-full border border-[#2b2119]/25 bg-[#faf1e2]/80 flex items-center justify-center text-[#4a3a2d] hover:bg-[#2b2119] hover:text-[#f6ead6] transition-colors cursor-pointer"
          >
            {searchOpen ? <X className="w-3.5 h-3.5" /> : <Search className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* 可折叠搜索框 */}
      {searchOpen && (
        <div className="px-4 pb-2.5">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜饮品名、店名、豆子、风味标签..."
            className="w-full rounded-md border border-[#2b2119]/30 bg-[#fdf7ec]/90 px-3 py-1.5 text-xs font-typewriter text-[#2b2119] placeholder:text-[#9c8876] focus:outline-none focus:border-[#2b2119]"
            autoFocus
          />
        </div>
      )}

      {/* 门店过滤提示条 */}
      {selectedStoreFilter && (
        <div className="mx-4 mb-2 flex items-center justify-between rounded-md border border-[#8d5524]/35 bg-[#8d5524]/10 px-3 py-1.5 text-xs">
          <span className="inline-flex items-center gap-1.5 font-typewriter text-[#6d3d14]">
            <Store className="w-3.5 h-3.5" />
            门店档案：{selectedStoreFilter}
          </span>
          <button
            type="button"
            onClick={onClearStoreFilter}
            className="text-[11px] font-typewriter text-[#b93829] underline underline-offset-2 cursor-pointer"
          >
            查看全部
          </button>
        </div>
      )}

      {/* 品类筛选行 */}
      <div className="px-4 pb-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
        <button
          type="button"
          onClick={() => setCategoryFilter("all")}
          className={[
            "shrink-0 font-typewriter text-[11px] px-2.5 py-0.5 rounded-full border transition-colors cursor-pointer",
            categoryFilter === "all"
              ? "border-[#2b2119] bg-[#2b2119]/10 text-[#2b2119] font-semibold"
              : "border-[#2b2119]/20 text-[#726050] hover:border-[#2b2119]/50",
          ].join(" ")}
        >
          全品类 ({drinks.length})
        </button>
        {allCategories.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setCategoryFilter(cat.id)}
            className={[
              "shrink-0 font-typewriter text-[11px] px-2.5 py-0.5 rounded-full border transition-colors cursor-pointer",
              categoryFilter === cat.id
                ? "border-[#2b2119] bg-[#2b2119]/10 text-[#2b2119] font-semibold"
                : "border-[#2b2119]/20 text-[#726050] hover:border-[#2b2119]/50",
            ].join(" ")}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {/* 印章评价筛选行（独立一行，不再被右边缘裁切） */}
      <div className="px-4 pb-3 flex items-center gap-1.5 flex-wrap">
        <span className="font-typewriter text-[10px] text-[#9b8775] mr-0.5">
          印章：
        </span>
        {(["must_again", "like", "okay", "avoid"] as DrinkRatingStamp[]).map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setStampFilter((prev) => (prev === s ? "all" : s))}
            className={[
              "font-typewriter text-[10px] px-2 py-0.5 rounded-sm border transition-colors cursor-pointer",
              stampFilter === s
                ? "border-[#b93829] bg-[#b93829]/12 text-[#b93829] font-semibold"
                : "border-[#2b2119]/18 text-[#7c6a5a] hover:border-[#2b2119]/40",
            ].join(" ")}
          >
            {RATING_STAMPS[s].label}
          </button>
        ))}
      </div>

      <div className="mx-4 paper-rule mb-4" />

      {/* 纸质双列菜单主体 */}
      {filteredDrinks.length === 0 ? (
        <div className="px-6 py-16 text-center">
          <p className="font-typewriter text-sm text-[#6e5c4d] mb-2">
            这一页纸单还是空的
          </p>
          <p className="text-xs text-[#9c8876] mb-5">
            拍一杯今天的饮品，自动抠成贴纸或画成水彩杯贴上来吧
          </p>
          <button
            type="button"
            onClick={onOpenNewDrink}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#2b2119] bg-[#2b2119] px-4 py-2 text-xs font-typewriter text-[#f6ead6] hover:bg-[#3f3024] transition-colors cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            记下第一杯
          </button>
        </div>
      ) : (
        <div className="px-3.5 grid grid-cols-2 gap-x-3 gap-y-7">
          {filteredDrinks.map((drink, idx) => {
            const coverPhoto = drink.photos[0];
            const hasSticker = Boolean(drink.illustrationUrl);
            const isGenerating = drink.illustrationStatus === "generating";
            const progress = stickerProgressMap[drink.id];
            const tiltClass = idx % 2 === 0 ? "-rotate-[1.3deg]" : "rotate-[1.3deg]";

            // 严格基于用户实图，绝不乱匹配预设：
            // 1) 实拍原图模式下有原图则展示拍立得原图
            // 2) 贴纸模式下有专属贴纸(抠图或AI水彩)则直接无白框浮在纸面上
            // 3) 若正在生成或未生成贴纸但有实拍图，则展示用户自己的实拍原图
            // 4) 若完全没传照片，则展示极简复古墨线空杯简笔画
            const renderVisual = () => {
              if (visualMode === "photo" && coverPhoto) {
                return (
                  <div
                    className={[
                      "polaroid-frame w-[80%] aspect-[4/4.3] overflow-hidden transition-transform duration-300 group-hover:scale-[1.03]",
                      tiltClass,
                    ].join(" ")}
                  >
                    <img
                      src={coverPhoto}
                      alt={drink.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                );
              }

              if (hasSticker && !isGenerating) {
                return (
                  <div className="relative w-[88%] h-[88%] flex items-center justify-center">
                    <img
                      src={drink.illustrationUrl}
                      alt={drink.name}
                      className="w-full h-full object-contain watercolor-blend transition-transform duration-300 group-hover:scale-[1.06]"
                    />
                    {visualMode === "photo" && !coverPhoto && (
                      <span className="absolute bottom-0 right-0 rounded bg-[#efe0c8]/90 px-1.5 py-0.5 text-[9px] font-typewriter text-[#7e6a59]">
                        仅贴纸
                      </span>
                    )}
                  </div>
                );
              }

              if (coverPhoto) {
                return (
                  <div className="relative w-[80%] aspect-[4/4.3] flex items-center justify-center">
                    <div
                      className={[
                        "polaroid-frame w-full h-full overflow-hidden transition-transform duration-300 group-hover:scale-[1.03]",
                        tiltClass,
                        isGenerating ? "opacity-80 animate-ink-pulse" : "",
                      ].join(" ")}
                    >
                      <img
                        src={coverPhoto}
                        alt={drink.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    {isGenerating && (
                      <span className="absolute bottom-1 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-[#2b2119]/90 px-2.5 py-0.5 text-[9px] font-typewriter text-[#f6ead6] shadow">
                        {progress?.stage || "处理贴纸中..."}
                      </span>
                    )}
                  </div>
                );
              }

              return <EmptyCupSketch temp={drink.temp} />;
            };

            return (
              <article
                key={drink.id}
                onClick={() => onSelectDrink(drink)}
                className="group relative flex flex-col items-center text-center cursor-pointer transition-transform duration-200 active:scale-[0.98]"
              >
                {/* 饮品视觉区：斜盖复古印章 + 透明贴纸 / 实拍拍立得 / 空杯简笔画 */}
                <div className="relative w-full aspect-square flex items-center justify-center px-2 pt-3 pb-1">
                  <div className="absolute top-1.5 left-1 z-10">
                    <TempStamp temp={drink.temp} tilted size="xs" />
                  </div>
                  <div className="absolute top-1.5 right-1 z-10">
                    <SourceStamp source={drink.source} size="xs" />
                  </div>

                  {renderVisual()}

                  {drink.photos.length > 1 && (
                    <span className="absolute bottom-1.5 right-1.5 rounded-full bg-[#2b2119]/75 px-1.5 py-0.5 text-[9px] font-typewriter text-[#f6ead6]">
                      {drink.photos.length}图
                    </span>
                  )}
                </div>

                {/* 打字机饮品标题 */}
                <h3 className="mt-1 px-1 font-typewriter text-[13px] font-bold leading-snug text-[#2b2119] line-clamp-2 group-hover:text-[#b93829] transition-colors">
                  {drink.name}
                </h3>

                {/* 门店或自制豆子一行小字 */}
                {(drink.storeName || drink.beanName || drink.brewMethod) && (
                  <p className="mt-0.5 px-1 font-typewriter text-[10px] text-[#856f5d] line-clamp-1">
                    {drink.source === "cafe"
                      ? `@ ${drink.storeName}`
                      : drink.beanName || drink.brewMethod}
                  </p>
                )}

                {/* 一句话风味短评 */}
                {drink.tastingNote && (
                  <p className="mt-1 px-1.5 text-[11px] leading-[1.45] text-[#5e4c3e] line-clamp-2 italic">
                    {drink.tastingNote}
                  </p>
                )}

                {/* 底部态度印章 + 红字价格 */}
                <div className="mt-2 flex items-center justify-center gap-2">
                  <RatingStampBadge stamp={drink.ratingStamp} compact />
                  {drink.price !== undefined && drink.price !== null && (
                    <span className="font-typewriter text-[12px] font-bold text-[#b93829]">
                      ¥{drink.price}
                    </span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {filteredDrinks.length > 0 && (
        <div className="mt-10 px-4 text-center">
          <div className="paper-rule mb-3" />
          <p className="font-typewriter text-[10px] tracking-[0.2em] text-[#9b8775] uppercase">
            — {filteredDrinks.length} CUPS COLLECTED ON PAPER —
          </p>
        </div>
      )}
    </div>
  );
}

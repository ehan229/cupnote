"use client";

import { useState } from "react";
import {
  Bean,
  Coffee,
  Edit3,
  Heart,
  Lock,
  MapPin,
  Paintbrush,
  Scissors,
  Send,
  Sparkles,
  Store,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { Circle, DrinkEntry, PRESET_CATEGORIES } from "@/types/drink";
import { buildStoreMapUrl } from "@/lib/image-utils";
import { RatingStampBadge, SourceStamp, TempStamp } from "@/components/InkStamp";
import { EmptyCupSketch } from "@/components/EmptyCupSketch";

interface DrinkDetailModalProps {
  drink: DrinkEntry;
  isOwner: boolean;
  circles: Circle[];
  progressPct?: number;
  onClose: () => void;
  onEdit: (drink: DrinkEntry) => void;
  onDelete: (drinkId: string) => void;
  onGenerateSticker: (
    drink: DrinkEntry,
    mode: "watercolor_filter" | "cutout" | "watercolor"
  ) => Promise<void>;
  onToggleCheers: (drinkId: string) => void;
  onAddComment: (drinkId: string, content: string) => void;
  onJumpToStore: (storeName: string) => void;
}

export function DrinkDetailModal({
  drink,
  isOwner,
  circles,
  progressPct,
  onClose,
  onEdit,
  onDelete,
  onGenerateSticker,
  onToggleCheers,
  onAddComment,
  onJumpToStore,
}: DrinkDetailModalProps) {
  const hasSticker = Boolean(drink.illustrationUrl);
  // 0 = 贴纸（抠图或水彩），1..n = 实拍原图
  const [activeSlide, setActiveSlide] = useState<number>(
    hasSticker ? 0 : drink.photos.length > 0 ? 1 : 0
  );
  const [commentText, setCommentText] = useState("");
  const [busyMode, setBusyMode] = useState<
    "watercolor_filter" | "cutout" | "watercolor" | null
  >(null);

  const categoryLabel =
    PRESET_CATEGORIES.find((c) => c.id === drink.category)?.label ||
    drink.category;

  const sharedCircleNames = circles
    .filter((c) => drink.circleIds.includes(c.id))
    .map((c) => c.name);

  const formattedDate = new Date(drink.drankAt).toLocaleString("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });

  const handleRunMode = async (
    mode: "watercolor_filter" | "cutout" | "watercolor"
  ) => {
    if (!drink.photos[0] || busyMode) return;
    setBusyMode(mode);
    try {
      await onGenerateSticker(drink, mode);
      setActiveSlide(0);
    } finally {
      setBusyMode(null);
    }
  };

  const handleSubmitComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    onAddComment(drink.id, commentText.trim());
    setCommentText("");
  };

  const isGenerating = Boolean(busyMode) || drink.illustrationStatus === "generating";

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#231912]/55 backdrop-blur-[2px] p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="paper-sheet paper-menu-frame relative w-full sm:max-w-[440px] max-h-[92dvh] overflow-y-auto rounded-t-[24px] sm:rounded-[24px] px-5 pt-4 pb-8"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 顶部操作栏 */}
        <div className="relative z-10 flex items-center justify-between mb-3">
          <div className="flex items-center gap-1.5">
            <SourceStamp source={drink.source} />
            <TempStamp temp={drink.temp} tilted={false} size="xs" />
            <span className="font-typewriter text-[10px] text-[#7e6a59] border border-[#2b2119]/15 px-1.5 py-0.5 rounded-sm">
              {categoryLabel}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {isOwner && (
              <>
                <button
                  type="button"
                  onClick={() => onEdit(drink)}
                  className="p-1.5 rounded-full border border-[#2b2119]/20 text-[#544335] hover:bg-[#2b2119] hover:text-[#f6ead6] transition-colors cursor-pointer"
                  title="编辑"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm(`确定要删掉这杯「${drink.name}」吗？`)) {
                      onDelete(drink.id);
                      onClose();
                    }
                  }}
                  className="p-1.5 rounded-full border border-[#b93829]/25 text-[#b93829] hover:bg-[#b93829] hover:text-[#fdf7ed] transition-colors cursor-pointer"
                  title="删除"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-full border border-[#2b2119]/20 text-[#544335] hover:bg-[#2b2119] hover:text-[#f6ead6] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 主视觉区：专属抠图/水彩贴纸 + 实拍原图切换 + 无拍照空杯简笔画 */}
        <div className="relative z-10 flex flex-col items-center">
          <div className="relative w-full h-56 flex items-center justify-center">
            {activeSlide === 0 && drink.illustrationUrl ? (
              <div className="relative w-52 h-52 flex items-center justify-center">
                <img
                  src={drink.illustrationUrl}
                  alt={drink.name}
                  className={[
                    "w-full h-full object-contain watercolor-blend",
                    isGenerating ? "animate-ink-pulse" : "",
                  ].join(" ")}
                />
              </div>
            ) : drink.photos[Math.max(0, activeSlide - 1)] ? (
              <div className="polaroid-frame h-52 max-w-[85%] overflow-hidden">
                <img
                  src={drink.photos[Math.max(0, activeSlide - 1)]}
                  alt={`${drink.name} 实拍`}
                  className="h-full w-auto max-w-full object-contain"
                />
              </div>
            ) : (
              <div className="w-44 h-44 flex items-center justify-center">
                <EmptyCupSketch temp={drink.temp} />
              </div>
            )}
          </div>

          {/* 基于实图的贴纸制作按钮（免费水彩质感 / 实拍抠图 / AI 深度重绘，随时一键切换） */}
          {isOwner && drink.photos[0] && (
            <div className="mt-2 flex items-center justify-center flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => handleRunMode("watercolor_filter")}
                disabled={isGenerating}
                className="inline-flex items-center gap-1 rounded-full border border-[#b93829]/40 bg-[#b93829]/8 px-2.5 py-1 text-[11px] font-typewriter text-[#b93829] hover:bg-[#b93829] hover:text-[#fdf7ed] transition-colors cursor-pointer disabled:opacity-50"
              >
                <Paintbrush className="w-3 h-3" />
                <span>
                  {busyMode === "watercolor_filter"
                    ? progressPct
                      ? `水彩处理 ${progressPct}%`
                      : "水彩处理中..."
                    : "免费水彩贴纸"}
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleRunMode("cutout")}
                disabled={isGenerating}
                className="inline-flex items-center gap-1 rounded-full border border-[#2b2119]/30 bg-[#faf1e2] px-2.5 py-1 text-[11px] font-typewriter text-[#2b2119] hover:bg-[#2b2119] hover:text-[#f6ead6] transition-colors cursor-pointer disabled:opacity-50"
              >
                <Scissors className="w-3 h-3" />
                <span>
                  {busyMode === "cutout"
                    ? progressPct
                      ? `抠图中 ${progressPct}%`
                      : "抠图中..."
                    : "实拍抠图"}
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleRunMode("watercolor")}
                disabled={isGenerating}
                className="inline-flex items-center gap-1 rounded-full border border-[#8d5524]/35 bg-[#faf1e2] px-2.5 py-1 text-[11px] font-typewriter text-[#7d491d] hover:bg-[#8d5524] hover:text-[#fdf7ed] transition-colors cursor-pointer disabled:opacity-50"
              >
                <Sparkles className="w-3 h-3" />
                <span>
                  {busyMode === "watercolor" ? "AI 重绘中..." : "AI 深度重绘"}
                </span>
              </button>
            </div>
          )}

          {/* 缩略图切换条（专属贴纸 + 原图列表） */}
          {drink.photos.length > 0 && (
            <div className="mt-3 flex items-center gap-2">
              {drink.illustrationUrl && (
                <button
                  type="button"
                  onClick={() => setActiveSlide(0)}
                  className={[
                    "w-11 h-11 rounded-md border p-1 bg-[#faf1e2] flex items-center justify-center transition-all cursor-pointer",
                    activeSlide === 0
                      ? "border-[#b93829] ring-1 ring-[#b93829]"
                      : "border-[#2b2119]/20 opacity-75",
                  ].join(" ")}
                  title="专属饮品贴纸"
                >
                  <img
                    src={drink.illustrationUrl}
                    alt="贴纸"
                    className="w-full h-full object-contain watercolor-blend"
                  />
                </button>
              )}
              {drink.photos.map((photo, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setActiveSlide(idx + 1)}
                  className={[
                    "w-11 h-11 rounded-md border overflow-hidden transition-all cursor-pointer",
                    activeSlide === idx + 1
                      ? "border-[#b93829] ring-1 ring-[#b93829]"
                      : "border-[#2b2119]/20 opacity-75",
                  ].join(" ")}
                >
                  <img
                    src={photo}
                    alt={`实拍 ${idx + 1}`}
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* 标题、评分印章与红字价格 */}
        <div className="relative z-10 mt-4 text-center">
          <h2 className="font-typewriter text-lg font-bold text-[#2b2119]">
            {drink.name}
          </h2>
          <div className="mt-2 flex items-center justify-center flex-wrap gap-2">
            <RatingStampBadge stamp={drink.ratingStamp} />
            {drink.price !== undefined && drink.price !== null && (
              <span className="font-typewriter text-sm font-bold text-[#b93829]">
                ¥{drink.price}
              </span>
            )}
            {drink.sweetness && (
              <span className="font-typewriter text-[11px] text-[#6d5b4c] border border-[#2b2119]/15 px-2 py-0.5 rounded-full">
                {drink.sweetness}
              </span>
            )}
          </div>
          {drink.tastingNote && (
            <p className="mt-3 text-[13px] leading-relaxed text-[#4b3b2e] italic px-2">
              “{drink.tastingNote}”
            </p>
          )}
        </div>

        {drink.tags.length > 0 && (
          <div className="relative z-10 mt-3 flex flex-wrap justify-center gap-1.5">
            {drink.tags.map((tag) => (
              <span
                key={tag}
                className="font-typewriter text-[10px] px-2 py-0.5 rounded-full bg-[#2b2119]/7 text-[#5d4b3c]"
              >
                #{tag}
              </span>
            ))}
          </div>
        )}

        <div className="relative z-10 my-4 paper-rule" />

        {/* 场景专属档案卡片 */}
        <div className="relative z-10 space-y-2.5 text-xs">
          {drink.source === "cafe" && drink.storeName && (
            <div className="rounded-lg border border-[#2b2119]/18 bg-[#faf1e2]/80 p-3 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 font-typewriter font-bold text-[#2b2119]">
                  <Store className="w-3.5 h-3.5 text-[#8d5524] shrink-0" />
                  <button
                    type="button"
                    onClick={() => {
                      onJumpToStore(drink.storeName!);
                      onClose();
                    }}
                    className="truncate underline decoration-dashed underline-offset-4 hover:text-[#b93829] cursor-pointer"
                  >
                    {drink.storeName}
                  </button>
                </div>
                {drink.cityArea && (
                  <p className="mt-0.5 text-[11px] text-[#7c6a5a] pl-5">
                    {drink.cityArea}
                  </p>
                )}
              </div>
              <a
                href={buildStoreMapUrl(drink.storeName, drink.cityArea)}
                target="_blank"
                rel="noopener noreferrer"
                className="shrink-0 inline-flex items-center gap-1 rounded-full border border-[#3b5875]/40 bg-[#3b5875]/8 px-2.5 py-1 text-[11px] font-typewriter text-[#3b5875] hover:bg-[#3b5875] hover:text-white transition-colors"
              >
                <MapPin className="w-3 h-3" />
                地图搜店
              </a>
            </div>
          )}

          {drink.source === "homemade" &&
            (drink.brewMethod || drink.beanName || drink.brewParams) && (
              <div className="rounded-lg border border-[#4c6444]/25 bg-[#faf1e2]/80 p-3 space-y-1.5">
                <div className="flex items-center gap-1.5 font-typewriter font-bold text-[#3f5538]">
                  <Coffee className="w-3.5 h-3.5" />
                  <span>自制手冲 / 萃取参数</span>
                </div>
                {drink.beanName && (
                  <p className="flex items-center gap-1.5 text-[#4a3a2d]">
                    <Bean className="w-3.5 h-3.5 text-[#8d5524]" />
                    <span>豆子：{drink.beanName}</span>
                  </p>
                )}
                {drink.brewMethod && (
                  <p className="text-[#5e4c3e]">冲煮方式：{drink.brewMethod}</p>
                )}
                {drink.brewParams &&
                  Object.values(drink.brewParams).some(Boolean) && (
                    <div className="pt-1 flex flex-wrap gap-1.5 font-typewriter text-[10px]">
                      {drink.brewParams.dose && (
                        <span className="rounded border border-[#2b2119]/15 px-1.5 py-0.5 bg-[#f6ead6]">
                          粉 {drink.brewParams.dose}
                        </span>
                      )}
                      {drink.brewParams.water && (
                        <span className="rounded border border-[#2b2119]/15 px-1.5 py-0.5 bg-[#f6ead6]">
                          水 {drink.brewParams.water}
                        </span>
                      )}
                      {drink.brewParams.grind && (
                        <span className="rounded border border-[#2b2119]/15 px-1.5 py-0.5 bg-[#f6ead6]">
                          研磨 {drink.brewParams.grind}
                        </span>
                      )}
                      {drink.brewParams.tempC && (
                        <span className="rounded border border-[#2b2119]/15 px-1.5 py-0.5 bg-[#f6ead6]">
                          水温 {drink.brewParams.tempC}
                        </span>
                      )}
                      {drink.brewParams.time && (
                        <span className="rounded border border-[#2b2119]/15 px-1.5 py-0.5 bg-[#f6ead6]">
                          时长 {drink.brewParams.time}
                        </span>
                      )}
                    </div>
                  )}
              </div>
            )}

          {drink.recipeNotes && (
            <div className="rounded-lg border border-[#2b2119]/15 bg-[#faf1e2]/70 p-3">
              <p className="font-typewriter text-[11px] font-bold text-[#6e5c4d] mb-1">
                配料 / 做法备注
              </p>
              <p className="text-[#453528] leading-relaxed whitespace-pre-wrap">
                {drink.recipeNotes}
              </p>
            </div>
          )}

          <div className="flex items-center justify-between text-[11px] font-typewriter text-[#8c7866] pt-1">
            <span>{formattedDate}</span>
            <span className="inline-flex items-center gap-1">
              {drink.visibility === "circle" && sharedCircleNames.length > 0 ? (
                <>
                  <Users className="w-3 h-3 text-[#4c6444]" />
                  <span>{sharedCircleNames.join(" · ")}</span>
                </>
              ) : (
                <>
                  <Lock className="w-3 h-3" />
                  <span>仅自己可见</span>
                </>
              )}
            </span>
          </div>
        </div>

        {/* 圈子互动区 */}
        {(drink.visibility === "circle" ||
          drink.comments.length > 0 ||
          drink.cheersCount > 0) && (
          <div className="relative z-10 mt-4 pt-3 paper-rule">
            <div className="flex items-center justify-between mb-2.5">
              <span className="font-typewriter text-[11px] text-[#6e5c4d]">
                {drink.authorEmoji || "☕"} {drink.authorName || "饮品收藏家"}
              </span>
              <button
                type="button"
                onClick={() => onToggleCheers(drink.id)}
                className={[
                  "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-typewriter transition-colors cursor-pointer",
                  drink.cheeredByMe
                    ? "border-[#b93829] bg-[#b93829]/12 text-[#b93829]"
                    : "border-[#2b2119]/25 text-[#5c4a3c] hover:border-[#b93829]",
                ].join(" ")}
              >
                <Heart
                  className={["w-3.5 h-3.5", drink.cheeredByMe ? "fill-current" : ""].join(" ")}
                />
                <span>干杯 {drink.cheersCount > 0 ? drink.cheersCount : ""}</span>
              </button>
            </div>

            {drink.comments.length > 0 && (
              <div className="space-y-2 mb-3">
                {drink.comments.map((cm) => (
                  <div
                    key={cm.id}
                    className="rounded-md bg-[#efe0c8]/60 px-2.5 py-1.5 text-xs"
                  >
                    <span className="font-typewriter font-bold text-[#3f3024] mr-1.5">
                      {cm.authorEmoji || "☕"} {cm.authorName}
                    </span>
                    <span className="text-[#4a3a2d]">{cm.content}</span>
                  </div>
                ))}
              </div>
            )}

            <form onSubmit={handleSubmitComment} className="flex items-center gap-2">
              <input
                type="text"
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="留一句试喝感想或问配方..."
                className="flex-1 rounded-full border border-[#2b2119]/25 bg-[#fdf8ee] px-3 py-1.5 text-xs text-[#2b2119] placeholder:text-[#9c8876] focus:outline-none focus:border-[#2b2119]"
              />
              <button
                type="submit"
                disabled={!commentText.trim()}
                className="w-8 h-8 rounded-full bg-[#2b2119] text-[#f6ead6] flex items-center justify-center disabled:opacity-35 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}

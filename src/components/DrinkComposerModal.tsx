"use client";

import { useMemo, useRef, useState } from "react";
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Coffee,
  ImagePlus,
  Lock,
  Paintbrush,
  Plus,
  Scissors,
  Sparkles,
  Store,
  Users,
  X,
} from "lucide-react";
import {
  BeanItem,
  BREW_METHODS,
  BrewParams,
  Circle,
  DrinkEntry,
  DrinkRatingStamp,
  DrinkSource,
  DrinkTemp,
  PRESET_CATEGORIES,
  QUICK_FLAVOR_TAGS,
  RATING_STAMPS,
  StickerMode,
  SWEETNESS_OPTIONS,
} from "@/types/drink";
import { compressImageFile } from "@/lib/image-utils";

export interface DrinkFormValues {
  source: DrinkSource;
  category: string;
  name: string;
  temp: DrinkTemp;
  ratingStamp: DrinkRatingStamp;
  tastingNote: string;
  photos: string[];
  sweetness?: string;
  price?: number;
  tags: string[];
  recipeNotes?: string;
  brewMethod?: string;
  beanId?: string;
  beanName?: string;
  brewParams?: BrewParams;
  storeName?: string;
  cityArea?: string;
  visibility: "private" | "circle";
  circleIds: string[];
  drankAt: string;
  stickerMode: StickerMode;
}

interface DrinkComposerModalProps {
  initialDrink?: DrinkEntry | null;
  beans: BeanItem[];
  circles: Circle[];
  existingStores: { storeName: string; cityArea?: string }[];
  customCategories: string[];
  onAddCustomCategory: (cat: string) => void;
  onOpenBeanLibrary: () => void;
  onClose: () => void;
  onSave: (values: DrinkFormValues) => Promise<void>;
}

function toLocalDatetimeInput(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export function DrinkComposerModal({
  initialDrink,
  beans,
  circles,
  existingStores,
  customCategories,
  onAddCustomCategory,
  onOpenBeanLibrary,
  onClose,
  onSave,
}: DrinkComposerModalProps) {
  const [source, setSource] = useState<DrinkSource>(
    initialDrink?.source || "homemade"
  );
  const [category, setCategory] = useState<string>(
    initialDrink?.category || "coffee"
  );
  const [customCatInput, setCustomCatInput] = useState("");
  const [addingCat, setAddingCat] = useState(false);

  const [name, setName] = useState(initialDrink?.name || "");
  const [temp, setTemp] = useState<DrinkTemp>(initialDrink?.temp || "iced");
  const [ratingStamp, setRatingStamp] = useState<DrinkRatingStamp>(
    initialDrink?.ratingStamp || "like"
  );
  const [tastingNote, setTastingNote] = useState(
    initialDrink?.tastingNote || ""
  );
  const [photos, setPhotos] = useState<string[]>(initialDrink?.photos || []);
  const [uploadingPhotos, setUploadingPhotos] = useState(false);
  const [stickerMode, setStickerMode] = useState<StickerMode>(
    initialDrink?.stickerMode || "watercolor_filter"
  );

  const [storeName, setStoreName] = useState(initialDrink?.storeName || "");
  const [cityArea, setCityArea] = useState(initialDrink?.cityArea || "");

  const [showMore, setShowMore] = useState(Boolean(initialDrink));
  const [priceStr, setPriceStr] = useState(
    initialDrink?.price !== undefined ? String(initialDrink.price) : ""
  );
  const [sweetness, setSweetness] = useState(initialDrink?.sweetness || "");
  const [tags, setTags] = useState<string[]>(initialDrink?.tags || []);
  const [recipeNotes, setRecipeNotes] = useState(
    initialDrink?.recipeNotes || ""
  );

  const [brewMethod, setBrewMethod] = useState(initialDrink?.brewMethod || "");
  const [beanId, setBeanId] = useState(initialDrink?.beanId || "");
  const [beanName, setBeanName] = useState(initialDrink?.beanName || "");
  const [brewParams, setBrewParams] = useState<BrewParams>(
    initialDrink?.brewParams || {}
  );

  const [visibility, setVisibility] = useState<"private" | "circle">(
    initialDrink?.visibility || "private"
  );
  const [circleIds, setCircleIds] = useState<string[]>(
    initialDrink?.circleIds || []
  );
  const [drankAtLocal, setDrankAtLocal] = useState(
    toLocalDatetimeInput(initialDrink?.drankAt || new Date().toISOString())
  );

  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activeBeans = useMemo(
    () => beans.filter((b) => b.status === "active"),
    [beans]
  );

  const storeSuggestions = useMemo(() => {
    const q = storeName.trim().toLowerCase();
    if (!q) return existingStores.slice(0, 5);
    return existingStores
      .filter((s) => s.storeName.toLowerCase().includes(q))
      .slice(0, 5);
  }, [existingStores, storeName]);

  const allCategoryOptions = useMemo(
    () => [
      ...PRESET_CATEGORIES.map((c) => ({ id: c.id as string, label: c.label })),
      ...customCategories.map((c) => ({ id: c, label: c })),
    ],
    [customCategories]
  );

  const handlePhotoFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const remaining = 4 - photos.length;
    if (remaining <= 0) return;
    const selected = Array.from(fileList).slice(0, remaining);
    setUploadingPhotos(true);
    try {
      const compressed: string[] = [];
      for (const f of selected) {
        const res = await compressImageFile(f, 768, 0.78);
        compressed.push(res.dataUrl);
      }
      setPhotos((prev) => [...prev, ...compressed].slice(0, 4));
    } finally {
      setUploadingPhotos(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const toggleTag = (tag: string) => {
    setTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const toggleCircle = (cid: string) => {
    setCircleIds((prev) => {
      const next = prev.includes(cid)
        ? prev.filter((id) => id !== cid)
        : [...prev, cid];
      setVisibility(next.length > 0 ? "circle" : "private");
      return next;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || saving) return;

    setSaving(true);
    try {
      const parsedPrice =
        priceStr.trim() !== "" && !Number.isNaN(Number(priceStr))
          ? Number(priceStr)
          : undefined;

      const hasBrewParams = Object.values(brewParams).some((v) =>
        Boolean(v?.trim())
      );

      await onSave({
        source,
        category,
        name: name.trim(),
        temp,
        ratingStamp,
        tastingNote: tastingNote.trim(),
        photos,
        sweetness: sweetness || undefined,
        price: parsedPrice,
        tags,
        recipeNotes: recipeNotes.trim() || undefined,
        brewMethod:
          source === "homemade" && category === "coffee"
            ? brewMethod || undefined
            : undefined,
        beanId:
          source === "homemade" && category === "coffee"
            ? beanId || undefined
            : undefined,
        beanName:
          source === "homemade" && category === "coffee"
            ? beanName.trim() || undefined
            : undefined,
        brewParams:
          source === "homemade" && category === "coffee" && hasBrewParams
            ? brewParams
            : undefined,
        storeName: source === "cafe" ? storeName.trim() || undefined : undefined,
        cityArea: source === "cafe" ? cityArea.trim() || undefined : undefined,
        visibility:
          visibility === "circle" && circleIds.length > 0 ? "circle" : "private",
        circleIds: visibility === "circle" ? circleIds : [],
        drankAt: new Date(drankAtLocal).toISOString(),
        stickerMode: photos.length > 0 ? stickerMode : "photo_only",
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#231912]/55 backdrop-blur-[2px] p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="paper-sheet paper-menu-frame relative w-full sm:max-w-[450px] max-h-[93dvh] overflow-y-auto rounded-t-[24px] sm:rounded-[24px] px-5 pt-4 pb-8"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 标题栏 */}
        <div className="relative z-10 flex items-center justify-between mb-3.5">
          <div>
            <p className="font-typewriter text-[10px] tracking-[0.18em] text-[#8d7967] uppercase">
              {initialDrink ? "EDIT PAPER ENTRY" : "QUICK CHECK-IN · 10S"}
            </p>
            <h2 className="font-typewriter text-base font-bold text-[#2b2119]">
              {initialDrink ? "修改这杯记录" : "记下这一杯"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full border border-[#2b2119]/20 text-[#544335] hover:bg-[#2b2119] hover:text-[#f6ead6] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="relative z-10 space-y-4">
          {/* 1. 自制/店里 + ICED/HOT 顶排快选 */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="grid grid-cols-2 rounded-lg border border-[#2b2119]/25 bg-[#efe0c8]/70 p-0.5 font-typewriter text-xs">
              <button
                type="button"
                onClick={() => setSource("homemade")}
                className={[
                  "rounded-md py-1.5 transition-all cursor-pointer",
                  source === "homemade"
                    ? "bg-[#4c6444] text-[#fdf7ed] font-bold"
                    : "text-[#635143]",
                ].join(" ")}
              >
                自制
              </button>
              <button
                type="button"
                onClick={() => setSource("cafe")}
                className={[
                  "rounded-md py-1.5 transition-all cursor-pointer",
                  source === "cafe"
                    ? "bg-[#8d5524] text-[#fdf7ed] font-bold"
                    : "text-[#635143]",
                ].join(" ")}
              >
                店里
              </button>
            </div>

            <div className="grid grid-cols-2 rounded-lg border border-[#2b2119]/25 bg-[#efe0c8]/70 p-0.5 font-typewriter text-xs">
              <button
                type="button"
                onClick={() => setTemp("iced")}
                className={[
                  "rounded-md py-1.5 transition-all cursor-pointer",
                  temp === "iced"
                    ? "bg-[#3b5875] text-[#fdf7ed] font-bold"
                    : "text-[#635143]",
                ].join(" ")}
              >
                ICED 冰
              </button>
              <button
                type="button"
                onClick={() => setTemp("hot")}
                className={[
                  "rounded-md py-1.5 transition-all cursor-pointer",
                  temp === "hot"
                    ? "bg-[#b93829] text-[#fdf7ed] font-bold"
                    : "text-[#635143]",
                ].join(" ")}
              >
                HOT 热
              </button>
            </div>
          </div>

          {/* 2. 拍照 / 传图（最多 4 张 + 实拍抠图贴纸 / AI 水彩重绘 / 拍立得原图 三选一） */}
          <div className="rounded-xl border border-dashed border-[#2b2119]/30 bg-[#faf1e2]/75 p-3 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-typewriter text-xs font-bold text-[#3f3024] inline-flex items-center gap-1.5">
                <Camera className="w-3.5 h-3.5 text-[#b93829]" />
                拍饮品图（{photos.length}/4 · 仅按实图生成，不乱匹配预设）
              </span>
            </div>

            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
              {photos.map((photo, idx) => (
                <div
                  key={idx}
                  className="relative shrink-0 w-16 h-16 rounded-lg border border-[#2b2119]/20 overflow-hidden bg-white"
                >
                  <img
                    src={photo}
                    alt={`上传图 ${idx + 1}`}
                    className="w-full h-full object-cover"
                  />
                  {idx === 0 && (
                    <span className="absolute bottom-0 inset-x-0 bg-[#2b2119]/75 text-[9px] text-center font-typewriter text-[#f6ead6]">
                      主图
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      setPhotos((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-[#2b2119]/80 text-white flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-2.5 h-2.5" />
                  </button>
                </div>
              ))}

              {photos.length < 4 && (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploadingPhotos}
                  className="shrink-0 w-16 h-16 rounded-lg border border-dashed border-[#2b2119]/35 bg-[#f6ead6]/80 flex flex-col items-center justify-center gap-0.5 text-[#6e5c4d] hover:border-[#2b2119] hover:text-[#2b2119] transition-colors cursor-pointer"
                >
                  <ImagePlus className="w-4 h-4" />
                  <span className="text-[9px] font-typewriter">
                    {uploadingPhotos ? "处理中" : "拍照/选图"}
                  </span>
                </button>
              )}
            </div>

            {photos.length > 0 && (
              <div className="pt-1 grid grid-cols-2 gap-1.5 font-typewriter">
                <button
                  type="button"
                  onClick={() => setStickerMode("watercolor_filter")}
                  className={[
                    "rounded-lg border px-2.5 py-1.5 text-left transition-all cursor-pointer",
                    stickerMode === "watercolor_filter"
                      ? "border-[#b93829] bg-[#b93829] text-[#fdf7ed]"
                      : "border-[#2b2119]/20 bg-[#fdf8ee] text-[#5e4c3e]",
                  ].join(" ")}
                >
                  <div className="flex items-center gap-1 text-[11px] font-bold">
                    <Paintbrush className="w-3 h-3 shrink-0" />
                    <span>水彩质感贴纸</span>
                  </div>
                  <p className="text-[9px] opacity-85 mt-0.5">¥0 免Key · 抠图+水彩笔触</p>
                </button>

                <button
                  type="button"
                  onClick={() => setStickerMode("cutout")}
                  className={[
                    "rounded-lg border px-2.5 py-1.5 text-left transition-all cursor-pointer",
                    stickerMode === "cutout"
                      ? "border-[#2b2119] bg-[#2b2119] text-[#f6ead6]"
                      : "border-[#2b2119]/20 bg-[#fdf8ee] text-[#5e4c3e]",
                  ].join(" ")}
                >
                  <div className="flex items-center gap-1 text-[11px] font-bold">
                    <Scissors className="w-3 h-3 shrink-0" />
                    <span>实拍抠图贴纸</span>
                  </div>
                  <p className="text-[9px] opacity-85 mt-0.5">¥0 免Key · 原汁原味去背景</p>
                </button>

                <button
                  type="button"
                  onClick={() => setStickerMode("watercolor")}
                  className={[
                    "rounded-lg border px-2.5 py-1.5 text-left transition-all cursor-pointer",
                    stickerMode === "watercolor"
                      ? "border-[#8d5524] bg-[#8d5524] text-[#fdf7ed]"
                      : "border-[#2b2119]/20 bg-[#fdf8ee] text-[#5e4c3e]",
                  ].join(" ")}
                >
                  <div className="flex items-center gap-1 text-[11px] font-bold">
                    <Sparkles className="w-3 h-3 shrink-0" />
                    <span>AI 深度重绘</span>
                  </div>
                  <p className="text-[9px] opacity-85 mt-0.5">需配 Key · 百炼/硅基/Gemini</p>
                </button>

                <button
                  type="button"
                  onClick={() => setStickerMode("photo_only")}
                  className={[
                    "rounded-lg border px-2.5 py-1.5 text-left transition-all cursor-pointer",
                    stickerMode === "photo_only"
                      ? "border-[#4c6444] bg-[#4c6444] text-white"
                      : "border-[#2b2119]/20 bg-[#fdf8ee] text-[#5e4c3e]",
                  ].join(" ")}
                >
                  <div className="flex items-center gap-1 text-[11px] font-bold">
                    <Camera className="w-3 h-3 shrink-0" />
                    <span>拍立得原图</span>
                  </div>
                  <p className="text-[9px] opacity-85 mt-0.5">保留完整背景与相框</p>
                </button>
              </div>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => handlePhotoFiles(e.target.files)}
            />
          </div>

          {/* 3. 品类选择 */}
          <div className="flex items-center gap-1.5 flex-wrap">
            {allCategoryOptions.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                className={[
                  "font-typewriter text-[11px] px-2.5 py-1 rounded-full border transition-colors cursor-pointer",
                  category === cat.id
                    ? "border-[#2b2119] bg-[#2b2119] text-[#f6ead6]"
                    : "border-[#2b2119]/20 bg-[#faf1e2]/60 text-[#665446]",
                ].join(" ")}
              >
                {cat.label}
              </button>
            ))}
            {addingCat ? (
              <div className="inline-flex items-center gap-1">
                <input
                  type="text"
                  value={customCatInput}
                  onChange={(e) => setCustomCatInput(e.target.value)}
                  placeholder="如: 抹茶/精酿"
                  className="w-24 rounded-full border border-[#2b2119]/40 bg-[#fdf8ee] px-2.5 py-0.5 text-[11px] focus:outline-none"
                  autoFocus
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      if (customCatInput.trim()) {
                        onAddCustomCategory(customCatInput.trim());
                        setCategory(customCatInput.trim());
                        setCustomCatInput("");
                        setAddingCat(false);
                      }
                    }
                  }}
                />
                <button
                  type="button"
                  onClick={() => {
                    if (customCatInput.trim()) {
                      onAddCustomCategory(customCatInput.trim());
                      setCategory(customCatInput.trim());
                    }
                    setCustomCatInput("");
                    setAddingCat(false);
                  }}
                  className="text-[11px] font-typewriter text-[#b93829] cursor-pointer"
                >
                  确定
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setAddingCat(true)}
                className="inline-flex items-center gap-0.5 font-typewriter text-[11px] px-2 py-1 rounded-full border border-dashed border-[#2b2119]/30 text-[#7d6a59] hover:text-[#2b2119] cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                自定义
              </button>
            )}
          </div>

          {/* 4. 饮品名 + （店里时顺手填店名） */}
          <div className="space-y-2.5">
            <div>
              <label className="block font-typewriter text-[11px] text-[#6e5c4d] mb-1">
                饮品名称 *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="例如：海盐奶油冷萃 / 抹茶燕麦拿铁 / 冰柠檬红茶"
                className="w-full rounded-lg border border-[#2b2119]/25 bg-[#fdf8ee] px-3 py-2 text-sm font-typewriter text-[#2b2119] placeholder:text-[#a69280] focus:outline-none focus:border-[#2b2119]"
              />
            </div>

            {source === "cafe" && (
              <div>
                <label className="block font-typewriter text-[11px] text-[#6e5c4d] mb-1">
                  哪家店（自动联想去过的店）
                </label>
                <div className="relative">
                  <Store className="w-3.5 h-3.5 text-[#8d5524] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={storeName}
                    onChange={(e) => setStoreName(e.target.value)}
                    placeholder="输入店名，如 M Stand / 街角小咖啡馆"
                    className="w-full rounded-lg border border-[#2b2119]/25 bg-[#fdf8ee] pl-8 pr-3 py-2 text-xs font-typewriter text-[#2b2119] placeholder:text-[#a69280] focus:outline-none focus:border-[#2b2119]"
                  />
                </div>
                {storeSuggestions.length > 0 && (
                  <div className="mt-1.5 flex items-center gap-1.5 flex-wrap">
                    {storeSuggestions.map((s) => (
                      <button
                        key={s.storeName}
                        type="button"
                        onClick={() => {
                          setStoreName(s.storeName);
                          if (s.cityArea && !cityArea) setCityArea(s.cityArea);
                        }}
                        className="text-[10px] font-typewriter px-2 py-0.5 rounded bg-[#efe0c8] text-[#5e4c3e] hover:bg-[#2b2119] hover:text-[#f6ead6] transition-colors cursor-pointer"
                      >
                        {s.storeName}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 5. 4 档手账态度印章 */}
          <div>
            <label className="block font-typewriter text-[11px] text-[#6e5c4d] mb-1.5">
              盖一枚手账印章
            </label>
            <div className="grid grid-cols-4 gap-2">
              {(["must_again", "like", "okay", "avoid"] as DrinkRatingStamp[]).map(
                (stamp) => {
                  const active = ratingStamp === stamp;
                  return (
                    <button
                      key={stamp}
                      type="button"
                      onClick={() => setRatingStamp(stamp)}
                      className={[
                        "rounded-md border py-2 text-center font-typewriter text-xs transition-all cursor-pointer",
                        active
                          ? stamp === "must_again"
                            ? "border-[#b93829] bg-[#b93829] text-[#fdf7ed] font-bold -rotate-1"
                            : "border-[#2b2119] bg-[#2b2119] text-[#f6ead6] font-bold"
                          : "border-[#2b2119]/20 bg-[#faf1e2]/70 text-[#5f4d3f]",
                      ].join(" ")}
                    >
                      {RATING_STAMPS[stamp].label}
                    </button>
                  );
                }
              )}
            </div>
          </div>

          {/* 6. 一句话风味短评 */}
          <div>
            <label className="block font-typewriter text-[11px] text-[#6e5c4d] mb-1">
              一句话风味短评（印在纸质菜单下方）
            </label>
            <input
              type="text"
              value={tastingNote}
              onChange={(e) => setTastingNote(e.target.value)}
              placeholder="比如：白桃清香配微酸尾韵，冰块融化一点更好喝"
              className="w-full rounded-lg border border-[#2b2119]/25 bg-[#fdf8ee] px-3 py-2 text-xs text-[#2b2119] placeholder:text-[#a69280] focus:outline-none focus:border-[#2b2119]"
            />
          </div>

          {/* 7. 可选展开「更多细节」 */}
          <div className="pt-1">
            <button
              type="button"
              onClick={() => setShowMore((v) => !v)}
              className="w-full flex items-center justify-between rounded-lg border border-dashed border-[#2b2119]/30 bg-[#efe0c8]/55 px-3 py-2 text-xs font-typewriter text-[#544335] hover:border-[#2b2119]/60 cursor-pointer"
            >
              <span>
                更多细节（价格、甜度、风味标签
                {source === "homemade" && category === "coffee"
                  ? "、豆单与冲煮参数"
                  : source === "cafe"
                  ? "、商圈"
                  : "、配方"}
                、圈子分享）
              </span>
              {showMore ? (
                <ChevronUp className="w-4 h-4 shrink-0" />
              ) : (
                <ChevronDown className="w-4 h-4 shrink-0" />
              )}
            </button>

            {showMore && (
              <div className="mt-3 space-y-3.5 rounded-xl border border-[#2b2119]/15 bg-[#faf1e2]/75 p-3.5">
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block font-typewriter text-[11px] text-[#6e5c4d] mb-1">
                      价格 / 成本 (¥)
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      min="0"
                      value={priceStr}
                      onChange={(e) => setPriceStr(e.target.value)}
                      placeholder="如 32"
                      className="w-full rounded-md border border-[#2b2119]/20 bg-[#fdf8ee] px-2.5 py-1.5 text-xs font-typewriter focus:outline-none focus:border-[#2b2119]"
                    />
                  </div>
                  <div>
                    <label className="block font-typewriter text-[11px] text-[#6e5c4d] mb-1">
                      甜度
                    </label>
                    <select
                      value={sweetness}
                      onChange={(e) => setSweetness(e.target.value)}
                      className="w-full rounded-md border border-[#2b2119]/20 bg-[#fdf8ee] px-2.5 py-1.5 text-xs font-typewriter focus:outline-none focus:border-[#2b2119]"
                    >
                      <option value="">不填</option>
                      {SWEETNESS_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {source === "cafe" && (
                  <div>
                    <label className="block font-typewriter text-[11px] text-[#6e5c4d] mb-1">
                      城市 / 商圈（选填）
                    </label>
                    <input
                      type="text"
                      value={cityArea}
                      onChange={(e) => setCityArea(e.target.value)}
                      placeholder="如：上海 · 安福路 / 北京 · 三里屯"
                      className="w-full rounded-md border border-[#2b2119]/20 bg-[#fdf8ee] px-2.5 py-1.5 text-xs focus:outline-none focus:border-[#2b2119]"
                    />
                  </div>
                )}

                {source === "homemade" && category === "coffee" && (
                  <div className="rounded-lg border border-[#4c6444]/25 bg-[#f6ead6]/80 p-3 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1 font-typewriter text-[11px] font-bold text-[#3f5538]">
                        <Coffee className="w-3.5 h-3.5" />
                        自制咖啡 · 豆单与冲煮
                      </span>
                      <button
                        type="button"
                        onClick={onOpenBeanLibrary}
                        className="text-[10px] font-typewriter text-[#b93829] underline cursor-pointer"
                      >
                        管理我的豆单
                      </button>
                    </div>

                    {activeBeans.length > 0 && (
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {activeBeans.map((b) => (
                          <button
                            key={b.id}
                            type="button"
                            onClick={() => {
                              setBeanId(b.id);
                              setBeanName(b.name);
                            }}
                            className={[
                              "text-[10px] font-typewriter px-2 py-0.5 rounded border cursor-pointer",
                              beanId === b.id
                                ? "border-[#4c6444] bg-[#4c6444] text-white"
                                : "border-[#4c6444]/35 text-[#3f5538] bg-white/50",
                            ].join(" ")}
                          >
                            {b.name}
                          </button>
                        ))}
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={beanName}
                        onChange={(e) => {
                          setBeanName(e.target.value);
                          setBeanId("");
                        }}
                        placeholder="咖啡豆名称"
                        className="rounded-md border border-[#2b2119]/20 bg-[#fdf8ee] px-2.5 py-1.5 text-xs focus:outline-none"
                      />
                      <select
                        value={brewMethod}
                        onChange={(e) => setBrewMethod(e.target.value)}
                        className="rounded-md border border-[#2b2119]/20 bg-[#fdf8ee] px-2 py-1.5 text-xs focus:outline-none"
                      >
                        <option value="">选择冲煮方式</option>
                        {BREW_METHODS.map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="grid grid-cols-3 gap-1.5">
                      <input
                        type="text"
                        value={brewParams.dose || ""}
                        onChange={(e) =>
                          setBrewParams((p) => ({ ...p, dose: e.target.value }))
                        }
                        placeholder="粉重 15g"
                        className="rounded border border-[#2b2119]/15 bg-[#fdf8ee] px-2 py-1 text-[11px] font-typewriter focus:outline-none"
                      />
                      <input
                        type="text"
                        value={brewParams.water || ""}
                        onChange={(e) =>
                          setBrewParams((p) => ({ ...p, water: e.target.value }))
                        }
                        placeholder="水量 230ml"
                        className="rounded border border-[#2b2119]/15 bg-[#fdf8ee] px-2 py-1 text-[11px] font-typewriter focus:outline-none"
                      />
                      <input
                        type="text"
                        value={brewParams.tempC || ""}
                        onChange={(e) =>
                          setBrewParams((p) => ({ ...p, tempC: e.target.value }))
                        }
                        placeholder="水温 92°C"
                        className="rounded border border-[#2b2119]/15 bg-[#fdf8ee] px-2 py-1 text-[11px] font-typewriter focus:outline-none"
                      />
                      <input
                        type="text"
                        value={brewParams.grind || ""}
                        onChange={(e) =>
                          setBrewParams((p) => ({ ...p, grind: e.target.value }))
                        }
                        placeholder="研磨度"
                        className="rounded border border-[#2b2119]/15 bg-[#fdf8ee] px-2 py-1 text-[11px] font-typewriter focus:outline-none col-span-2"
                      />
                      <input
                        type="text"
                        value={brewParams.time || ""}
                        onChange={(e) =>
                          setBrewParams((p) => ({ ...p, time: e.target.value }))
                        }
                        placeholder="时长 2'10"
                        className="rounded border border-[#2b2119]/15 bg-[#fdf8ee] px-2 py-1 text-[11px] font-typewriter focus:outline-none"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className="block font-typewriter text-[11px] text-[#6e5c4d] mb-1.5">
                    风味与感受标签
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_FLAVOR_TAGS.map((tag) => {
                      const active = tags.includes(tag);
                      return (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => toggleTag(tag)}
                          className={[
                            "text-[10px] font-typewriter px-2 py-0.5 rounded-full border transition-colors cursor-pointer",
                            active
                              ? "border-[#b93829] bg-[#b93829]/12 text-[#b93829]"
                              : "border-[#2b2119]/18 text-[#6c5a4b]",
                          ].join(" ")}
                        >
                          #{tag}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="block font-typewriter text-[11px] text-[#6e5c4d] mb-1">
                    配料 / 做法备注
                  </label>
                  <textarea
                    rows={2}
                    value={recipeNotes}
                    onChange={(e) => setRecipeNotes(e.target.value)}
                    placeholder="记下自制比例、用的牛奶/糖浆品牌，或点单定制备注..."
                    className="w-full rounded-md border border-[#2b2119]/20 bg-[#fdf8ee] px-2.5 py-1.5 text-xs focus:outline-none focus:border-[#2b2119]"
                  />
                </div>

                <div>
                  <label className="block font-typewriter text-[11px] text-[#6e5c4d] mb-1">
                    饮用时间（可补录过往）
                  </label>
                  <input
                    type="datetime-local"
                    value={drankAtLocal}
                    onChange={(e) => setDrankAtLocal(e.target.value)}
                    className="w-full rounded-md border border-[#2b2119]/20 bg-[#fdf8ee] px-2.5 py-1.5 text-xs font-typewriter focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block font-typewriter text-[11px] text-[#6e5c4d] mb-1.5">
                    可见范围（默认仅自己可见）
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setVisibility("private");
                        setCircleIds([]);
                      }}
                      className={[
                        "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-typewriter cursor-pointer",
                        visibility === "private"
                          ? "border-[#2b2119] bg-[#2b2119] text-[#f6ead6]"
                          : "border-[#2b2119]/20 text-[#665446]",
                      ].join(" ")}
                    >
                      <Lock className="w-3 h-3" />
                      仅自己可见
                    </button>

                    {circles.map((circle) => {
                      const active =
                        visibility === "circle" && circleIds.includes(circle.id);
                      return (
                        <button
                          key={circle.id}
                          type="button"
                          onClick={() => toggleCircle(circle.id)}
                          className={[
                            "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-typewriter cursor-pointer",
                            active
                              ? "border-[#4c6444] bg-[#4c6444] text-white"
                              : "border-[#4c6444]/35 text-[#4c6444]",
                          ].join(" ")}
                        >
                          <Users className="w-3 h-3" />
                          同步到「{circle.name}」
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* 提交按钮 */}
          <button
            type="submit"
            disabled={!name.trim() || saving}
            className="w-full rounded-full border-2 border-[#2b2119] bg-[#2b2119] py-2.5 text-sm font-typewriter font-bold text-[#f6ead6] hover:bg-[#3f3024] transition-colors disabled:opacity-40 flex items-center justify-center gap-2 cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>
              {saving
                ? "正在贴上纸质菜单..."
                : initialDrink
                ? "保存修改"
                : photos.length > 0 && stickerMode === "watercolor_filter"
                ? "保存并生成水彩质感贴纸（免费）"
                : photos.length > 0 && stickerMode === "cutout"
                ? "保存并抠图生成贴纸（免费）"
                : photos.length > 0 && stickerMode === "watercolor"
                ? "保存并调用 AI 深度重绘"
                : "贴上我的纸质菜单"}
            </span>
          </button>
        </form>
      </div>
    </div>
  );
}

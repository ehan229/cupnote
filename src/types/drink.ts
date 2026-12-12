export type DrinkSource = "homemade" | "cafe";
export type DrinkTemp = "iced" | "hot";
export type DrinkRatingStamp = "must_again" | "like" | "okay" | "avoid";
export type DrinkVisibility = "private" | "circle";
export type IllustrationStatus = "idle" | "generating" | "ready" | "failed";
export type StickerMode =
  | "watercolor_filter"
  | "cutout"
  | "watercolor"
  | "photo_only";
export type AiProvider = "dashscope" | "siliconflow" | "gemini";

export interface BrewParams {
  dose?: string;
  water?: string;
  grind?: string;
  tempC?: string;
  time?: string;
}

export interface DrinkEntry {
  id: string;
  userId: string;
  authorName?: string;
  authorEmoji?: string;
  source: DrinkSource;
  category: string;
  name: string;
  temp: DrinkTemp;
  ratingStamp: DrinkRatingStamp;
  tastingNote: string;
  photos: string[];
  illustrationUrl?: string;
  stickerMode?: StickerMode;
  illustrationStatus: IllustrationStatus;
  sweetness?: string;
  price?: number;
  tags: string[];
  recipeNotes?: string;
  // 自制 + 咖啡轻量扩展
  brewMethod?: string;
  beanId?: string;
  beanName?: string;
  brewParams?: BrewParams;
  // 店里轻量聚合
  storeName?: string;
  cityArea?: string;
  // 隐私与圈子
  visibility: DrinkVisibility;
  circleIds: string[];
  cheersCount: number;
  cheeredByMe: boolean;
  comments: DrinkComment[];
  drankAt: string;
  createdAt: string;
}

export interface DrinkComment {
  id: string;
  drinkId: string;
  userId: string;
  authorName: string;
  authorEmoji?: string;
  content: string;
  createdAt: string;
}

export interface BeanItem {
  id: string;
  userId: string;
  name: string;
  roaster?: string;
  origin?: string;
  process?: string;
  roastLevel?: string;
  flavorNotes?: string;
  status: "active" | "finished";
  createdAt: string;
}

export interface CircleMember {
  id: string;
  displayName: string;
  avatarEmoji: string;
}

export interface Circle {
  id: string;
  name: string;
  description?: string;
  inviteCode: string;
  createdBy: string;
  members: CircleMember[];
  createdAt: string;
}

export interface UserProfile {
  id: string;
  email?: string;
  displayName: string;
  avatarEmoji: string;
  monthlyAiUsed: number;
  monthlyAiLimit: number;
  isDemo: boolean;
}

export const PRESET_CATEGORIES = [
  { id: "coffee", label: "咖啡", en: "COFFEE" },
  { id: "tea", label: "茶饮奶茶", en: "TEA & MILK" },
  { id: "special", label: "特调微醺", en: "SIGNATURE" },
  { id: "juice", label: "果汁气泡", en: "FIZZ & JUICE" },
  { id: "other", label: "其他饮品", en: "OTHER" },
] as const;

export const RATING_STAMPS: Record<
  DrinkRatingStamp,
  { label: string; en: string; tone: "red" | "amber" | "ink" | "muted" }
> = {
  must_again: { label: "必再喝", en: "MUST", tone: "red" },
  like: { label: "喜欢", en: "GOOD", tone: "amber" },
  okay: { label: "一般", en: "OKAY", tone: "ink" },
  avoid: { label: "避雷", en: "PASS", tone: "muted" },
};

export const BREW_METHODS = [
  "手冲 V60",
  "意式浓缩",
  "冷萃",
  "Dirty / 拿铁",
  "摩卡壶",
  "挂耳",
  "爱乐压",
  "法压壶",
  "浓缩液兑饮",
] as const;

export const SWEETNESS_OPTIONS = [
  "不额外加糖",
  "微糖",
  "半糖",
  "标准甜",
  "偏甜",
] as const;

export const QUICK_FLAVOR_TAGS = [
  "清爽果酸",
  "坚果可可",
  "奶香绵密",
  "花香茶感",
  "微苦回甘",
  "醇厚顺滑",
  "气泡爽口",
  "甜口治愈",
  "柑橘尾韵",
  "会回购",
] as const;

export const ROAST_LEVELS = ["浅烘", "中浅烘", "中烘", "中深烘", "深烘"] as const;
export const PROCESS_METHODS = ["水洗", "日晒", "蜜处理", "厌氧日晒", "特殊处理", "拼配"] as const;

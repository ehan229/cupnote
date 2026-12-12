import { getSupabaseBrowserClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { buildDemoSeedData } from "@/lib/presets";
import {
  applyWatercolorFilterToCutout,
  cutoutDrinkPhotoToSticker,
  dataUrlToBase64,
  isMobileBrowser,
  knockoutWhiteBgToTransparentPng,
  lightweightEdgeCutout,
} from "@/lib/image-utils";
import {
  AiProvider,
  BeanItem,
  Circle,
  DrinkComment,
  DrinkEntry,
  StickerMode,
  UserProfile,
} from "@/types/drink";

const DEMO_STORAGE_KEY = "cupnote_demo_state_v2";
const CUSTOM_KEY_STORAGE = "cupnote_custom_gemini_key";
const CUSTOM_PROVIDER_STORAGE = "cupnote_custom_ai_provider";
const CUSTOM_CATS_STORAGE = "cupnote_custom_categories";

export interface LocalDemoState {
  profile: UserProfile;
  drinks: DrinkEntry[];
  beans: BeanItem[];
  circles: Circle[];
}

export function getStoredCustomGeminiKey(): string {
  if (typeof window === "undefined") return "";
  return window.localStorage.getItem(CUSTOM_KEY_STORAGE) || "";
}

export function setStoredCustomGeminiKey(key: string): void {
  if (typeof window === "undefined") return;
  if (key.trim()) {
    window.localStorage.setItem(CUSTOM_KEY_STORAGE, key.trim());
  } else {
    window.localStorage.removeItem(CUSTOM_KEY_STORAGE);
  }
}

export function getStoredAiProvider(): AiProvider {
  if (typeof window === "undefined") return "dashscope";
  const raw = window.localStorage.getItem(CUSTOM_PROVIDER_STORAGE);
  if (raw === "dashscope" || raw === "siliconflow" || raw === "gemini") {
    return raw;
  }
  return "dashscope";
}

export function setStoredAiProvider(provider: AiProvider): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(CUSTOM_PROVIDER_STORAGE, provider);
}

export function getStoredCustomCategories(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(CUSTOM_CATS_STORAGE);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function addStoredCustomCategory(name: string): string[] {
  const clean = name.trim();
  const list = getStoredCustomCategories();
  if (!clean || list.includes(clean)) return list;
  const next = [...list, clean];
  if (typeof window !== "undefined") {
    window.localStorage.setItem(CUSTOM_CATS_STORAGE, JSON.stringify(next));
  }
  return next;
}

export function loadDemoState(): LocalDemoState {
  const defaultUserId = "demo-user";
  if (typeof window !== "undefined") {
    const raw = window.localStorage.getItem(DEMO_STORAGE_KEY);
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as LocalDemoState;
        // 自动修复上次意外中断残留的 generating 状态，防止刷新后一直卡在加载态
        if (Array.isArray(parsed.drinks)) {
          parsed.drinks = parsed.drinks.map((d) =>
            d.illustrationStatus === "generating"
              ? { ...d, illustrationStatus: d.illustrationUrl ? "ready" : "idle" }
              : d
          );
        }
        return parsed;
      } catch {
        // fall through to seed
      }
    }
  }
  const seed = buildDemoSeedData(defaultUserId);
  const state: LocalDemoState = {
    profile: {
      id: defaultUserId,
      displayName: "我（体验模式）",
      avatarEmoji: "☕",
      monthlyAiUsed: 0,
      monthlyAiLimit: 30,
      isDemo: true,
    },
    ...seed,
  };
  saveDemoState(state);
  return state;
}

export function saveDemoState(state: LocalDemoState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Handle quota exceeded gracefully (e.g., if user added many huge photos)
  }
}

export function resetDemoState(): LocalDemoState {
  if (typeof window !== "undefined") {
    window.localStorage.removeItem(DEMO_STORAGE_KEY);
  }
  return loadDemoState();
}

export function generateInviteCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "CUP";
  for (let i = 0; i < 4; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

/**
 * 严格基于用户实拍图生成专属饮品贴纸（绝不乱匹配已有预设图）：
 * - "cutout": 浏览器端本地 AI 抠图（免 Key，直接输出透明 PNG 贴纸）；若本地模型加载失败且配了 Gemini Key，则走云端精准抠图
 * - "watercolor": 调用 Gemini 严格根据实拍重绘水彩杯，再通过边缘泛洪去白底转真透明 PNG
 */
async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export async function requestDrinkSticker(params: {
  photoDataUrl: string;
  drinkName: string;
  temp: "iced" | "hot";
  category: string;
  mode: Exclude<StickerMode, "photo_only">;
  onProgress?: (stage: string, pct: number) => void;
}): Promise<{
  url?: string;
  status: "ready" | "failed";
  message?: string;
  monthlyUsed?: number;
}> {
  if (params.mode === "cutout" || params.mode === "watercolor_filter") {
    const applyFilter = params.mode === "watercolor_filter";
    const { base64, mimeType } = dataUrlToBase64(params.photoDataUrl);

    const finalizeCutout = async (rawCutoutPng: string) => {
      if (!applyFilter) return rawCutoutPng;
      params.onProgress?.("正在渲染日系手账水彩质感...", 88);
      return await applyWatercolorFilterToCutout(rawCutoutPng);
    };

    // 1. 优先走服务端本机苹果 Vision 抠图（服务端直接输出 440x440 裁剪好的轻量透明 PNG）
    try {
      params.onProgress?.(
        applyFilter ? "正在抠出主体并准备水彩上色..." : "正在识别杯子主体并抠图...",
        38
      );
      const localRes = await fetchWithTimeout(
        "/api/cutout",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ imageBase64: base64, mimeType }),
        },
        15000
      );
      if (localRes.ok) {
        const localJson = await localRes.json();
        if (localJson?.mode === "mac_vision" && localJson?.cutoutDataUrl) {
          const finalUrl = await finalizeCutout(localJson.cutoutDataUrl);
          params.onProgress?.("完成，正在贴上纸单...", 98);
          return { url: finalUrl, status: "ready" };
        }
      }
    } catch {
      // 部署在云端无 Mac 引擎时自动走下一步
    }

    // 2. 若已配置云端 Key，优先走服务端云端抠图
    const customApiKey = getStoredCustomGeminiKey();
    const provider = getStoredAiProvider();
    try {
      params.onProgress?.("尝试云端精准抠图...", 55);
      const res = await fetchWithTimeout(
        "/api/illustrate",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            imageBase64: base64,
            mimeType,
            drinkName: params.drinkName,
            temp: params.temp,
            category: params.category,
            style: "cutout",
            provider,
            customApiKey: customApiKey || undefined,
          }),
        },
        35000
      );
      const json = await res.json();
      if (json?.mode === "ai" && json?.illustrationDataUrl) {
        params.onProgress?.("正在生成透明贴纸...", 82);
        const cleanPng = await knockoutWhiteBgToTransparentPng(
          json.illustrationDataUrl
        );
        const finalUrl = await finalizeCutout(cleanPng);
        return {
          url: finalUrl,
          status: "ready",
          monthlyUsed: json.monthlyUsed,
        };
      }
    } catch {
      // fall through
    }

    // 3. 桌面端无服务端抠图时尝试浏览器 WASM；手机/云端环境直接走零依赖轻量边缘去背（~80ms、不崩不卡）
    if (!isMobileBrowser()) {
      try {
        const cutoutPng = await cutoutDrinkPhotoToSticker(
          params.photoDataUrl,
          params.onProgress,
          25000
        );
        const finalUrl = await finalizeCutout(cutoutPng);
        return { url: finalUrl, status: "ready" };
      } catch {
        // fall through to lightweight cutout
      }
    }

    try {
      params.onProgress?.("正在轻量智能去背...", 75);
      const lightCutout = await lightweightEdgeCutout(params.photoDataUrl, 440);
      const finalUrl = await finalizeCutout(lightCutout);
      return { url: finalUrl, status: "ready" };
    } catch {
      return {
        status: "failed",
        message: "处理图片失败，已安全为你保留实拍原图。",
      };
    }
  }

  // mode === "watercolor"（AI 深度实图重绘）
  const customApiKey = getStoredCustomGeminiKey();
  const provider = getStoredAiProvider();
  params.onProgress?.("正在调用 AI 按实拍重绘水彩杯...", 40);
  const { base64, mimeType } = dataUrlToBase64(params.photoDataUrl);

  try {
    const res = await fetchWithTimeout(
      "/api/illustrate",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageBase64: base64,
          mimeType,
          drinkName: params.drinkName,
          temp: params.temp,
          category: params.category,
          style: "watercolor",
          provider,
          customApiKey: customApiKey || undefined,
        }),
      },
      40000
    );

    const json = await res.json();
    if (json?.mode === "ai" && json?.illustrationDataUrl) {
      params.onProgress?.("正在去除背景融合纸面...", 88);
      const transparentPng = await knockoutWhiteBgToTransparentPng(
        json.illustrationDataUrl
      );
      return {
        url: transparentPng,
        status: "ready",
        monthlyUsed: json.monthlyUsed,
      };
    }

    return {
      status: "failed",
      message:
        json?.message ||
        "暂未配置 AI Key，已保留实拍原图（点开卡片可直接免费使用「水彩质感贴纸」）。",
    };
  } catch {
    return {
      status: "failed",
      message: "AI 水彩重绘请求超时或失败，已为你保留实拍原图，可稍后重试。",
    };
  }
}

/**
 * Supabase 云端数据同步助手（当用户已配置 Supabase 且登录时生效）
 */
export async function uploadDataUrlToSupabase(
  userId: string,
  dataUrl: string,
  folder: "photos" | "illustrations"
): Promise<string> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase || !dataUrl.startsWith("data:")) return dataUrl;

  try {
    const res = await fetch(dataUrl);
    const blob = await res.blob();
    const ext = blob.type.includes("png") ? "png" : "jpg";
    const filePath = `${userId}/${folder}/${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 8)}.${ext}`;

    const { error } = await supabase.storage
      .from("drink-media")
      .upload(filePath, blob, { contentType: blob.type, upsert: false });

    if (error) return dataUrl;

    const { data } = supabase.storage.from("drink-media").getPublicUrl(filePath);
    return data.publicUrl || dataUrl;
  } catch {
    return dataUrl;
  }
}

export async function fetchSupabaseWorkspace(): Promise<LocalDemoState | null> {
  if (!isSupabaseConfigured()) return null;
  const supabase = getSupabaseBrowserClient();
  if (!supabase) return null;

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const [{ data: profileRow }, { data: beansRows }, { data: circlesRows }, { data: drinksRows }] =
    await Promise.all([
      supabase.from("profiles").select("*").eq("id", user.id).single(),
      supabase
        .from("beans")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("circles")
        .select(
          "id, name, description, invite_code, created_by, created_at, circle_members(user_id, profiles(id, display_name, avatar_emoji))"
        )
        .order("created_at", { ascending: false }),
      supabase
        .from("drinks")
        .select(
          "*, profiles(display_name, avatar_emoji), drink_circles(circle_id), drink_cheers(user_id), drink_comments(id, user_id, content, created_at, profiles(display_name, avatar_emoji))"
        )
        .order("drank_at", { ascending: false }),
    ]);

  const currentMonth = new Date().toISOString().slice(0, 7);
  const profile: UserProfile = {
    id: user.id,
    email: user.email,
    displayName: profileRow?.display_name || user.email?.split("@")[0] || "饮品收藏家",
    avatarEmoji: profileRow?.avatar_emoji || "☕",
    monthlyAiUsed:
      profileRow?.monthly_ai_month === currentMonth ? profileRow.monthly_ai_used || 0 : 0,
    monthlyAiLimit: 30,
    isDemo: false,
  };

  const beans: BeanItem[] = (beansRows || []).map((b: Record<string, unknown>) => ({
    id: String(b.id),
    userId: String(b.user_id),
    name: String(b.name),
    roaster: (b.roaster as string) || undefined,
    origin: (b.origin as string) || undefined,
    process: (b.process as string) || undefined,
    roastLevel: (b.roast_level as string) || undefined,
    flavorNotes: (b.flavor_notes as string) || undefined,
    status: (b.status as "active" | "finished") || "active",
    createdAt: String(b.created_at),
  }));

  const circles: Circle[] = (circlesRows || []).map((c: Record<string, unknown>) => {
    const rawMembers = (c.circle_members as Array<Record<string, unknown>>) || [];
    return {
      id: String(c.id),
      name: String(c.name),
      description: (c.description as string) || undefined,
      inviteCode: String(c.invite_code),
      createdBy: String(c.created_by),
      createdAt: String(c.created_at),
      members: rawMembers.map((m) => {
        const p = (m.profiles as Record<string, unknown>) || {};
        return {
          id: String(m.user_id),
          displayName: String(p.display_name || "圈友"),
          avatarEmoji: String(p.avatar_emoji || "☕"),
        };
      }),
    };
  });

  const drinks: DrinkEntry[] = (drinksRows || []).map((d: Record<string, unknown>) => {
    const author = (d.profiles as Record<string, unknown>) || {};
    const cheers = (d.drink_cheers as Array<{ user_id: string }>) || [];
    const dCircles = (d.drink_circles as Array<{ circle_id: string }>) || [];
    const rawComments = (d.drink_comments as Array<Record<string, unknown>>) || [];
    const comments: DrinkComment[] = rawComments.map((cm) => {
      const cp = (cm.profiles as Record<string, unknown>) || {};
      return {
        id: String(cm.id),
        drinkId: String(d.id),
        userId: String(cm.user_id),
        authorName: String(cp.display_name || "圈友"),
        authorEmoji: String(cp.avatar_emoji || "☕"),
        content: String(cm.content),
        createdAt: String(cm.created_at),
      };
    });

    return {
      id: String(d.id),
      userId: String(d.user_id),
      authorName: String(author.display_name || "饮品收藏家"),
      authorEmoji: String(author.avatar_emoji || "☕"),
      source: (d.source as "homemade" | "cafe") || "homemade",
      category: String(d.category || "coffee"),
      name: String(d.name),
      temp: (d.temp as "iced" | "hot") || "iced",
      ratingStamp: (d.rating_stamp as DrinkEntry["ratingStamp"]) || "like",
      tastingNote: String(d.tasting_note || ""),
      photos: Array.isArray(d.photos) ? (d.photos as string[]) : [],
      illustrationUrl: (d.illustration_url as string) || undefined,
      stickerMode: (d.sticker_style as DrinkEntry["stickerMode"]) || undefined,
      illustrationStatus:
        (d.illustration_status as DrinkEntry["illustrationStatus"]) || "idle",
      sweetness: (d.sweetness as string) || undefined,
      price: d.price !== null && d.price !== undefined ? Number(d.price) : undefined,
      tags: Array.isArray(d.tags) ? (d.tags as string[]) : [],
      recipeNotes: (d.recipe_notes as string) || undefined,
      brewMethod: (d.brew_method as string) || undefined,
      beanId: (d.bean_id as string) || undefined,
      beanName: (d.bean_name as string) || undefined,
      brewParams: (d.brew_params as DrinkEntry["brewParams"]) || undefined,
      storeName: (d.store_name as string) || undefined,
      cityArea: (d.city_area as string) || undefined,
      visibility: (d.visibility as "private" | "circle") || "private",
      circleIds: dCircles.map((dc) => dc.circle_id),
      cheersCount: cheers.length,
      cheeredByMe: cheers.some((ch) => ch.user_id === user.id),
      comments,
      drankAt: String(d.drank_at),
      createdAt: String(d.created_at),
    };
  });

  return { profile, drinks, beans, circles };
}

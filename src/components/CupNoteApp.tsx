"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BarChart3,
  Bean,
  BookOpen,
  CalendarDays,
  Plus,
  Settings,
  Users,
} from "lucide-react";
import { BeanItem, Circle, DrinkEntry, UserProfile } from "@/types/drink";
import {
  addStoredCustomCategory,
  fetchSupabaseWorkspace,
  generateInviteCode,
  getStoredCustomCategories,
  loadDemoState,
  requestDrinkSticker,
  resetDemoState,
  saveDemoState,
  uploadDataUrlToSupabase,
} from "@/lib/store";
import { getSupabaseBrowserClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { PaperMenuGrid } from "@/components/PaperMenuGrid";
import { StickerCalendarView } from "@/components/StickerCalendarView";
import { InsightsView } from "@/components/InsightsView";
import { CirclesView } from "@/components/CirclesView";
import { DrinkDetailModal } from "@/components/DrinkDetailModal";
import {
  DrinkComposerModal,
  DrinkFormValues,
} from "@/components/DrinkComposerModal";
import { BeanLibraryModal } from "@/components/BeanLibraryModal";
import { SettingsAuthModal } from "@/components/SettingsAuthModal";

type ActiveTab = "menu" | "calendar" | "insights" | "circles";

export function CupNoteApp() {
  const [mounted, setMounted] = useState(false);
  const [activeTab, setActiveTab] = useState<ActiveTab>("menu");

  const [profile, setProfile] = useState<UserProfile>({
    id: "demo-user",
    displayName: "我（体验模式）",
    avatarEmoji: "☕",
    monthlyAiUsed: 0,
    monthlyAiLimit: 30,
    isDemo: true,
  });
  const [drinks, setDrinks] = useState<DrinkEntry[]>([]);
  const [beans, setBeans] = useState<BeanItem[]>([]);
  const [circles, setCircles] = useState<Circle[]>([]);
  const [customCategories, setCustomCategories] = useState<string[]>([]);

  const [selectedDrinkId, setSelectedDrinkId] = useState<string | null>(null);
  const [composerOpen, setComposerOpen] = useState(false);
  const [editingDrink, setEditingDrink] = useState<DrinkEntry | null>(null);
  const [beanModalOpen, setBeanModalOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [selectedStoreFilter, setSelectedStoreFilter] = useState<string | null>(
    null
  );
  const [stickerProgressMap, setStickerProgressMap] = useState<
    Record<string, { stage: string; pct: number }>
  >({});
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3800);
  }, []);

  const switchTab = (next: ActiveTab) => {
    setActiveTab(next);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "instant" });
    }
  };

  const hydrate = useCallback(async () => {
    setCustomCategories(getStoredCustomCategories());
    if (isSupabaseConfigured()) {
      const cloud = await fetchSupabaseWorkspace();
      if (cloud) {
        setProfile(cloud.profile);
        setDrinks(cloud.drinks);
        setBeans(cloud.beans);
        setCircles(cloud.circles);
        setMounted(true);
        return;
      }
    }
    const demo = loadDemoState();
    setProfile(demo.profile);
    setDrinks(demo.drinks);
    setBeans(demo.beans);
    setCircles(demo.circles);
    setMounted(true);
  }, []);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  useEffect(() => {
    if (!mounted || !profile.isDemo) return;
    saveDemoState({ profile, drinks, beans, circles });
  }, [mounted, profile, drinks, beans, circles]);

  const myDrinks = useMemo(
    () => drinks.filter((d) => d.userId === profile.id),
    [drinks, profile.id]
  );

  const existingStores = useMemo(() => {
    const map = new Map<string, { storeName: string; cityArea?: string }>();
    for (const d of myDrinks) {
      if (d.source === "cafe" && d.storeName && !map.has(d.storeName)) {
        map.set(d.storeName, { storeName: d.storeName, cityArea: d.cityArea });
      }
    }
    return Array.from(map.values());
  }, [myDrinks]);

  const selectedDrink = useMemo(
    () => drinks.find((d) => d.id === selectedDrinkId) || null,
    [drinks, selectedDrinkId]
  );

  // 严格基于用户实拍图执行免费水彩贴纸、实拍抠图或 AI 深度重绘（绝不乱匹配预设）
  const runStickerGeneration = useCallback(
    async (
      drink: DrinkEntry,
      sourcePhotoDataUrl: string,
      mode: "watercolor_filter" | "cutout" | "watercolor"
    ) => {
      setDrinks((prev) =>
        prev.map((d) =>
          d.id === drink.id
            ? { ...d, illustrationStatus: "generating", stickerMode: mode }
            : d
        )
      );
      setStickerProgressMap((m) => ({
        ...m,
        [drink.id]: {
          stage:
            mode === "watercolor_filter"
              ? "正在制作免费水彩质感贴纸..."
              : mode === "cutout"
              ? "正在识别主体抠图..."
              : "正在提交 AI 深度水彩重绘...",
          pct: 10,
        },
      }));

      try {
        const res = await requestDrinkSticker({
          photoDataUrl: sourcePhotoDataUrl,
          drinkName: drink.name,
          temp: drink.temp,
          category: drink.category,
          mode,
          onProgress: (stage, pct) => {
            setStickerProgressMap((m) => ({ ...m, [drink.id]: { stage, pct } }));
          },
        });

        if (res.status === "ready" && res.url) {
          let finalArtUrl = res.url;
          if (!profile.isDemo) {
            finalArtUrl = await uploadDataUrlToSupabase(
              profile.id,
              res.url,
              "illustrations"
            );
            const supabase = getSupabaseBrowserClient();
            if (supabase) {
              await supabase
                .from("drinks")
                .update({
                  illustration_url: finalArtUrl,
                  illustration_status: "ready",
                })
                .eq("id", drink.id);
            }
          }

          setDrinks((prev) =>
            prev.map((d) =>
              d.id === drink.id
                ? {
                    ...d,
                    illustrationUrl: finalArtUrl,
                    illustrationStatus: "ready",
                    stickerMode: mode,
                  }
                : d
            )
          );

          if (res.monthlyUsed !== undefined) {
            setProfile((p) => ({ ...p, monthlyAiUsed: res.monthlyUsed! }));
          }

          showToast(
            mode === "watercolor_filter"
              ? `「${drink.name}」的免费水彩质感贴纸已贴上纸单！`
              : mode === "cutout"
              ? `「${drink.name}」的实拍抠图贴纸已贴上纸单！`
              : `「${drink.name}」的 AI 水彩杯已绘制完成！`
          );
        } else {
          if (!profile.isDemo) {
            const supabase = getSupabaseBrowserClient();
            await supabase
              ?.from("drinks")
              .update({ illustration_status: "failed" })
              .eq("id", drink.id);
          }
          setDrinks((prev) =>
            prev.map((d) =>
              d.id === drink.id ? { ...d, illustrationStatus: "failed" } : d
            )
          );
          if (res.message) showToast(res.message);
        }
      } catch {
        setDrinks((prev) =>
          prev.map((d) =>
            d.id === drink.id ? { ...d, illustrationStatus: "failed" } : d
          )
        );
        showToast("处理贴纸时出现异常，已安全为你保留实拍原图。");
      } finally {
        setStickerProgressMap((m) => {
          const next = { ...m };
          delete next[drink.id];
          return next;
        });
      }
    },
    [profile.id, profile.isDemo, showToast]
  );

  // 新增 / 编辑饮品记录
  const handleSaveDrink = async (values: DrinkFormValues) => {
    const firstRawPhoto = values.photos[0];
    const shouldGenerate =
      Boolean(firstRawPhoto) && values.stickerMode !== "photo_only";

    if (editingDrink) {
      let uploadedPhotos = values.photos;
      if (!profile.isDemo) {
        uploadedPhotos = await Promise.all(
          values.photos.map((p) =>
            p.startsWith("data:")
              ? uploadDataUrlToSupabase(profile.id, p, "photos")
              : Promise.resolve(p)
          )
        );
      }

      const photoChanged = values.photos[0] !== editingDrink.photos[0];
      const clearedArt =
        values.photos.length === 0 || values.stickerMode === "photo_only";

      const updated: DrinkEntry = {
        ...editingDrink,
        source: values.source,
        category: values.category,
        name: values.name,
        temp: values.temp,
        ratingStamp: values.ratingStamp,
        tastingNote: values.tastingNote,
        photos: uploadedPhotos,
        illustrationUrl: clearedArt ? undefined : editingDrink.illustrationUrl,
        illustrationStatus: clearedArt ? "idle" : editingDrink.illustrationStatus,
        stickerMode: values.stickerMode,
        sweetness: values.sweetness,
        price: values.price,
        tags: values.tags,
        recipeNotes: values.recipeNotes,
        brewMethod: values.brewMethod,
        beanId: values.beanId,
        beanName: values.beanName,
        brewParams: values.brewParams,
        storeName: values.storeName,
        cityArea: values.cityArea,
        visibility: values.visibility,
        circleIds: values.circleIds,
        drankAt: values.drankAt,
      };

      if (!profile.isDemo) {
        const supabase = getSupabaseBrowserClient();
        if (supabase) {
          await supabase
            .from("drinks")
            .update({
              source: updated.source,
              category: updated.category,
              name: updated.name,
              temp: updated.temp,
              rating_stamp: updated.ratingStamp,
              tasting_note: updated.tastingNote,
              photos: updated.photos,
              illustration_url: updated.illustrationUrl || null,
              illustration_status: updated.illustrationStatus,
              sweetness: updated.sweetness || null,
              price: updated.price ?? null,
              tags: updated.tags,
              recipe_notes: updated.recipeNotes || null,
              brew_method: updated.brewMethod || null,
              bean_id: updated.beanId || null,
              bean_name: updated.beanName || null,
              brew_params: updated.brewParams || null,
              store_name: updated.storeName || null,
              city_area: updated.cityArea || null,
              visibility: updated.visibility,
              drank_at: updated.drankAt,
            })
            .eq("id", updated.id);

          await supabase.from("drink_circles").delete().eq("drink_id", updated.id);
          if (updated.visibility === "circle" && updated.circleIds.length > 0) {
            await supabase.from("drink_circles").insert(
              updated.circleIds.map((cid) => ({
                drink_id: updated.id,
                circle_id: cid,
              }))
            );
          }
        }
      }

      setDrinks((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
      setEditingDrink(null);
      showToast("已更新这杯饮品记录");

      if (
        shouldGenerate &&
        firstRawPhoto?.startsWith("data:") &&
        (photoChanged || !updated.illustrationUrl)
      ) {
        void runStickerGeneration(
          updated,
          firstRawPhoto,
          values.stickerMode as "watercolor_filter" | "cutout" | "watercolor"
        );
      }
      return;
    }

    // 新建记录：绝不塞任何无关的预设图
    const nowIso = new Date().toISOString();
    let finalPhotos = values.photos;
    let newId = `drink-${Date.now()}`;

    if (!profile.isDemo) {
      finalPhotos = await Promise.all(
        values.photos.map((p) =>
          p.startsWith("data:")
            ? uploadDataUrlToSupabase(profile.id, p, "photos")
            : Promise.resolve(p)
        )
      );
      const supabase = getSupabaseBrowserClient();
      if (supabase) {
        const { data, error } = await supabase
          .from("drinks")
          .insert({
            user_id: profile.id,
            source: values.source,
            category: values.category,
            name: values.name,
            temp: values.temp,
            rating_stamp: values.ratingStamp,
            tasting_note: values.tastingNote,
            photos: finalPhotos,
            illustration_url: null,
            illustration_status: shouldGenerate ? "generating" : "idle",
            sweetness: values.sweetness || null,
            price: values.price ?? null,
            tags: values.tags,
            recipe_notes: values.recipeNotes || null,
            brew_method: values.brewMethod || null,
            bean_id: values.beanId || null,
            bean_name: values.beanName || null,
            brew_params: values.brewParams || null,
            store_name: values.storeName || null,
            city_area: values.cityArea || null,
            visibility: values.visibility,
            drank_at: values.drankAt,
          })
          .select("id")
          .single();

        if (!error && data?.id) {
          newId = String(data.id);
          if (values.visibility === "circle" && values.circleIds.length > 0) {
            await supabase.from("drink_circles").insert(
              values.circleIds.map((cid) => ({
                drink_id: newId,
                circle_id: cid,
              }))
            );
          }
        }
      }
    }

    const newDrink: DrinkEntry = {
      id: newId,
      userId: profile.id,
      authorName: profile.displayName,
      authorEmoji: profile.avatarEmoji,
      source: values.source,
      category: values.category,
      name: values.name,
      temp: values.temp,
      ratingStamp: values.ratingStamp,
      tastingNote: values.tastingNote,
      photos: finalPhotos,
      illustrationUrl: undefined,
      illustrationStatus: shouldGenerate ? "generating" : "idle",
      stickerMode: values.stickerMode,
      sweetness: values.sweetness,
      price: values.price,
      tags: values.tags,
      recipeNotes: values.recipeNotes,
      brewMethod: values.brewMethod,
      beanId: values.beanId,
      beanName: values.beanName,
      brewParams: values.brewParams,
      storeName: values.storeName,
      cityArea: values.cityArea,
      visibility: values.visibility,
      circleIds: values.circleIds,
      cheersCount: 0,
      cheeredByMe: false,
      comments: [],
      drankAt: values.drankAt,
      createdAt: nowIso,
    };

    setDrinks((prev) => [newDrink, ...prev]);
    switchTab("menu");
    showToast(
      shouldGenerate
        ? values.stickerMode === "watercolor_filter"
          ? `已保存！正在把「${newDrink.name}」做成免费水彩质感贴纸...`
          : values.stickerMode === "cutout"
          ? `已保存！正在把「${newDrink.name}」的实拍图抠成透明贴纸...`
          : `已保存！正在调用 AI 重绘「${newDrink.name}」的水彩杯...`
        : `「${newDrink.name}」已贴上纸质饮品单！`
    );

    if (shouldGenerate && firstRawPhoto) {
      void runStickerGeneration(
        newDrink,
        firstRawPhoto,
        values.stickerMode as "watercolor_filter" | "cutout" | "watercolor"
      );
    }
  };

  const handleDeleteDrink = async (drinkId: string) => {
    setDrinks((prev) => prev.filter((d) => d.id !== drinkId));
    if (!profile.isDemo) {
      const supabase = getSupabaseBrowserClient();
      await supabase?.from("drinks").delete().eq("id", drinkId);
    }
    showToast("已从纸单移除该记录");
  };

  // 详情页手动执行/切换「免费水彩贴纸 / 实拍抠图 / AI 深度重绘」
  const handleGenerateStickerFromDetail = async (
    drink: DrinkEntry,
    mode: "watercolor_filter" | "cutout" | "watercolor"
  ) => {
    const cover = drink.photos[0];
    if (!cover) return;

    let photoDataUrl = cover;
    if (!cover.startsWith("data:")) {
      const resp = await fetch(cover);
      const blob = await resp.blob();
      photoDataUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(String(reader.result || ""));
        reader.readAsDataURL(blob);
      });
    }
    await runStickerGeneration(drink, photoDataUrl, mode);
  };

  const handleToggleCheers = async (drinkId: string) => {
    const target = drinks.find((d) => d.id === drinkId);
    if (!target) return;
    const nextCheered = !target.cheeredByMe;

    setDrinks((prev) =>
      prev.map((d) =>
        d.id === drinkId
          ? {
              ...d,
              cheeredByMe: nextCheered,
              cheersCount: Math.max(0, d.cheersCount + (nextCheered ? 1 : -1)),
            }
          : d
      )
    );

    if (!profile.isDemo) {
      const supabase = getSupabaseBrowserClient();
      if (supabase) {
        if (nextCheered) {
          await supabase
            .from("drink_cheers")
            .insert({ drink_id: drinkId, user_id: profile.id });
        } else {
          await supabase
            .from("drink_cheers")
            .delete()
            .eq("drink_id", drinkId)
            .eq("user_id", profile.id);
        }
      }
    }
  };

  const handleAddComment = async (drinkId: string, content: string) => {
    let commentId = `cmt-${Date.now()}`;
    const createdAt = new Date().toISOString();

    if (!profile.isDemo) {
      const supabase = getSupabaseBrowserClient();
      if (supabase) {
        const { data } = await supabase
          .from("drink_comments")
          .insert({ drink_id: drinkId, user_id: profile.id, content })
          .select("id")
          .single();
        if (data?.id) commentId = String(data.id);
      }
    }

    setDrinks((prev) =>
      prev.map((d) =>
        d.id === drinkId
          ? {
              ...d,
              comments: [
                ...d.comments,
                {
                  id: commentId,
                  drinkId,
                  userId: profile.id,
                  authorName: profile.displayName,
                  authorEmoji: profile.avatarEmoji,
                  content,
                  createdAt,
                },
              ],
            }
          : d
      )
    );
  };

  const handleAddBean = async (input: {
    name: string;
    roaster?: string;
    origin?: string;
    process?: string;
    roastLevel?: string;
    flavorNotes?: string;
  }) => {
    let newId = `bean-${Date.now()}`;
    const createdAt = new Date().toISOString();

    if (!profile.isDemo) {
      const supabase = getSupabaseBrowserClient();
      if (supabase) {
        const { data } = await supabase
          .from("beans")
          .insert({
            user_id: profile.id,
            name: input.name,
            roaster: input.roaster || null,
            origin: input.origin || null,
            process: input.process || null,
            roast_level: input.roastLevel || null,
            flavor_notes: input.flavorNotes || null,
          })
          .select("id")
          .single();
        if (data?.id) newId = String(data.id);
      }
    }

    setBeans((prev) => [
      {
        id: newId,
        userId: profile.id,
        ...input,
        status: "active",
        createdAt,
      },
      ...prev,
    ]);
  };

  const handleToggleBeanStatus = async (beanId: string) => {
    const target = beans.find((b) => b.id === beanId);
    if (!target) return;
    const nextStatus = target.status === "active" ? "finished" : "active";

    setBeans((prev) =>
      prev.map((b) => (b.id === beanId ? { ...b, status: nextStatus } : b))
    );
    if (!profile.isDemo) {
      const supabase = getSupabaseBrowserClient();
      await supabase
        ?.from("beans")
        .update({ status: nextStatus })
        .eq("id", beanId);
    }
  };

  const handleDeleteBean = async (beanId: string) => {
    setBeans((prev) => prev.filter((b) => b.id !== beanId));
    if (!profile.isDemo) {
      const supabase = getSupabaseBrowserClient();
      await supabase?.from("beans").delete().eq("id", beanId);
    }
  };

  const handleCreateCircle = async (name: string, description: string) => {
    const inviteCode = generateInviteCode();
    let circleId = `circle-${Date.now()}`;
    const createdAt = new Date().toISOString();

    if (!profile.isDemo) {
      const supabase = getSupabaseBrowserClient();
      if (supabase) {
        const { data } = await supabase
          .from("circles")
          .insert({
            name,
            description: description || null,
            invite_code: inviteCode,
            created_by: profile.id,
          })
          .select("id")
          .single();
        if (data?.id) {
          circleId = String(data.id);
          await supabase
            .from("circle_members")
            .insert({ circle_id: circleId, user_id: profile.id });
        }
      }
    }

    setCircles((prev) => [
      {
        id: circleId,
        name,
        description: description || undefined,
        inviteCode,
        createdBy: profile.id,
        members: [
          {
            id: profile.id,
            displayName: profile.displayName,
            avatarEmoji: profile.avatarEmoji,
          },
        ],
        createdAt,
      },
      ...prev,
    ]);
  };

  const handleJoinCircle = async (inviteCode: string) => {
    if (profile.isDemo) {
      const existing = circles.find(
        (c) => c.inviteCode.toUpperCase() === inviteCode.toUpperCase()
      );
      if (existing) {
        return { ok: true, message: `你已经在「${existing.name}」圈子里啦！` };
      }
      return {
        ok: false,
        message:
          "体验模式仅内置示例圈子 CUP2026；接入 Supabase 后即可凭任意邀请码加入好友圈。",
      };
    }

    const supabase = getSupabaseBrowserClient();
    if (!supabase) return { ok: false, message: "云端服务未配置" };

    const { error } = await supabase.rpc("join_circle_by_code", {
      code: inviteCode,
    });
    if (error) {
      return { ok: false, message: error.message || "邀请码无效" };
    }
    await hydrate();
    return { ok: true, message: "加入圈子成功！" };
  };

  const handleEmailAuth = async (
    mode: "signin" | "signup",
    email: string,
    password: string,
    displayName?: string
  ) => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return { ok: false, message: "尚未配置 Supabase 环境变量" };

    if (mode === "signup") {
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { display_name: displayName?.trim() || email.split("@")[0] },
        },
      });
      if (error) return { ok: false, message: error.message };
      await hydrate();
      return {
        ok: true,
        message: "注册成功！若项目开启了邮箱验证，请查收邮件后登录。",
      };
    } else {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (error) return { ok: false, message: error.message };
      await hydrate();
      return { ok: true, message: "登录成功！" };
    }
  };

  const handleSignOut = async () => {
    const supabase = getSupabaseBrowserClient();
    await supabase?.auth.signOut();
    const demo = loadDemoState();
    setProfile(demo.profile);
    setDrinks(demo.drinks);
    setBeans(demo.beans);
    setCircles(demo.circles);
    setSettingsOpen(false);
    showToast("已退出登录，切回本地体验模式");
  };

  const handleExportJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      app: "CupNote",
      drinks: myDrinks,
      beans,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `cupnote-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleResetDemo = () => {
    const fresh = resetDemoState();
    setProfile(fresh.profile);
    setDrinks(fresh.drinks);
    setBeans(fresh.beans);
    setCircles(fresh.circles);
    showToast("已恢复初始透明水彩纸质菜单示例");
  };

  return (
    <div className="min-h-dvh w-full flex justify-center sm:py-5 sm:px-4">
      <main className="paper-sheet paper-menu-frame relative w-full max-w-[460px] min-h-dvh sm:min-h-[calc(100dvh-2.5rem)] rounded-none sm:rounded-[34px] overflow-x-clip flex flex-col">
        {/* 顶部纸单抬头 */}
        <header className="relative z-20 px-4 pt-4 pb-2.5 flex items-center justify-between border-b border-dashed border-[#4a392a]/25">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-typewriter text-[17px] font-bold tracking-tight text-[#2b2119]">
                CupNote · 纸上饮品单
              </h1>
              <span
                onClick={() => setSettingsOpen(true)}
                className="cursor-pointer font-typewriter text-[9px] px-1.5 py-0.5 rounded-full border border-[#2b2119]/25 bg-[#efe0c8]/80 text-[#6e5c4d]"
              >
                {profile.isDemo ? "体验模式" : "云同步"}
              </span>
            </div>
            <p className="font-typewriter text-[10px] tracking-[0.14em] text-[#8d7967] uppercase">
              PAPER DRINK JOURNAL · {myDrinks.length} CUPS
            </p>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setBeanModalOpen(true)}
              title="我的豆单"
              className="w-8 h-8 rounded-full border border-[#2b2119]/20 bg-[#faf1e2]/85 flex items-center justify-center text-[#544335] hover:bg-[#2b2119] hover:text-[#f6ead6] transition-colors cursor-pointer"
            >
              <Bean className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              title="账号与设置"
              className="w-8 h-8 rounded-full border border-[#2b2119]/20 bg-[#faf1e2]/85 flex items-center justify-center text-[#544335] hover:bg-[#2b2119] hover:text-[#f6ead6] transition-colors cursor-pointer"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* 实时贴纸生成进度条（一眼看清进度，不会卡顿疑惑） */}
        {Object.entries(stickerProgressMap).length > 0 && (
          <div className="mx-4 mt-2.5 rounded-xl border border-[#2b2119]/25 bg-[#2b2119] px-3.5 py-2.5 text-[#f6ead6] shadow-sm">
            {Object.entries(stickerProgressMap).map(([id, info]) => {
              const target = drinks.find((d) => d.id === id);
              return (
                <div key={id} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 font-typewriter text-[11px]">
                    <span className="truncate">
                      ✨ 「{target?.name || "新饮品"}」· {info.stage}
                    </span>
                    <span className="shrink-0 font-bold text-[#f3b68d]">
                      {info.pct}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-[#f6ead6]/20 overflow-hidden">
                    <div
                      className="h-full bg-[#e26d5a] transition-all duration-300"
                      style={{ width: `${Math.max(6, info.pct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* 主视图内容区 */}
        <div className="flex-1">
          {!mounted ? (
            <div className="py-24 text-center font-typewriter text-xs text-[#8d7967]">
              正在铺开你的纸质饮品单...
            </div>
          ) : activeTab === "menu" ? (
            <PaperMenuGrid
              drinks={myDrinks}
              customCategories={customCategories}
              stickerProgressMap={stickerProgressMap}
              onSelectDrink={(d) => setSelectedDrinkId(d.id)}
              onOpenNewDrink={() => {
                setEditingDrink(null);
                setComposerOpen(true);
              }}
              selectedStoreFilter={selectedStoreFilter}
              onClearStoreFilter={() => setSelectedStoreFilter(null)}
            />
          ) : activeTab === "calendar" ? (
            <StickerCalendarView
              drinks={myDrinks}
              onSelectDrink={(d) => setSelectedDrinkId(d.id)}
            />
          ) : activeTab === "insights" ? (
            <InsightsView
              drinks={myDrinks}
              beans={beans}
              onSelectDrink={(d) => setSelectedDrinkId(d.id)}
              onFilterByStore={(storeName) => {
                setSelectedStoreFilter(storeName);
                switchTab("menu");
              }}
              onOpenBeanLibrary={() => setBeanModalOpen(true)}
            />
          ) : (
            <CirclesView
              circles={circles}
              drinks={drinks}
              onCreateCircle={handleCreateCircle}
              onJoinCircle={handleJoinCircle}
              onSelectDrink={(d) => setSelectedDrinkId(d.id)}
              onToggleCheers={handleToggleCheers}
            />
          )}
        </div>

        {/* 轻提示 Toast */}
        {toast && (
          <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-[70] max-w-[90vw] sm:max-w-[380px] rounded-full border border-[#2b2119] bg-[#2b2119] px-4 py-2 text-xs font-typewriter text-[#f6ead6] shadow-lg text-center">
            {toast}
          </div>
        )}

        {/* 底部固定手账导航栏 */}
        <nav className="fixed sm:sticky bottom-0 inset-x-0 z-30 mx-auto w-full max-w-[460px] px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 bg-gradient-to-t from-[#f6ead6] via-[#f6ead6]/95 to-transparent">
          <div className="rounded-full border-[1.6px] border-[#2b2119] bg-[#faf1e2]/95 shadow-md px-2 py-1.5 grid grid-cols-5 items-center">
            <button
              type="button"
              onClick={() => switchTab("menu")}
              className={[
                "flex flex-col items-center gap-0.5 py-1 rounded-full transition-colors cursor-pointer",
                activeTab === "menu"
                  ? "text-[#b93829] font-bold"
                  : "text-[#6e5c4d] hover:text-[#2b2119]",
              ].join(" ")}
            >
              <BookOpen className="w-4 h-4" />
              <span className="font-typewriter text-[10px]">图鉴</span>
            </button>

            <button
              type="button"
              onClick={() => switchTab("calendar")}
              className={[
                "flex flex-col items-center gap-0.5 py-1 rounded-full transition-colors cursor-pointer",
                activeTab === "calendar"
                  ? "text-[#b93829] font-bold"
                  : "text-[#6e5c4d] hover:text-[#2b2119]",
              ].join(" ")}
            >
              <CalendarDays className="w-4 h-4" />
              <span className="font-typewriter text-[10px]">月历</span>
            </button>

            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => {
                  setEditingDrink(null);
                  setComposerOpen(true);
                }}
                aria-label="记一杯新饮品"
                className="-mt-6 w-12 h-12 rounded-full border-2 border-[#2b2119] bg-[#b93829] text-[#fdf7ed] shadow-md flex items-center justify-center hover:scale-105 active:scale-95 transition-transform cursor-pointer"
              >
                <Plus className="w-6 h-6 stroke-[2.5]" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => switchTab("insights")}
              className={[
                "flex flex-col items-center gap-0.5 py-1 rounded-full transition-colors cursor-pointer",
                activeTab === "insights"
                  ? "text-[#b93829] font-bold"
                  : "text-[#6e5c4d] hover:text-[#2b2119]",
              ].join(" ")}
            >
              <BarChart3 className="w-4 h-4" />
              <span className="font-typewriter text-[10px]">回顾</span>
            </button>

            <button
              type="button"
              onClick={() => switchTab("circles")}
              className={[
                "flex flex-col items-center gap-0.5 py-1 rounded-full transition-colors cursor-pointer",
                activeTab === "circles"
                  ? "text-[#b93829] font-bold"
                  : "text-[#6e5c4d] hover:text-[#2b2119]",
              ].join(" ")}
            >
              <Users className="w-4 h-4" />
              <span className="font-typewriter text-[10px]">圈子</span>
            </button>
          </div>
        </nav>

        {/* 饮品详情弹窗 */}
        {selectedDrink && (
          <DrinkDetailModal
            drink={selectedDrink}
            isOwner={selectedDrink.userId === profile.id}
            circles={circles}
            progressPct={stickerProgressMap[selectedDrink.id]?.pct}
            onClose={() => setSelectedDrinkId(null)}
            onEdit={(drink) => {
              setSelectedDrinkId(null);
              setEditingDrink(drink);
              setComposerOpen(true);
            }}
            onDelete={handleDeleteDrink}
            onGenerateSticker={handleGenerateStickerFromDetail}
            onToggleCheers={handleToggleCheers}
            onAddComment={handleAddComment}
            onJumpToStore={(storeName) => {
              setSelectedStoreFilter(storeName);
              switchTab("menu");
            }}
          />
        )}

        {/* 10 秒极速打卡 + 实图抠图/水彩重绘面板 */}
        {composerOpen && (
          <DrinkComposerModal
            initialDrink={editingDrink}
            beans={beans}
            circles={circles}
            existingStores={existingStores}
            customCategories={customCategories}
            onAddCustomCategory={(cat) =>
              setCustomCategories(addStoredCustomCategory(cat))
            }
            onOpenBeanLibrary={() => setBeanModalOpen(true)}
            onClose={() => {
              setComposerOpen(false);
              setEditingDrink(null);
            }}
            onSave={handleSaveDrink}
          />
        )}

        {/* 轻量豆单弹窗 */}
        {beanModalOpen && (
          <BeanLibraryModal
            beans={beans}
            onClose={() => setBeanModalOpen(false)}
            onAddBean={handleAddBean}
            onToggleBeanStatus={handleToggleBeanStatus}
            onDeleteBean={handleDeleteBean}
          />
        )}

        {/* 账号 / 云同步 / AI 设置弹窗 */}
        {settingsOpen && (
          <SettingsAuthModal
            profile={profile}
            onClose={() => setSettingsOpen(false)}
            onEmailAuth={handleEmailAuth}
            onSignOut={handleSignOut}
            onExportJson={handleExportJson}
            onResetDemo={handleResetDemo}
          />
        )}
      </main>
    </div>
  );
}

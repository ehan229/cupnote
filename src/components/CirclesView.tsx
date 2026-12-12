"use client";

import { useMemo, useState } from "react";
import {
  Check,
  Copy,
  Heart,
  KeyRound,
  MessageCircle,
  Plus,
  Share2,
  Users,
} from "lucide-react";
import { Circle, DrinkEntry } from "@/types/drink";
import { RatingStampBadge, SourceStamp, TempStamp } from "@/components/InkStamp";
import { EmptyCupSketch } from "@/components/EmptyCupSketch";

interface CirclesViewProps {
  circles: Circle[];
  drinks: DrinkEntry[];
  onCreateCircle: (name: string, description: string) => Promise<void>;
  onJoinCircle: (inviteCode: string) => Promise<{ ok: boolean; message?: string }>;
  onSelectDrink: (drink: DrinkEntry) => void;
  onToggleCheers: (drinkId: string) => void;
}

export function CirclesView({
  circles,
  drinks,
  onCreateCircle,
  onJoinCircle,
  onSelectDrink,
  onToggleCheers,
}: CirclesViewProps) {
  const [selectedCircleId, setSelectedCircleId] = useState<string>(
    circles[0]?.id || "all"
  );
  const [panelMode, setPanelMode] = useState<"none" | "create" | "join">("none");
  const [newCircleName, setNewCircleName] = useState("");
  const [newCircleDesc, setNewCircleDesc] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const activeCircle = circles.find((c) => c.id === selectedCircleId) || circles[0];

  const circleDrinks = useMemo(() => {
    const shared = drinks.filter((d) => d.visibility === "circle");
    if (!activeCircle) return shared;
    return shared.filter((d) => d.circleIds.includes(activeCircle.id));
  }, [drinks, activeCircle]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCircleName.trim()) return;
    await onCreateCircle(newCircleName.trim(), newCircleDesc.trim());
    setNewCircleName("");
    setNewCircleDesc("");
    setPanelMode("none");
    setFeedback("新圈子已创建，把邀请码发给朋友就能一起互相投喂饮品图鉴啦！");
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCode.trim()) return;
    const res = await onJoinCircle(joinCode.trim());
    setFeedback(res.message || (res.ok ? "加入圈子成功！" : "邀请码无效"));
    if (res.ok) {
      setJoinCode("");
      setPanelMode("none");
    }
  };

  const copyInviteText = (circle: Circle) => {
    const shareUrl = typeof window !== "undefined" ? window.location.origin : "";
    const text = `来「CupNote · 纸上饮品单」和我一起收集饮品图鉴吧！打开 ${shareUrl} 注册后输入圈子邀请码：${circle.inviteCode} 加入「${circle.name}」`;
    navigator.clipboard?.writeText(text);
    setCopiedCode(circle.inviteCode);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  return (
    <div className="px-4 pt-3 pb-32 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="font-typewriter text-[10px] tracking-[0.18em] text-[#8d7967] uppercase">
            PRIVATE CIRCLES
          </p>
          <h2 className="font-typewriter text-base font-bold text-[#2b2119]">
            私密饮品小圈子
          </h2>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setPanelMode((m) => (m === "join" ? "none" : "join"))}
            className="inline-flex items-center gap-1 rounded-full border border-[#2b2119]/25 bg-[#faf1e2] px-2.5 py-1 text-[11px] font-typewriter text-[#4a3a2d] hover:bg-[#2b2119] hover:text-[#f6ead6] transition-colors cursor-pointer"
          >
            <KeyRound className="w-3 h-3" />
            输入邀请码
          </button>
          <button
            type="button"
            onClick={() =>
              setPanelMode((m) => (m === "create" ? "none" : "create"))
            }
            className="inline-flex items-center gap-1 rounded-full bg-[#2b2119] px-2.5 py-1 text-[11px] font-typewriter text-[#f6ead6] cursor-pointer"
          >
            <Plus className="w-3 h-3" />
            建圈子
          </button>
        </div>
      </div>

      {feedback && (
        <div className="rounded-lg border border-[#4c6444]/30 bg-[#4c6444]/10 px-3 py-2 text-xs text-[#3b5235] flex items-center justify-between">
          <span>{feedback}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-[11px] underline ml-2 cursor-pointer"
          >
            知道了
          </button>
        </div>
      )}

      {panelMode === "create" && (
        <form
          onSubmit={handleCreate}
          className="rounded-xl border border-[#2b2119]/25 bg-[#faf1e2] p-3.5 space-y-2.5"
        >
          <p className="font-typewriter text-xs font-bold text-[#2b2119]">
            创建私密小圈子
          </p>
          <input
            type="text"
            required
            value={newCircleName}
            onChange={(e) => setNewCircleName(e.target.value)}
            placeholder="圈子名，如：两人咖啡搭子 / 办公室奶茶局"
            className="w-full rounded-md border border-[#2b2119]/25 bg-[#fdf8ee] px-3 py-1.5 text-xs focus:outline-none"
          />
          <input
            type="text"
            value={newCircleDesc}
            onChange={(e) => setNewCircleDesc(e.target.value)}
            placeholder="一句话简介（选填）"
            className="w-full rounded-md border border-[#2b2119]/20 bg-[#fdf8ee] px-3 py-1.5 text-xs focus:outline-none"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setPanelMode("none")}
              className="text-xs font-typewriter text-[#7c6a5a] px-2 cursor-pointer"
            >
              取消
            </button>
            <button
              type="submit"
              className="rounded-full bg-[#4c6444] px-3.5 py-1 text-xs font-typewriter text-white cursor-pointer"
            >
              生成邀请码
            </button>
          </div>
        </form>
      )}

      {panelMode === "join" && (
        <form
          onSubmit={handleJoin}
          className="rounded-xl border border-[#2b2119]/25 bg-[#faf1e2] p-3.5 space-y-2.5"
        >
          <p className="font-typewriter text-xs font-bold text-[#2b2119]">
            凭邀请码加入朋友的圈子
          </p>
          <div className="flex gap-2">
            <input
              type="text"
              required
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              placeholder="输入 7 位邀请码，如 CUP2026"
              className="flex-1 rounded-md border border-[#2b2119]/25 bg-[#fdf8ee] px-3 py-1.5 text-xs font-typewriter uppercase focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-full bg-[#2b2119] px-4 py-1.5 text-xs font-typewriter text-[#f6ead6] cursor-pointer"
            >
              加入
            </button>
          </div>
        </form>
      )}

      {circles.length > 0 && (
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {circles.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setSelectedCircleId(c.id)}
              className={[
                "shrink-0 inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-typewriter transition-colors cursor-pointer",
                activeCircle?.id === c.id
                  ? "border-[#4c6444] bg-[#4c6444] text-white"
                  : "border-[#2b2119]/20 bg-[#faf1e2]/70 text-[#5e4c3e]",
              ].join(" ")}
            >
              <Users className="w-3 h-3" />
              <span>{c.name}</span>
            </button>
          ))}
        </div>
      )}

      {activeCircle && (
        <div className="rounded-xl border border-dashed border-[#4c6444]/40 bg-[#faf1e2]/85 p-3.5 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="font-typewriter text-xs font-bold text-[#2b2119]">
              {activeCircle.name}
            </p>
            <p className="text-[11px] text-[#7c6a5a] mt-0.5">
              成员：
              {activeCircle.members
                .map((m) => `${m.avatarEmoji}${m.displayName}`)
                .join(" · ")}
            </p>
            <p className="font-typewriter text-[10px] text-[#4c6444] mt-1">
              邀请码：<strong className="tracking-widest">{activeCircle.inviteCode}</strong>
            </p>
          </div>
          <button
            type="button"
            onClick={() => copyInviteText(activeCircle)}
            className="shrink-0 inline-flex items-center gap-1 rounded-full border border-[#4c6444]/40 bg-[#4c6444]/10 px-3 py-1.5 text-[11px] font-typewriter text-[#3b5235] hover:bg-[#4c6444] hover:text-white transition-colors cursor-pointer"
          >
            {copiedCode === activeCircle.inviteCode ? (
              <>
                <Check className="w-3.5 h-3.5" />
                已复制
              </>
            ) : (
              <>
                <Share2 className="w-3.5 h-3.5" />
                发给朋友
              </>
            )}
          </button>
        </div>
      )}

      {circleDrinks.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#2b2119]/20 p-8 text-center">
          <Copy className="w-5 h-5 text-[#9c8876] mx-auto mb-2" />
          <p className="font-typewriter text-xs text-[#6e5c4d]">
            这个圈子还没有分享出来的饮品
          </p>
          <p className="text-[11px] text-[#9c8876] mt-1">
            打卡时在「更多细节」里勾选同步到圈子，朋友就能看到你的纸质饮品卡片啦
          </p>
        </div>
      ) : (
        <div className="space-y-3.5">
          {circleDrinks.map((drink) => (
            <article
              key={drink.id}
              onClick={() => onSelectDrink(drink)}
              className="rounded-2xl border border-[#2b2119]/20 bg-[#faf1e2]/90 p-3.5 cursor-pointer hover:border-[#2b2119]/45 transition-colors"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="font-typewriter text-xs font-bold text-[#3f3024]">
                  {drink.authorEmoji || "☕"} {drink.authorName || "圈友"}
                </span>
                <span className="font-typewriter text-[10px] text-[#9c8876]">
                  {new Date(drink.drankAt).toLocaleDateString("zh-CN", {
                    month: "short",
                    day: "numeric",
                  })}
                </span>
              </div>

              <div className="flex items-center gap-3">
                <div className="relative w-20 h-20 shrink-0 flex items-center justify-center">
                  {drink.illustrationUrl ? (
                    <img
                      src={drink.illustrationUrl}
                      alt={drink.name}
                      className="w-full h-full object-contain watercolor-blend"
                    />
                  ) : drink.photos[0] ? (
                    <img
                      src={drink.photos[0]}
                      alt={drink.name}
                      className="w-16 h-16 rounded-md object-cover border border-[#2b2119]/15"
                    />
                  ) : (
                    <EmptyCupSketch temp={drink.temp} compact />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 mb-1">
                    <SourceStamp source={drink.source} size="xs" />
                    <TempStamp temp={drink.temp} tilted={false} size="xs" />
                    <RatingStampBadge stamp={drink.ratingStamp} compact />
                  </div>
                  <h3 className="font-typewriter text-sm font-bold text-[#2b2119] truncate">
                    {drink.name}
                  </h3>
                  {drink.storeName && (
                    <p className="font-typewriter text-[10px] text-[#8d5524] truncate">
                      @ {drink.storeName}
                    </p>
                  )}
                  {drink.tastingNote && (
                    <p className="mt-1 text-xs text-[#5e4c3e] line-clamp-2 italic">
                      “{drink.tastingNote}”
                    </p>
                  )}
                </div>
              </div>

              <div className="mt-2.5 pt-2 paper-rule flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleCheers(drink.id);
                    }}
                    className={[
                      "inline-flex items-center gap-1 font-typewriter text-[11px] cursor-pointer",
                      drink.cheeredByMe ? "text-[#b93829] font-bold" : "text-[#7c6a5a]",
                    ].join(" ")}
                  >
                    <Heart
                      className={[
                        "w-3.5 h-3.5",
                        drink.cheeredByMe ? "fill-current" : "",
                      ].join(" ")}
                    />
                    干杯 {drink.cheersCount > 0 ? drink.cheersCount : ""}
                  </button>
                  <span className="inline-flex items-center gap-1 font-typewriter text-[11px] text-[#7c6a5a]">
                    <MessageCircle className="w-3.5 h-3.5" />
                    {drink.comments.length}
                  </span>
                </div>
                {drink.price !== undefined && (
                  <span className="font-typewriter text-xs font-bold text-[#b93829]">
                    ¥{drink.price}
                  </span>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

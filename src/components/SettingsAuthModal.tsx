"use client";

import { useState } from "react";
import {
  Check,
  Cloud,
  Download,
  Key,
  LogOut,
  RotateCcw,
  Share2,
  Sparkles,
  User,
  X,
} from "lucide-react";
import { AiProvider, UserProfile } from "@/types/drink";
import { isSupabaseConfigured } from "@/lib/supabase/client";
import {
  getStoredAiProvider,
  getStoredCustomGeminiKey,
  setStoredAiProvider,
  setStoredCustomGeminiKey,
} from "@/lib/store";

interface SettingsAuthModalProps {
  profile: UserProfile;
  onClose: () => void;
  onEmailAuth: (
    mode: "signin" | "signup",
    email: string,
    password: string,
    displayName?: string
  ) => Promise<{ ok: boolean; message?: string }>;
  onSignOut: () => Promise<void>;
  onExportJson: () => void;
  onResetDemo: () => void;
}

export function SettingsAuthModal({
  profile,
  onClose,
  onEmailAuth,
  onSignOut,
  onExportJson,
  onResetDemo,
}: SettingsAuthModalProps) {
  const supabaseReady = isSupabaseConfigured();
  const [authTab, setAuthTab] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [authMsg, setAuthMsg] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  const [aiProvider, setAiProvider] = useState<AiProvider>(getStoredAiProvider());
  const [customKey, setCustomKey] = useState(getStoredCustomGeminiKey());
  const [keySaved, setKeySaved] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthLoading(true);
    setAuthMsg(null);
    try {
      const res = await onEmailAuth(authTab, email, password, displayName);
      setAuthMsg(res.message || (res.ok ? "操作成功！" : "请检查邮箱和密码"));
      if (res.ok && authTab === "signin") {
        onClose();
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSaveKey = () => {
    setStoredAiProvider(aiProvider);
    setStoredCustomGeminiKey(customKey);
    setKeySaved(true);
    setTimeout(() => setKeySaved(false), 1800);
  };

  const handleCopyShareLink = () => {
    if (typeof window !== "undefined") {
      navigator.clipboard?.writeText(window.location.origin);
      setLinkCopied(true);
      setTimeout(() => setLinkCopied(false), 1800);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#231912]/55 backdrop-blur-[2px] p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="paper-sheet paper-menu-frame relative w-full sm:max-w-[440px] max-h-[90dvh] overflow-y-auto rounded-t-[24px] sm:rounded-[24px] px-5 pt-4 pb-8"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative z-10 flex items-center justify-between mb-4">
          <div>
            <p className="font-typewriter text-[10px] tracking-[0.18em] text-[#8d7967] uppercase">
              ACCOUNT & STUDIO SETTINGS
            </p>
            <h2 className="font-typewriter text-base font-bold text-[#2b2119]">
              账号、分享与 AI 插画设置
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full border border-[#2b2119]/20 text-[#544335] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="relative z-10 space-y-4">
          {/* 1. 当前账号状态卡片 */}
          <div className="rounded-xl border border-[#2b2119]/20 bg-[#faf1e2]/90 p-3.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-full bg-[#efe0c8] border border-[#2b2119]/20 flex items-center justify-center text-lg">
                  {profile.avatarEmoji}
                </div>
                <div>
                  <p className="font-typewriter text-xs font-bold text-[#2b2119]">
                    {profile.displayName}
                  </p>
                  <p className="font-typewriter text-[10px] text-[#7c6a5a]">
                    {profile.isDemo
                      ? "本地免登录体验模式（数据保存在当前浏览器）"
                      : `云端已同步 · ${profile.email}`}
                  </p>
                </div>
              </div>

              {!profile.isDemo && (
                <button
                  type="button"
                  onClick={onSignOut}
                  className="inline-flex items-center gap-1 rounded-full border border-[#b93829]/30 px-2.5 py-1 text-[10px] font-typewriter text-[#b93829] cursor-pointer"
                >
                  <LogOut className="w-3 h-3" />
                  退出
                </button>
              )}
            </div>

            {/* 发链接给朋友按钮 */}
            <div className="mt-3 pt-2.5 paper-rule flex items-center justify-between gap-2">
              <span className="text-[11px] text-[#6e5c4d]">
                发链接给朋友，朋友也能注册独立记录
              </span>
              <button
                type="button"
                onClick={handleCopyShareLink}
                className="shrink-0 inline-flex items-center gap-1 rounded-full border border-[#2b2119]/25 bg-[#f6ead6] px-2.5 py-1 text-[10px] font-typewriter text-[#2b2119] cursor-pointer"
              >
                {linkCopied ? (
                  <>
                    <Check className="w-3 h-3 text-[#4c6444]" />
                    已复制网址
                  </>
                ) : (
                  <>
                    <Share2 className="w-3 h-3" />
                    复制应用链接
                  </>
                )}
              </button>
            </div>
          </div>

          {/* 2. Supabase 云端注册 / 登录面板 */}
          {profile.isDemo && (
            <div className="rounded-xl border border-[#2b2119]/20 bg-[#faf1e2]/90 p-3.5 space-y-3">
              <div className="flex items-center gap-1.5 font-typewriter text-xs font-bold text-[#2b2119]">
                <Cloud className="w-3.5 h-3.5 text-[#3b5875]" />
                <span>多端云同步 / 朋友独立账号</span>
              </div>

              {supabaseReady ? (
                <>
                  <div className="grid grid-cols-2 rounded-lg border border-[#2b2119]/20 bg-[#efe0c8]/70 p-0.5 text-xs font-typewriter">
                    <button
                      type="button"
                      onClick={() => setAuthTab("signin")}
                      className={[
                        "rounded py-1 cursor-pointer",
                        authTab === "signin"
                          ? "bg-[#2b2119] text-[#f6ead6]"
                          : "text-[#6e5c4d]",
                      ].join(" ")}
                    >
                      邮箱登录
                    </button>
                    <button
                      type="button"
                      onClick={() => setAuthTab("signup")}
                      className={[
                        "rounded py-1 cursor-pointer",
                        authTab === "signup"
                          ? "bg-[#2b2119] text-[#f6ead6]"
                          : "text-[#6e5c4d]",
                      ].join(" ")}
                    >
                      新用户注册
                    </button>
                  </div>

                  <form onSubmit={handleAuthSubmit} className="space-y-2">
                    {authTab === "signup" && (
                      <input
                        type="text"
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="昵称（如：冰美式脑袋）"
                        className="w-full rounded-md border border-[#2b2119]/20 bg-[#fdf8ee] px-3 py-1.5 text-xs focus:outline-none"
                      />
                    )}
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="邮箱地址"
                      className="w-full rounded-md border border-[#2b2119]/20 bg-[#fdf8ee] px-3 py-1.5 text-xs focus:outline-none"
                    />
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="密码（至少 6 位）"
                      className="w-full rounded-md border border-[#2b2119]/20 bg-[#fdf8ee] px-3 py-1.5 text-xs focus:outline-none"
                    />
                    {authMsg && (
                      <p className="text-[11px] text-[#b93829]">{authMsg}</p>
                    )}
                    <button
                      type="submit"
                      disabled={authLoading}
                      className="w-full rounded-full bg-[#2b2119] py-2 text-xs font-typewriter text-[#f6ead6] disabled:opacity-40 cursor-pointer"
                    >
                      {authLoading
                        ? "处理中..."
                        : authTab === "signin"
                        ? "登录同步我的饮品单"
                        : "注册我的独立账号"}
                    </button>
                  </form>
                </>
              ) : (
                <p className="text-[11px] leading-relaxed text-[#6e5c4d]">
                  当前未配置 <code className="font-typewriter">NEXT_PUBLIC_SUPABASE_URL</code>，所以正运行在零配置本地体验模式。部署到 Vercel 并填入 Supabase 环境变量 + 运行项目里的{" "}
                  <code className="font-typewriter">supabase/schema.sql</code> 后，即可自动开启邮箱注册、云端照片同步和真实好友圈！
                </p>
              )}
            </div>
          )}

          {/* 3. AI 深度水彩重绘多服务商设置 */}
          <div className="rounded-xl border border-[#2b2119]/20 bg-[#faf1e2]/90 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 font-typewriter text-xs font-bold text-[#2b2119]">
                <Sparkles className="w-3.5 h-3.5 text-[#b93829]" />
                AI 深度水彩重绘（可选）
              </span>
              <span className="font-typewriter text-[10px] text-[#4c6444]">
                「水彩质感贴纸」永久免费
              </span>
            </div>

            <p className="text-[11px] text-[#6e5c4d] leading-relaxed">
              平时用免费的<strong>「水彩质感贴纸 / 实拍抠图」</strong>无需任何 Key。如果想体验 AI 深度重绘，推荐国内支持支付宝的服务商（几分～1毛多/张）：
            </p>

            {/* 服务商切换 */}
            <div className="grid grid-cols-3 gap-1.5 font-typewriter text-[11px]">
              {(
                [
                  { id: "dashscope", label: "阿里云百炼", hint: "支付宝 · 推荐" },
                  { id: "siliconflow", label: "硅基流动", hint: "支付宝 · 低价" },
                  { id: "gemini", label: "Gemini", hint: "需外币 Billing" },
                ] as const
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setAiProvider(p.id)}
                  className={[
                    "rounded-lg border px-2 py-1.5 text-center transition-colors cursor-pointer",
                    aiProvider === p.id
                      ? "border-[#2b2119] bg-[#2b2119] text-[#f6ead6]"
                      : "border-[#2b2119]/20 bg-[#fdf8ee] text-[#5e4c3e]",
                  ].join(" ")}
                >
                  <div className="font-bold">{p.label}</div>
                  <div className="text-[9px] opacity-80">{p.hint}</div>
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Key className="w-3.5 h-3.5 text-[#8c7866] absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  value={customKey}
                  onChange={(e) => setCustomKey(e.target.value)}
                  placeholder={
                    aiProvider === "dashscope"
                      ? "sk-...（阿里云百炼 API Key）"
                      : aiProvider === "siliconflow"
                      ? "sk-...（硅基流动 API Key）"
                      : "AIza...（Google Gemini Key）"
                  }
                  className="w-full rounded-md border border-[#2b2119]/20 bg-[#fdf8ee] pl-8 pr-2.5 py-1.5 text-xs font-typewriter focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={handleSaveKey}
                className="rounded-md bg-[#2b2119] px-3 py-1.5 text-xs font-typewriter text-[#f6ead6] cursor-pointer"
              >
                {keySaved ? "已保存" : "保存"}
              </button>
            </div>
          </div>

          {/* 4. 备份与数据工具 */}
          <div className="flex items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={onExportJson}
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#2b2119]/25 bg-[#faf1e2] py-2 text-xs font-typewriter text-[#3f3024] hover:bg-[#2b2119] hover:text-[#f6ead6] transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              导出 JSON 备份
            </button>
            {profile.isDemo && (
              <button
                type="button"
                onClick={() => {
                  if (window.confirm("重置后将恢复初始示例数据，确定吗？")) {
                    onResetDemo();
                    onClose();
                  }
                }}
                className="inline-flex items-center justify-center gap-1 rounded-lg border border-[#b93829]/25 bg-[#faf1e2] px-3 py-2 text-xs font-typewriter text-[#b93829] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                重置示例
              </button>
            )}
          </div>

          <p className="text-center font-typewriter text-[10px] text-[#9c8876] flex items-center justify-center gap-1 pt-1">
            <User className="w-3 h-3" />
            iPhone Safari 点底部「分享 → 添加到主屏幕」即可像原生 App 一样使用
          </p>
        </div>
      </div>
    </div>
  );
}

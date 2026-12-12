# CupNote · 纸上饮品单

一款「想记就记」的手机优先饮品打卡手账 PWA（咖啡为主，奶茶/茶饮/特调/果汁等所有饮品皆可），以复古独立咖啡馆手印纸质菜单（Paper Menu）为视觉核心。

## 核心特性
- **纸质菜单图鉴墙**：暖奶油做旧纸纹 + 细黑墨线边框 + 倾斜复古红/蓝 `HOT`/`ICED` 与 `自制`/`店里` 印章 + 打字机风味短评 + 红字价格。
- **双轨视觉（原图 + AI 水彩插画杯）**：单条最多传 4 张实拍图，首图自动后台调用 Gemini Image API 生成统一日系手账水彩杯并融进纸纹背景；支持一键切换「手绘菜单 / 实拍图鉴」与重绘。
- **10 秒极速打卡 + 可选展开**：默认只填核心项即可保存；展开可记价格、甜度、风味标签、配料备注；选「自制 + 咖啡」自动浮现冲煮参数与轻量「我的豆单」；选「店里」自动联想历史门店并支持一键跳苹果地图/高德搜店。
- **贴纸月历 & 零压力回顾**：月历格直接贴满喝过的饮品水彩贴纸；统计页用咖啡馆小票风格回顾自制 vs 店里比例、月度花费、必再喝红榜与去过的店。
- **个人记录为主，朋友也能用**：开箱即带免登录本地体验模式；接入 Supabase 后支持邮箱注册独立账号，并可凭邀请码创建/加入私密小圈子，按单条控制「仅自己可见 / 同步到指定圈子」，支持干杯点赞与评论。

## 本地运行

```bash
npm install
npm run dev
```

打开 `http://localhost:3000` 即可在**免登录本地体验模式**下直接使用全部交互。

## 个人免费上线指南（Vercel + Supabase + Gemini）

1. **创建 Supabase 项目（免费）**
   - 打开 [supabase.com](https://supabase.com) 新建项目。
   - 进入 **SQL Editor**，完整粘贴并执行 [`supabase/schema.sql`](./supabase/schema.sql)（自动建表、开启 RLS 权限并创建 `drink-media` 图片存储桶）。
   - 在 **Project Settings → API** 复制 `Project URL` 和 `anon public key`。

2. **获取 Gemini API Key（可选，用于实拍转水彩插画）**
   - 在 [Google AI Studio](https://aistudio.google.com/apikey) 创建 API Key。
   - 默认通过环境变量 `AI_MONTHLY_LIMIT_PER_USER=30` 限制每位用户每月 30 张免费额度；用户也可在 App 右上角设置里填入自己的个人 Key 解锁无限生成。

3. **免费部署到 Vercel**
   - 推送到 GitHub 后在 Vercel 导入项目，按 `.env.example` 填入环境变量即可发布。
   - 发布后把网址发给朋友，iPhone Safari 点击底部分享 → **「添加到主屏幕」** 即可像原生 App 一样使用。

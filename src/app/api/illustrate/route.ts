import { NextRequest, NextResponse } from "next/server";
import { getSupabaseServerClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const maxDuration = 45;

const DEFAULT_MONTHLY_LIMIT = Number(process.env.AI_MONTHLY_LIMIT_PER_USER || 30);

type Provider = "dashscope" | "siliconflow" | "gemini";

function buildPrompt(
  style: "watercolor" | "cutout",
  drinkName: string,
  temp: string,
  category: string,
  lang: "zh" | "en" = "en"
) {
  if (lang === "zh") {
    if (style === "cutout") {
      return `精准抠出图片中这杯「${drinkName || "饮品"}」主体，完全保留原图杯型、液面、配料与真实质感，彻底去除背景桌面、人手和阴影，放在纯白背景（#FFFFFF）正中央，四周留白约12%，不要加任何文字或边框。`;
    }
    return `将图片中这杯「${drinkName || "饮品"}」严格按原图构图、杯型、配色与配料，重绘成日系独立咖啡馆手账水彩与彩铅手绘插画风格，柔和颜料颗粒感与细腻手绘轮廓，只保留单个饮品主体居中放置在纯白背景（#FFFFFF）上，四周留白约14%，完全去除桌面背景、阴影、人手与任何文字边框。`;
  }

  if (style === "cutout") {
    return [
      "Extract and isolate ONLY the exact single drink cup shown in the reference photo onto a pure solid bright white background (#FFFFFF).",
      `Drink context: "${drinkName || "beverage"}" (${temp === "hot" ? "hot" : "iced"}).`,
      "- Keep the EXACT real-photo cup shape, liquid color, ice, foam, toppings, and details. Do NOT replace it with a different cup.",
      "- Completely remove table, hands, background clutter, shadows, text, and borders.",
      "- Pure solid #FFFFFF background with ~12% clean white margin around the centered cup.",
    ].join("\n");
  }

  return [
    "Create a faithful Japanese stationery watercolor and soft colored-pencil illustration of ONLY the EXACT single drink shown in the reference photo.",
    `Drink context: "${drinkName || "craft beverage"}" (${temp === "hot" ? "hot" : "iced"}, category: ${category || "drink"}).`,
    "- Faithfully reproduce the EXACT cup/bowl silhouette, liquid layering, colors, foam, ice cubes, toppings, and garnish from the reference photo.",
    "- Warm artisanal Tokyo independent cafe paper menu watercolor style with delicate pigment granulation and gentle hand-drawn contours.",
    "- PURE SOLID BRIGHT WHITE BACKGROUND (#FFFFFF) with ZERO background shadow, ZERO table, ZERO hands, ZERO props, ZERO border, ZERO text.",
    "- Center cleanly in a 1:1 square with ~14% clean white margin on all sides.",
  ].join("\n");
}

async function fetchRemoteImageAsDataUrl(url: string): Promise<string> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`拉取生成图片失败 (${res.status})`);
  const contentType = res.headers.get("content-type") || "image/png";
  const buf = Buffer.from(await res.arrayBuffer());
  return `data:${contentType};base64,${buf.toString("base64")}`;
}

/**
 * 1. 阿里云百炼 DashScope (qwen-image-edit) — 国内直连、支持支付宝、约 ¥0.1–0.2/张
 */
async function callDashScope(params: {
  apiKey: string;
  dataUrl: string;
  prompt: string;
}): Promise<{ ok: true; dataUrl: string } | { ok: false; status: number; message: string }> {
  const model = process.env.DASHSCOPE_IMAGE_MODEL || "qwen-image-edit";
  const res = await fetch(
    "https://dashscope.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${params.apiKey}`,
      },
      body: JSON.stringify({
        model,
        input: {
          messages: [
            {
              role: "user",
              content: [{ image: params.dataUrl }, { text: params.prompt }],
            },
          ],
        },
        parameters: {
          negative_prompt: "文字, 边框, 桌面, 人手, 阴影, 杂乱背景, 水印",
          watermark: false,
        },
      }),
    }
  );

  if (!res.ok) {
    const txt = await res.text();
    return {
      ok: false,
      status: res.status,
      message:
        res.status === 401
          ? "阿里云百炼 API Key 无效，请检查设置中的 Key。"
          : `阿里云百炼生图暂不可用（${res.status}）：${txt.slice(0, 120)}`,
    };
  }

  const json = await res.json();
  const content = json?.output?.choices?.[0]?.message?.content;
  const imgUrl = Array.isArray(content)
    ? content.find((c: { image?: string }) => c?.image)?.image
    : undefined;

  if (!imgUrl) {
    return {
      ok: false,
      status: 500,
      message: "阿里云百炼未返回图片结果，请稍后重试。",
    };
  }

  const outDataUrl = await fetchRemoteImageAsDataUrl(imgUrl);
  return { ok: true, dataUrl: outDataUrl };
}

/**
 * 2. 硅基流动 SiliconFlow (Qwen-Image-Edit / FLUX Kontext) — 支付宝充值、低至几分钱/张
 */
async function callSiliconFlow(params: {
  apiKey: string;
  dataUrl: string;
  prompt: string;
}): Promise<{ ok: true; dataUrl: string } | { ok: false; status: number; message: string }> {
  const model = process.env.SILICONFLOW_IMAGE_MODEL || "Qwen/Qwen-Image-Edit-2509";
  const res = await fetch("https://api.siliconflow.cn/v1/images/generations", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${params.apiKey}`,
    },
    body: JSON.stringify({
      model,
      prompt: params.prompt,
      image: params.dataUrl,
      image_size: "1024x1024",
    }),
  });

  if (!res.ok) {
    const txt = await res.text();
    return {
      ok: false,
      status: res.status,
      message:
        res.status === 401
          ? "硅基流动 API Key 无效，请检查设置中的 Key。"
          : res.status === 402 || res.status === 429
          ? "硅基流动余额不足或触发限频，请检查账号余额（或改用免费水彩滤镜）。"
          : `硅基流动生图暂不可用（${res.status}）：${txt.slice(0, 120)}`,
    };
  }

  const json = await res.json();
  const imgUrl = json?.images?.[0]?.url || json?.data?.[0]?.url;
  const b64 = json?.data?.[0]?.b64_json;

  if (b64) {
    return { ok: true, dataUrl: `data:image/png;base64,${b64}` };
  }
  if (!imgUrl) {
    return {
      ok: false,
      status: 500,
      message: "硅基流动未返回图片结果，请稍后重试。",
    };
  }

  const outDataUrl = await fetchRemoteImageAsDataUrl(imgUrl);
  return { ok: true, dataUrl: outDataUrl };
}

/**
 * 3. Google Gemini Image Generation
 */
async function callGemini(params: {
  apiKey: string;
  base64: string;
  mimeType: string;
  prompt: string;
}): Promise<{ ok: true; dataUrl: string } | { ok: false; status: number; message: string }> {
  const model = process.env.GEMINI_IMAGE_MODEL || "gemini-2.5-flash-image";
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(params.apiKey)}`;

  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [
        {
          role: "user",
          parts: [
            { text: params.prompt },
            { inlineData: { mimeType: params.mimeType, data: params.base64 } },
          ],
        },
      ],
      generationConfig: { responseModalities: ["IMAGE", "TEXT"] },
    }),
  });

  if (!res.ok) {
    if (res.status === 429) {
      return {
        ok: false,
        status: 429,
        message:
          "Gemini Free tier 当前生图额度为 0（429）。你可以改用免费的「水彩质感贴纸」，或在设置切到国内低价的阿里云百炼 / 硅基流动。",
      };
    }
    return {
      ok: false,
      status: res.status,
      message: `Gemini 生图暂不可用（${res.status}），已保留你的实拍原图。`,
    };
  }

  const data = await res.json();
  const parts = data?.candidates?.[0]?.content?.parts || [];
  const imagePart = parts.find(
    (p: { inlineData?: { data?: string; mimeType?: string } }) =>
      p?.inlineData?.data
  );

  if (!imagePart?.inlineData?.data) {
    return {
      ok: false,
      status: 500,
      message: "Gemini 未返回图像，已保留你的实拍原图，可稍后重试。",
    };
  }

  const outMime = imagePart.inlineData.mimeType || "image/png";
  return {
    ok: true,
    dataUrl: `data:${outMime};base64,${imagePart.inlineData.data}`,
  };
}

function resolveServerProvider(): { provider: Provider; key: string } | null {
  if (process.env.DASHSCOPE_API_KEY?.trim()) {
    return { provider: "dashscope", key: process.env.DASHSCOPE_API_KEY.trim() };
  }
  if (process.env.SILICONFLOW_API_KEY?.trim()) {
    return { provider: "siliconflow", key: process.env.SILICONFLOW_API_KEY.trim() };
  }
  if (process.env.GEMINI_API_KEY?.trim()) {
    return { provider: "gemini", key: process.env.GEMINI_API_KEY.trim() };
  }
  return null;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      imageBase64,
      mimeType = "image/jpeg",
      drinkName = "",
      temp = "iced",
      category = "coffee",
      style = "watercolor",
      provider: requestedProvider,
      customApiKey = "",
    } = body as {
      imageBase64?: string;
      mimeType?: string;
      drinkName?: string;
      temp?: string;
      category?: string;
      style?: "watercolor" | "cutout";
      provider?: Provider;
      customApiKey?: string;
    };

    if (!imageBase64) {
      return NextResponse.json(
        { mode: "unavailable", reason: "MISSING_IMAGE", message: "缺少实拍饮品图片" },
        { status: 400 }
      );
    }

    const userKey = customApiKey?.trim();
    const serverConfig = resolveServerProvider();

    const activeProvider: Provider | null = userKey
      ? requestedProvider || "dashscope"
      : serverConfig?.provider || null;
    const activeKey = userKey || serverConfig?.key || "";

    if (!activeKey || !activeProvider) {
      return NextResponse.json(
        {
          mode: "unavailable",
          reason: "NO_API_KEY",
          message:
            "暂未配置 AI 生图 API Key。可直接免费使用「水彩质感贴纸」，或在设置填入阿里云百炼 / 硅基流动 / Gemini Key。",
        },
        { status: 200 }
      );
    }

    // 服务端 Key 配额统计
    let usedThisMonth: number | null = null;
    const currentMonth = new Date().toISOString().slice(0, 7);
    const supabase = await getSupabaseServerClient();

    if (!userKey && supabase) {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("monthly_ai_used, monthly_ai_month")
          .eq("id", user.id)
          .single();

        const currentUsed =
          profile?.monthly_ai_month === currentMonth
            ? profile.monthly_ai_used || 0
            : 0;

        if (currentUsed >= DEFAULT_MONTHLY_LIMIT) {
          return NextResponse.json(
            {
              mode: "unavailable",
              reason: "QUOTA_EXCEEDED",
              monthlyUsed: currentUsed,
              monthlyLimit: DEFAULT_MONTHLY_LIMIT,
              message: `本月免费 AI 重绘额度（${DEFAULT_MONTHLY_LIMIT} 张）已用完，可改用免费的「水彩质感贴纸」，或在设置填入个人 API Key。`,
            },
            { status: 200 }
          );
        }
        usedThisMonth = currentUsed;
      }
    }

    const dataUrl = `data:${mimeType};base64,${imageBase64}`;
    let result:
      | { ok: true; dataUrl: string }
      | { ok: false; status: number; message: string };

    if (activeProvider === "dashscope") {
      result = await callDashScope({
        apiKey: activeKey,
        dataUrl,
        prompt: buildPrompt(style, drinkName, temp, category, "zh"),
      });
    } else if (activeProvider === "siliconflow") {
      result = await callSiliconFlow({
        apiKey: activeKey,
        dataUrl,
        prompt: buildPrompt(style, drinkName, temp, category, "zh"),
      });
    } else {
      result = await callGemini({
        apiKey: activeKey,
        base64: imageBase64,
        mimeType,
        prompt: buildPrompt(style, drinkName, temp, category, "en"),
      });
    }

    if (!result.ok) {
      return NextResponse.json(
        {
          mode: "unavailable",
          reason: "UPSTREAM_ERROR",
          status: result.status,
          message: result.message,
        },
        { status: 200 }
      );
    }

    if (!userKey && supabase && usedThisMonth !== null) {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        await supabase
          .from("profiles")
          .update({
            monthly_ai_used: usedThisMonth + 1,
            monthly_ai_month: currentMonth,
          })
          .eq("id", user.id);
      }
    }

    return NextResponse.json({
      mode: "ai",
      provider: activeProvider,
      style,
      illustrationDataUrl: result.dataUrl,
      monthlyUsed: usedThisMonth !== null ? usedThisMonth + 1 : undefined,
      monthlyLimit: DEFAULT_MONTHLY_LIMIT,
    });
  } catch (err) {
    return NextResponse.json(
      {
        mode: "unavailable",
        reason: "SERVER_EXCEPTION",
        message:
          err instanceof Error
            ? `生成出现异常：${err.message}`
            : "生成出现异常，已保留你的实拍原图。",
      },
      { status: 200 }
    );
  }
}

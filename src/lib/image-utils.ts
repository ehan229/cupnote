/**
 * 客户端图片压缩：把手机高分辨率照片压成轻量 JPEG，
 * 既能加速抠图与 AI 重绘，也省下 Supabase Storage 与本地缓存空间。
 */
export async function compressImageFile(
  file: File,
  maxDimension = 768,
  quality = 0.78
): Promise<{ dataUrl: string; base64: string; mimeType: string }> {
  const bitmapUrl = URL.createObjectURL(file);
  const canvas = document.createElement("canvas");
  try {
    const img = await loadHtmlImage(bitmapUrl);
    let { width, height } = img;
    if (width > maxDimension || height > maxDimension) {
      if (width >= height) {
        height = Math.round((height / width) * maxDimension);
        width = maxDimension;
      } else {
        width = Math.round((width / height) * maxDimension);
        height = maxDimension;
      }
    }

    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas context unavailable");

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    const mimeType = "image/jpeg";
    const dataUrl = canvas.toDataURL(mimeType, quality);
    const base64 = dataUrl.split(",")[1] || "";
    return { dataUrl, base64, mimeType };
  } finally {
    canvas.width = 0;
    canvas.height = 0;
    URL.revokeObjectURL(bitmapUrl);
  }
}

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const el = new Image();
    if (!src.startsWith("data:") && !src.startsWith("blob:")) {
      el.crossOrigin = "anonymous";
    }
    el.onload = () => resolve(el);
    el.onerror = reject;
    el.src = src;
  });
}

/**
 * 裁剪透明图多余留白并居中放入 512×512 透明画布，让每个杯子在纸质菜单里比例统一。
 */
function trimAndCenterTransparentCanvas(
  sourceCanvas: HTMLCanvasElement,
  targetSize = 512
): string {
  const w = sourceCanvas.width;
  const h = sourceCanvas.height;
  const ctx = sourceCanvas.getContext("2d");
  if (!ctx) return sourceCanvas.toDataURL("image/png");

  const { data } = ctx.getImageData(0, 0, w, h);
  let minX = w;
  let minY = h;
  let maxX = 0;
  let maxY = 0;
  let found = false;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const alpha = data[(y * w + x) * 4 + 3];
      if (alpha > 18) {
        found = true;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (!found) {
    return sourceCanvas.toDataURL("image/png");
  }

  const pad = 10;
  const sx = Math.max(0, minX - pad);
  const sy = Math.max(0, minY - pad);
  const sw = Math.min(w - sx, maxX - minX + 1 + pad * 2);
  const sh = Math.min(h - sy, maxY - minY + 1 + pad * 2);

  const out = document.createElement("canvas");
  out.width = targetSize;
  out.height = targetSize;
  const outCtx = out.getContext("2d");
  if (!outCtx) return sourceCanvas.toDataURL("image/png");

  const innerMax = targetSize * 0.9;
  const scale = Math.min(innerMax / sw, innerMax / sh);
  const dw = Math.round(sw * scale);
  const dh = Math.round(sh * scale);
  const dx = Math.round((targetSize - dw) / 2);
  const dy = Math.round((targetSize - dh) / 2);

  outCtx.imageSmoothingEnabled = true;
  outCtx.imageSmoothingQuality = "high";
  outCtx.drawImage(sourceCanvas, sx, sy, sw, sh, dx, dy, dw, dh);
  return out.toDataURL("image/png");
}

/**
 * 边缘泛洪去白底：把 AI 生成的白底插画精准扣成真透明 PNG，
 * 同时完好保留杯子内部的奶油、牛奶与高光白色！
 */
export async function knockoutWhiteBgToTransparentPng(
  imageDataUrl: string
): Promise<string> {
  const img = await loadHtmlImage(imageDataUrl);
  const maxDim = 640;
  let w = img.naturalWidth || img.width;
  let h = img.naturalHeight || img.height;
  if (w > maxDim || h > maxDim) {
    const ratio = Math.min(maxDim / w, maxDim / h);
    w = Math.round(w * ratio);
    h = Math.round(h * ratio);
  }

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return imageDataUrl;

  ctx.drawImage(img, 0, 0, w, h);
  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;

  const visited = new Uint8Array(w * h);
  const isBg = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;

  const isBgCandidate = (idx: number) => {
    const o = idx * 4;
    const r = d[o];
    const g = d[o + 1];
    const b = d[o + 2];
    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    return r > 232 && g > 232 && b > 232 && maxC - minC < 22;
  };

  const enqueue = (x: number, y: number) => {
    const idx = y * w + x;
    if (!visited[idx] && isBgCandidate(idx)) {
      visited[idx] = 1;
      queue[tail++] = idx;
    }
  };

  for (let x = 0; x < w; x++) {
    enqueue(x, 0);
    enqueue(x, h - 1);
  }
  for (let y = 0; y < h; y++) {
    enqueue(0, y);
    enqueue(w - 1, y);
  }

  while (head < tail) {
    const idx = queue[head++];
    isBg[idx] = 1;
    const x = idx % w;
    const y = (idx - x) / w;
    if (x > 0) enqueue(x - 1, y);
    if (x < w - 1) enqueue(x + 1, y);
    if (y > 0) enqueue(x, y - 1);
    if (y < h - 1) enqueue(x, y + 1);
  }

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      const o = idx * 4;
      if (isBg[idx]) {
        d[o + 3] = 0;
      } else {
        // 柔和抗锯齿边缘羽化
        const touchesBg =
          (x > 0 && isBg[idx - 1]) ||
          (x < w - 1 && isBg[idx + 1]) ||
          (y > 0 && isBg[idx - w]) ||
          (y < h - 1 && isBg[idx + w]);
        if (touchesBg) {
          const lum = (d[o] + d[o + 1] + d[o + 2]) / 3;
          if (lum > 205) {
            d[o + 3] = Math.round(Math.max(0, Math.min(255, ((248 - lum) / 43) * 255)));
          }
        }
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);
  return trimAndCenterTransparentCanvas(canvas, 512);
}

/**
 * 裁剪已有透明 PNG 的多余空白并居中到 440×440 贴纸画布，并主动释放画布内存（防手机 Safari OOM）
 */
export async function trimTransparentPngDataUrl(
  pngDataUrl: string,
  targetSize = 440
): Promise<string> {
  const img = await loadHtmlImage(pngDataUrl);
  const canvas = document.createElement("canvas");
  try {
    canvas.width = img.naturalWidth || img.width;
    canvas.height = img.naturalHeight || img.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return pngDataUrl;
    ctx.drawImage(img, 0, 0);
    return trimAndCenterTransparentCanvas(canvas, targetSize);
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}

export function isMobileBrowser(): boolean {
  if (typeof navigator === "undefined") return false;
  return /iPhone|iPad|iPod|Android|Mobile/i.test(navigator.userAgent);
}

/**
 * 零依赖轻量边缘去背（适用于 Vercel 云端 + 手机端免 Key 免费运行，~80ms 零内存压力）：
 * 采样照片四边边缘的桌面/背景色，从边缘泛洪剥离背景，同时对中心饮品区域做前景保护与边缘羽化。
 */
export async function lightweightEdgeCutout(
  photoDataUrl: string,
  targetSize = 440
): Promise<string> {
  const img = await loadHtmlImage(photoDataUrl);
  const maxDim = 440;
  let w = img.naturalWidth || img.width;
  let h = img.naturalHeight || img.height;
  if (w > maxDim || h > maxDim) {
    const ratio = Math.min(maxDim / w, maxDim / h);
    w = Math.max(1, Math.round(w * ratio));
    h = Math.max(1, Math.round(h * ratio));
  }

  const canvas = document.createElement("canvas");
  try {
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return photoDataUrl;

    ctx.drawImage(img, 0, 0, w, h);
    const imgData = ctx.getImageData(0, 0, w, h);
    const d = imgData.data;

    // 1. 采样四边 4px 边框区域计算背景基准色（使用中位数/均值近似桌面主色）
    let sumR = 0;
    let sumG = 0;
    let sumB = 0;
    let borderCount = 0;
    const borderSamples: number[] = [];

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (x < 4 || x >= w - 4 || y < 4 || y >= h - 4) {
          const o = (y * w + x) * 4;
          sumR += d[o];
          sumG += d[o + 1];
          sumB += d[o + 2];
          borderSamples.push(d[o], d[o + 1], d[o + 2]);
          borderCount++;
        }
      }
    }

    const bgR = sumR / Math.max(1, borderCount);
    const bgG = sumG / Math.max(1, borderCount);
    const bgB = sumB / Math.max(1, borderCount);

    // 估算背景自身纹理波动（如大理石纹路）
    let varSum = 0;
    for (let i = 0; i < borderSamples.length; i += 3) {
      const dr = borderSamples[i] - bgR;
      const dg = borderSamples[i + 1] - bgG;
      const db = borderSamples[i + 2] - bgB;
      varSum += Math.sqrt(dr * dr + dg * dg + db * db);
    }
    const bgSpread = varSum / Math.max(1, borderCount);
    const threshold = Math.min(68, Math.max(34, bgSpread * 2.1 + 26));

    // 2. 从四边边缘向外泛洪查找连通背景像素
    const visited = new Uint8Array(w * h);
    const isBg = new Uint8Array(w * h);
    const queue = new Int32Array(w * h);
    let head = 0;
    let tail = 0;

    const colorDistToBg = (idx: number) => {
      const o = idx * 4;
      const dr = d[o] - bgR;
      const dg = d[o + 1] - bgG;
      const db = d[o + 2] - bgB;
      return Math.sqrt(dr * dr + dg * dg + db * db);
    };

    const enqueue = (x: number, y: number, refIdx: number) => {
      const idx = y * w + x;
      if (visited[idx]) return;
      const distGlobal = colorDistToBg(idx);
      const o = idx * 4;
      const ro = refIdx * 4;
      const distLocal = Math.sqrt(
        (d[o] - d[ro]) ** 2 + (d[o + 1] - d[ro + 1]) ** 2 + (d[o + 2] - d[ro + 2]) ** 2
      );
      if (distGlobal < threshold && distLocal < 34) {
        visited[idx] = 1;
        queue[tail++] = idx;
      }
    };

    for (let x = 0; x < w; x++) {
      const top = x;
      const bot = (h - 1) * w + x;
      if (colorDistToBg(top) < threshold * 1.15) {
        visited[top] = 1;
        queue[tail++] = top;
      }
      if (colorDistToBg(bot) < threshold * 1.15) {
        visited[bot] = 1;
        queue[tail++] = bot;
      }
    }
    for (let y = 0; y < h; y++) {
      const left = y * w;
      const right = y * w + (w - 1);
      if (!visited[left] && colorDistToBg(left) < threshold * 1.15) {
        visited[left] = 1;
        queue[tail++] = left;
      }
      if (!visited[right] && colorDistToBg(right) < threshold * 1.15) {
        visited[right] = 1;
        queue[tail++] = right;
      }
    }

    while (head < tail) {
      const idx = queue[head++];
      isBg[idx] = 1;
      const x = idx % w;
      const y = (idx - x) / w;
      if (x > 0) enqueue(x - 1, y, idx);
      if (x < w - 1) enqueue(x + 1, y, idx);
      if (y > 0) enqueue(x, y - 1, idx);
      if (y < h - 1) enqueue(x, y + 1, idx);
    }

    // 3. 应用透明通道与 1px 柔和边缘羽化
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = y * w + x;
        const o = idx * 4;
        if (isBg[idx]) {
          d[o + 3] = 0;
        } else {
          const touchesBg =
            (x > 0 && isBg[idx - 1]) ||
            (x < w - 1 && isBg[idx + 1]) ||
            (y > 0 && isBg[idx - w]) ||
            (y < h - 1 && isBg[idx + w]);
          if (touchesBg) {
            const dist = colorDistToBg(idx);
            if (dist < threshold * 1.25) {
              d[o + 3] = Math.round(
                Math.max(40, Math.min(255, ((dist - threshold * 0.65) / (threshold * 0.6)) * 255))
              );
            }
          }
        }
      }
    }

    ctx.putImageData(imgData, 0, 0);
    return trimAndCenterTransparentCanvas(canvas, targetSize);
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}

/**
 * 免费离线日系手账水彩质感滤镜（¥0 · ~150ms）：
 * 1) Kuwahara 保边水彩笔触平滑（消除照片数码噪点，保留水果/奶盖/杯口清晰边缘）
 * 2) 柔和日系暖调水彩颜料映射（微提暗部通透感 + 轻度暖纸色调）
 * 3) Sobel 极细棕墨手绘轮廓线（营造 Tokyo 咖啡馆纸质菜单的墨线+水彩手绘味）
 * 4) 保持原抠图的平滑透明通道
 */
export async function applyWatercolorFilterToCutout(
  cutoutPngDataUrl: string
): Promise<string> {
  const img = await loadHtmlImage(cutoutPngDataUrl);
  const size = Math.min(440, Math.max(img.naturalWidth || 440, img.naturalHeight || 440));
  const canvas = document.createElement("canvas");
  try {
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) return cutoutPngDataUrl;

    ctx.clearRect(0, 0, size, size);
    ctx.drawImage(img, 0, 0, size, size);

    const srcData = ctx.getImageData(0, 0, size, size);
    const src = srcData.data;
    const out = new Uint8ClampedArray(src.length);

    const w = size;
    const h = size;
    const radius = 3;

    // 预计算亮度表方便快速算方差与轮廓
    const lum = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) {
      const o = i * 4;
      lum[i] = 0.299 * src[o] + 0.587 * src[o + 1] + 0.114 * src[o + 2];
    }

    // Step 1: Kuwahara 保边水彩笔触化（仅计算非透明像素，极快）
    const painted = new Uint8ClampedArray(src.length);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = y * w + x;
        const o = idx * 4;
        const alpha = src[o + 3];
        if (alpha < 12) {
          painted[o + 3] = 0;
          continue;
        }

        let bestVar = Infinity;
        let bestR = src[o];
        let bestG = src[o + 1];
        let bestB = src[o + 2];

        // 四个象限 [-r..0, -r..0], [0..r, -r..0], [-r..0, 0..r], [0..r, 0..r]
        for (let q = 0; q < 4; q++) {
          const x0 = q % 2 === 0 ? Math.max(0, x - radius) : x;
          const x1 = q % 2 === 0 ? x : Math.min(w - 1, x + radius);
          const y0 = q < 2 ? Math.max(0, y - radius) : y;
          const y1 = q < 2 ? y : Math.min(h - 1, y + radius);

          let sumR = 0;
          let sumG = 0;
          let sumB = 0;
          let sumL = 0;
          let sumL2 = 0;
          let count = 0;

          for (let yy = y0; yy <= y1; yy++) {
            const row = yy * w;
            for (let xx = x0; xx <= x1; xx++) {
              const ni = row + xx;
              const no = ni * 4;
              if (src[no + 3] < 24) continue;
              const l = lum[ni];
              sumR += src[no];
              sumG += src[no + 1];
              sumB += src[no + 2];
              sumL += l;
              sumL2 += l * l;
              count++;
            }
          }

          if (count > 0) {
            const meanL = sumL / count;
            const variance = sumL2 / count - meanL * meanL;
            if (variance < bestVar) {
              bestVar = variance;
              bestR = sumR / count;
              bestG = sumG / count;
              bestB = sumB / count;
            }
          }
        }

        // 与原色轻柔混合 82% 水彩笔触 + 18% 原细节，保留水果颗粒和层次感
        painted[o] = Math.round(bestR * 0.82 + src[o] * 0.18);
        painted[o + 1] = Math.round(bestG * 0.82 + src[o + 1] * 0.18);
        painted[o + 2] = Math.round(bestB * 0.82 + src[o + 2] * 0.18);
        painted[o + 3] = alpha;
      }
    }

    // 重新计算平滑后亮度供 Sobel 墨线描边使用
    const pLum = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) {
      const o = i * 4;
      pLum[i] = 0.299 * painted[o] + 0.587 * painted[o + 1] + 0.114 * painted[o + 2];
    }

    // Step 2: 暖调水彩通透感调色 + 轻微纸纹沉淀 + 极细棕墨手绘轮廓线
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = y * w + x;
        const o = idx * 4;
        const alpha = painted[o + 3];
        if (alpha < 12) {
          out[o + 3] = 0;
          continue;
        }

        let r = painted[o];
        let g = painted[o + 1];
        let b = painted[o + 2];

        // 柔和提亮暗部营造水彩透明感 + 轻度饱和增强
        const avg = (r + g + b) / 3;
        const satBoost = 1.15;
        r = avg + (r - avg) * satBoost;
        g = avg + (g - avg) * satBoost;
        b = avg + (b - avg) * satBoost;

        // 暖纸水彩基调（暗部微微抬高，避免死黑；高光带一点奶油暖感）
        r = r * 0.93 + 22;
        g = g * 0.92 + 18;
        b = b * 0.88 + 14;

        // 有机水彩颜料微颗粒（确定性伪噪点，模拟纸纤维吸色）
        const grain =
          ((Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1) * 9 - 4.5;
        r += grain;
        g += grain * 0.9;
        b += grain * 0.7;

        // Sobel 细腻手绘棕墨轮廓线
        if (x > 0 && x < w - 1 && y > 0 && y < h - 1) {
          const gx =
            -pLum[(y - 1) * w + (x - 1)] +
            pLum[(y - 1) * w + (x + 1)] -
            2 * pLum[y * w + (x - 1)] +
            2 * pLum[y * w + (x + 1)] -
            pLum[(y + 1) * w + (x - 1)] +
            pLum[(y + 1) * w + (x + 1)];
          const gy =
            -pLum[(y - 1) * w + (x - 1)] -
            2 * pLum[(y - 1) * w + x] -
            pLum[(y - 1) * w + (x + 1)] +
            pLum[(y + 1) * w + (x - 1)] +
            2 * pLum[(y + 1) * w + x] +
            pLum[(y + 1) * w + (x + 1)];
          const edge = Math.sqrt(gx * gx + gy * gy);
          if (edge > 58) {
            const inkStrength = Math.min(0.32, ((edge - 58) / 220) * 0.34);
            // 暖咖啡棕墨线 (#443022)
            r = r * (1 - inkStrength) + 68 * inkStrength;
            g = g * (1 - inkStrength) + 48 * inkStrength;
            b = b * (1 - inkStrength) + 34 * inkStrength;
          }
        }

        out[o] = Math.max(0, Math.min(255, Math.round(r)));
        out[o + 1] = Math.max(0, Math.min(255, Math.round(g)));
        out[o + 2] = Math.max(0, Math.min(255, Math.round(b)));
        out[o + 3] = alpha;
      }
    }

    ctx.putImageData(new ImageData(out, w, h), 0, 0);
    return canvas.toDataURL("image/png");
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}

/**
 * 浏览器端免 API Key 实拍抠图贴纸（带超时保护，绝不无限卡死）：
 * 使用 @imgly/background-removal 在本地分割出杯子主体，输出干净的 512×512 透明 PNG 贴纸。
 */
export async function cutoutDrinkPhotoToSticker(
  photoDataUrl: string,
  onProgress?: (stage: string, pct: number) => void,
  timeoutMs = 45000
): Promise<string> {
  onProgress?.("正在准备抠图引擎...", 5);
  const { removeBackground } = await import("@imgly/background-removal");

  const srcRes = await fetch(photoDataUrl);
  const srcBlob = await srcRes.blob();

  const outBlob = await Promise.race([
    removeBackground(srcBlob, {
      model: "isnet_quint8",
      output: {
        format: "image/png",
        quality: 0.9,
      },
      progress: (key: string, current: number, total: number) => {
        if (onProgress && total > 0) {
          const pct = Math.min(98, Math.round((current / total) * 100));
          const label = key.includes("fetch")
            ? `首次加载抠图模型 ${pct}%`
            : `正在抠出饮品主体 ${pct}%`;
          onProgress(label, pct);
        }
      },
    }),
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error("BROWSER_CUTOUT_TIMEOUT")), timeoutMs)
    ),
  ]);

  onProgress?.("正在整理透明贴纸边缘...", 99);
  const blobUrl = URL.createObjectURL(outBlob);
  try {
    const img = await loadHtmlImage(blobUrl);
    const canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth || img.width;
    canvas.height = img.naturalHeight || img.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Canvas unavailable");
    }
    ctx.drawImage(img, 0, 0);
    return trimAndCenterTransparentCanvas(canvas, 512);
  } finally {
    URL.revokeObjectURL(blobUrl);
  }
}

export function dataUrlToBase64(dataUrl: string): {
  base64: string;
  mimeType: string;
} {
  const match = dataUrl.match(/^data:([^;]+);base64,(.*)$/);
  if (!match) {
    return { base64: dataUrl, mimeType: "image/jpeg" };
  }
  return { mimeType: match[1], base64: match[2] };
}

/**
 * 免 API Key 一键跳手机地图搜店（iOS 优先苹果地图，其他设备跳高德网页/App）
 */
export function buildStoreMapUrl(storeName: string, cityArea?: string): string {
  const query = encodeURIComponent([cityArea, storeName].filter(Boolean).join(" "));
  if (typeof navigator !== "undefined") {
    const ua = navigator.userAgent;
    const isApple = /iPhone|iPad|iPod|Macintosh/i.test(ua);
    if (isApple) {
      return `https://maps.apple.com/?q=${query}`;
    }
  }
  return `https://uri.amap.com/search?keyword=${query}`;
}

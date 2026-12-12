import { NextRequest, NextResponse } from "next/server";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { promises as fs } from "node:fs";
import path from "node:path";
import os from "node:os";

export const runtime = "nodejs";
export const maxDuration = 20;

const execFileAsync = promisify(execFile);

export async function POST(req: NextRequest) {
  const binaryPath = path.join(process.cwd(), "bin", "mac-cutout");

  try {
    await fs.access(binaryPath);
  } catch {
    return NextResponse.json({ mode: "unavailable", reason: "NO_LOCAL_ENGINE" });
  }

  const tmpDir = os.tmpdir();
  const id = `cupnote-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  let inPath = "";
  let outPath = "";

  try {
    const { imageBase64, mimeType = "image/jpeg" } = (await req.json()) as {
      imageBase64?: string;
      mimeType?: string;
    };

    if (!imageBase64) {
      return NextResponse.json(
        { mode: "unavailable", reason: "MISSING_IMAGE" },
        { status: 400 }
      );
    }

    const ext = mimeType.includes("png") ? "png" : "jpg";
    inPath = path.join(tmpDir, `${id}.${ext}`);
    outPath = path.join(tmpDir, `${id}-cutout.png`);

    const startedAt = Date.now();
    await fs.writeFile(inPath, Buffer.from(imageBase64, "base64"));
    await execFileAsync(binaryPath, [inPath, outPath], { timeout: 15000 });

    const outBuf = await fs.readFile(outPath);
    const cutoutDataUrl = `data:image/png;base64,${outBuf.toString("base64")}`;
    console.log(
      `[/api/cutout] mac_vision ok in ${Date.now() - startedAt}ms, size=${Math.round(
        outBuf.length / 1024
      )}KB`
    );

    return NextResponse.json({
      mode: "mac_vision",
      cutoutDataUrl,
    });
  } catch (err) {
    return NextResponse.json({
      mode: "unavailable",
      reason: "CUTOUT_FAILED",
      message: err instanceof Error ? err.message : "主体识别失败",
    });
  } finally {
    if (inPath) await fs.unlink(inPath).catch(() => {});
    if (outPath) await fs.unlink(outPath).catch(() => {});
  }
}

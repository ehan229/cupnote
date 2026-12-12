import Foundation
import Vision
import CoreImage
import AppKit

guard CommandLine.arguments.count >= 3 else {
    fputs("Usage: mac-cutout <input_path> <output_png_path>\n", stderr)
    exit(1)
}

let inputUrl = URL(fileURLWithPath: CommandLine.arguments[1])
let outputUrl = URL(fileURLWithPath: CommandLine.arguments[2])

guard let inputImage = CIImage(contentsOf: inputUrl) else {
    fputs("Failed to load input image\n", stderr)
    exit(1)
}

if #available(macOS 14.0, *) {
    let request = VNGenerateForegroundInstanceMaskRequest()
    let handler = VNImageRequestHandler(ciImage: inputImage, options: [:])
    do {
        try handler.perform([request])
        guard let result = request.results?.first else {
            fputs("No foreground subject detected\n", stderr)
            exit(2)
        }
        let maskPixelBuffer = try result.generateScaledMaskForImage(
            forInstances: result.allInstances,
            from: handler
        )
        let maskImage = CIImage(cvPixelBuffer: maskPixelBuffer)

        let blendFilter = CIFilter(name: "CIBlendWithMask")!
        blendFilter.setValue(inputImage, forKey: kCIInputImageKey)
        blendFilter.setValue(CIImage.empty(), forKey: kCIInputBackgroundImageKey)
        blendFilter.setValue(maskImage, forKey: kCIInputMaskImageKey)

        guard let outputCI = blendFilter.outputImage else {
            fputs("Mask blend failed\n", stderr)
            exit(3)
        }

        let context = CIContext(options: nil)
        guard let fullCG = context.createCGImage(outputCI, from: inputImage.extent) else {
            fputs("CGImage render failed\n", stderr)
            exit(4)
        }

        // 查找非透明主体边界框，裁掉四周透明空白并居中缩放到 440x440 轻量贴纸 PNG
        let w = fullCG.width
        let h = fullCG.height
        let bytesPerRow = w * 4
        var rgba = [UInt8](repeating: 0, count: h * bytesPerRow)
        let colorSpace = CGColorSpaceCreateDeviceRGB()

        guard let probeCtx = CGContext(
            data: &rgba,
            width: w,
            height: h,
            bitsPerComponent: 8,
            bytesPerRow: bytesPerRow,
            space: colorSpace,
            bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
        ) else {
            fputs("Probe context failed\n", stderr)
            exit(5)
        }
        probeCtx.draw(fullCG, in: CGRect(x: 0, y: 0, width: w, height: h))

        var minX = w
        var minY = h
        var maxX = 0
        var maxY = 0
        var found = false

        for y in 0..<h {
            let rowStart = y * bytesPerRow
            for x in 0..<w {
                let alpha = rgba[rowStart + x * 4 + 3]
                if alpha > 20 {
                    found = true
                    if x < minX { minX = x }
                    if x > maxX { maxX = x }
                    if y < minY { minY = y }
                    if y > maxY { maxY = y }
                }
            }
        }

        let croppedCG: CGImage
        if found {
            let pad = 8
            let cx = max(0, minX - pad)
            let cy = max(0, minY - pad)
            let cw = min(w - cx, maxX - minX + 1 + pad * 2)
            let ch = min(h - cy, maxY - minY + 1 + pad * 2)
            croppedCG = fullCG.cropping(to: CGRect(x: cx, y: cy, width: cw, height: ch)) ?? fullCG
        } else {
            croppedCG = fullCG
        }

        let targetSize = 440
        let innerMax = Double(targetSize) * 0.90
        let scale = min(innerMax / Double(croppedCG.width), innerMax / Double(croppedCG.height))
        let dw = Double(croppedCG.width) * scale
        let dh = Double(croppedCG.height) * scale
        let dx = (Double(targetSize) - dw) / 2.0
        let dy = (Double(targetSize) - dh) / 2.0

        guard let outCtx = CGContext(
            data: nil,
            width: targetSize,
            height: targetSize,
            bitsPerComponent: 8,
            bytesPerRow: 0,
            space: colorSpace,
            bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
        ) else {
            fputs("Output context failed\n", stderr)
            exit(6)
        }

        outCtx.interpolationQuality = .high
        outCtx.clear(CGRect(x: 0, y: 0, width: targetSize, height: targetSize))
        outCtx.draw(croppedCG, in: CGRect(x: dx, y: dy, width: dw, height: dh))

        guard let finalCG = outCtx.makeImage() else {
            fputs("Final CGImage failed\n", stderr)
            exit(7)
        }

        let rep = NSBitmapImageRep(cgImage: finalCG)
        guard let pngData = rep.representation(using: .png, properties: [:]) else {
            fputs("PNG encode failed\n", stderr)
            exit(8)
        }
        try pngData.write(to: outputUrl)
        exit(0)
    } catch {
        fputs("Vision cutout error: \(error.localizedDescription)\n", stderr)
        exit(9)
    }
} else {
    fputs("Requires macOS 14+\n", stderr)
    exit(10)
}

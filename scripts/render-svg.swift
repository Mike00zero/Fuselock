// Renders an SVG to a square PNG with macOS's built-in SVG support. Used by make-icon.mjs.
// Usage: swift scripts/render-svg.swift in.svg out.png size [--luminance-alpha]
// --luminance-alpha turns brightness into opacity (white stays, black becomes see-through),
// since macOS's SVG renderer ignores <mask>.
import AppKit

let args = CommandLine.arguments
let luminanceAlpha = args.contains("--luminance-alpha")
guard args.count == (luminanceAlpha ? 5 : 4), let size = Int(args[3]),
      let image = NSImage(contentsOf: URL(fileURLWithPath: args[1])) else {
  FileHandle.standardError.write("usage: render-svg in.svg out.png size\n".data(using: .utf8)!)
  exit(1)
}

let rep = NSBitmapImageRep(
  bitmapDataPlanes: nil, pixelsWide: size, pixelsHigh: size, bitsPerSample: 8,
  samplesPerPixel: 4, hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB,
  bytesPerRow: 0, bitsPerPixel: 0)!
rep.size = NSSize(width: size, height: size)

NSGraphicsContext.saveGraphicsState()
NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: rep)
NSGraphicsContext.current?.imageInterpolation = .high
image.draw(in: NSRect(x: 0, y: 0, width: size, height: size))
NSGraphicsContext.restoreGraphicsState()

if luminanceAlpha, let px = rep.bitmapData {
  for i in stride(from: 0, to: rep.bytesPerRow * size, by: 4) {
    let a = Int(px[i + 3])
    guard a > 0 else { continue }
    // Premultiplied: the red channel already holds brightness × alpha.
    let v = UInt8(Int(px[i]))
    px[i] = v; px[i + 1] = v; px[i + 2] = v; px[i + 3] = v
  }
}

try! rep.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: args[2]))

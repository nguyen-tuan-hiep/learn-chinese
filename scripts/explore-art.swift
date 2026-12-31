// Stands in for SwiftUI's drawing while the iOS app's Explore pictures draw themselves, and writes down what they draw.
// Compiled with those files by scripts/build-explore.sh; these types hide SwiftUI's of the same names.
import SwiftUI

struct Color {
    let hex: UInt32
    init(hex: UInt32) { self.hex = hex }
    static func scene(_ hex: UInt32) -> Color { Color(hex: hex) }
}
enum Shading { case color(Color) }

struct Path {
    let d: String
    init(d: String) { self.d = d }
    init(ellipseIn r: CGRect) {
        let (a, b, w) = (n(r.width / 2), n(r.height / 2), n(r.width))
        d = "M\(n(r.minX)) \(n(r.midY))a\(a) \(b) 0 1 0 \(w) 0a\(a) \(b) 0 1 0 -\(w) 0Z"
    }
}
enum SVGPath { static func cached(_ d: String) -> Path { Path(d: d) } }

/// Two decimals are a fortieth of a pixel on the map.
func n(_ v: CGFloat) -> String {
    var s = String(format: "%.2f", Double(v))
    while s.contains("."), s.hasSuffix("0") || s.hasSuffix(".") { let dot = s.hasSuffix("."); s.removeLast(); if dot { break } }
    return s == "-0" ? "0" : s
}

var out: [[Any]] = []

struct GraphicsContext {
    var opacity: Double = 1
    private var m = CGAffineTransform.identity
    private var clips: [[Any]] = []
    private var matrix: Any { m.isIdentity ? 0 : [m.a, m.b, m.c, m.d, m.tx, m.ty].map { Double(n($0 * 100))! / 100 } }

    /// [path, colour, line width or 0 to fill, matrix or 0, [lit colour, dx, dy] or 0, clips or 0, opacity]; zeros at the end are left out.
    private func add(_ path: Path, _ c: Color, _ width: CGFloat = 0, lit: Any = 0) {
        var op: [Any] = [path.d, Int(c.hex), Double(n(width))!, matrix, lit, clips.isEmpty ? 0 : clips, opacity == 1 ? 0 : opacity]
        while (op.last as? Int) == 0 || (op.last as? Double) == 0 { op.removeLast() }
        out.append(op)
    }
    func fill(_ path: Path, with s: Shading) { if case .color(let c) = s { add(path, c) } }
    func stroke(_ path: Path, with s: Shading, lineWidth: CGFloat) { if case .color(let c) = s { add(path, c, lineWidth) } }
    func stroke(_ path: Path, with s: Shading, style: StrokeStyle) { stroke(path, with: s, lineWidth: style.lineWidth) }
    func shaded(_ path: Path, _ lit: UInt32, _ shade: UInt32, dx: CGFloat, dy: CGFloat) { add(path, Color(hex: shade), lit: [Int(lit), Double(n(dx))!, Double(n(dy))!]) }
    mutating func clip(to path: Path) { clips.append([path.d, matrix]) }
    mutating func translateBy(x: CGFloat, y: CGFloat) { m = m.translatedBy(x: x, y: y) }
    mutating func scaleBy(x: CGFloat, y: CGFloat) { m = m.scaledBy(x: x, y: y) }
    mutating func rotate(by a: Angle) { m = m.rotated(by: a.radians) }

    // As the app's own helpers (Shared/Design/Icons.swift).
    func shape(_ d: String, _ hex: UInt32) { add(Path(d: d), Color(hex: hex)) }
    func line(_ d: String, _ hex: UInt32, _ width: CGFloat) { add(Path(d: d), Color(hex: hex), width) }
    func dot(_ x: CGFloat, _ y: CGFloat, _ r: CGFloat, _ hex: UInt32) { oval(x, y, r, r, hex) }
    func oval(_ x: CGFloat, _ y: CGFloat, _ rx: CGFloat, _ ry: CGFloat, _ hex: UInt32) {
        add(Path(ellipseIn: CGRect(x: x - rx, y: y - ry, width: rx * 2, height: ry * 2)), Color(hex: hex))
    }
    func box(_ x: CGFloat, _ y: CGFloat, _ w: CGFloat, _ h: CGFloat, _ r: CGFloat, _ hex: UInt32) {
        let q = min(r, w / 2, h / 2), a = "a\(n(q)) \(n(q)) 0 0 1"
        add(Path(d: q <= 0 ? "M\(n(x)) \(n(y))h\(n(w))v\(n(h))h\(n(-w))Z"
            : "M\(n(x + q)) \(n(y))h\(n(w - 2 * q))\(a) \(n(q)) \(n(q))v\(n(h - 2 * q))\(a) \(n(-q)) \(n(q))h\(n(2 * q - w))\(a) \(n(-q)) \(n(-q))v\(n(2 * q - h))\(a) \(n(q)) \(n(-q))Z"), Color(hex: hex))
    }
    func about(_ x: CGFloat, _ y: CGFloat, turn degrees: Double = 0, sx: CGFloat = 1, sy: CGFloat = 1) -> GraphicsContext {
        var c = self
        c.translateBy(x: x, y: y); c.rotate(by: .degrees(degrees)); c.scaleBy(x: sx, y: sy); c.translateBy(x: -x, y: -y)
        return c
    }
}

enum Flat {
    static func shaded(_ c: GraphicsContext, _ path: Path, _ lit: UInt32, _ shade: UInt32, dx: CGFloat, dy: CGFloat) { c.shaded(path, lit, shade, dx: dx, dy: dy) }
    static func ball(_ c: GraphicsContext, _ x: CGFloat, _ y: CGFloat, _ r: CGFloat, _ lit: UInt32 = 0xf4f9fd, _ shade: UInt32 = 0xc4d8f0) {
        c.shaded(Path(ellipseIn: CGRect(x: x - r, y: y - r, width: r * 2, height: r * 2)), lit, shade, dx: r * 0.2, dy: r * 0.14)
    }
    static func blossom(_ c: GraphicsContext, _ x: CGFloat, _ y: CGFloat, _ r: CGFloat, _ hex: UInt32, heart: UInt32 = 0xfff2b8) {
        for i in 0..<5 {
            let a = Double(i) * 2 * .pi / 5 - .pi / 2
            c.dot(x + cos(a) * r * 0.62, y + sin(a) * r * 0.62, r * 0.5, hex)
        }
        c.dot(x, y, r * 0.34, heart)
    }
}

@main enum Export {
    static func main() throws {
        var all: [String: Any] = [:]
        for art in ExploreArt.allCases {
            out = []
            art.draw(GraphicsContext())
            precondition(!out.isEmpty, "\(art) draws nothing")
            all[art.rawValue] = out
        }
        try JSONSerialization.data(withJSONObject: all, options: [.sortedKeys, .withoutEscapingSlashes]).write(to: URL(fileURLWithPath: CommandLine.arguments[1]))
        print(all.count, "pictures")
    }
}

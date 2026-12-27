import Foundation

typealias Obj = [String: Any]

func nowMs() -> Double { (Date().timeIntervalSince1970 * 1000).rounded() }
func jsonText(_ v: Any) -> String {
    guard JSONSerialization.isValidJSONObject(v), let d = try? JSONSerialization.data(withJSONObject: v) else { return "{}" }
    return String(decoding: d, as: UTF8.self)
}
func jsonObj(_ s: String) -> Obj? { (try? JSONSerialization.jsonObject(with: Data(s.utf8))) as? Obj }
func matches(_ s: String, _ pattern: String) -> Bool { s.range(of: "^(?:" + pattern + ")$", options: .regularExpression) != nil }
func num(_ v: Any?) -> Double? { (v as? NSNumber)?.doubleValue }

/// Semua data pengguna, satu file di Mac ini.
@MainActor final class Store {
    static let pathRule = "note|claude|settings|links|gcal|lists/(?:routine|checks|tasks|drives)/[A-Za-z0-9_.~:@+-]{1,200}"
    let dir: URL, file: URL
    private(set) var docs: [String: Obj] = [:]
    private(set) var rev = nowMs()
    var timer: Obj?, shared: Obj?, agenda: [Obj] = []
    private(set) var imported = false
    private var dirty = false
    var changed: () -> Void = {}

    init(dir: URL, oldState: URL?) {
        self.dir = dir; file = dir.appendingPathComponent("state.json")
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        if let d = try? Data(contentsOf: file) {
            if let s = (try? JSONSerialization.jsonObject(with: d)) as? Obj, let k = s["docs"] as? Obj {
                docs = Store.clean(k); timer = s["timer"] as? Obj; shared = s["shared"] as? Obj; agenda = s["agenda"] as? [Obj] ?? []
            } else { try? FileManager.default.moveItem(at: file, to: dir.appendingPathComponent("state-rusak-\(Int(nowMs())).json")) }
        } else if let old = oldState, let d = try? Data(contentsOf: old), let s = (try? JSONSerialization.jsonObject(with: d)) as? Obj, let k = s["docs"] as? Obj {
            // Pertama kali jalan: ambil data dari versi wallpaper Plash kalau ada.
            docs = Store.clean(k); docs["gcal"] = nil; imported = !docs.isEmpty; dirty = true; save()
        }
    }
    static func clean(_ k: Obj) -> [String: Obj] {
        var out: [String: Obj] = [:]
        for (p, v) in k { if matches(p, pathRule), let o = v as? Obj { out[p] = o } }
        return out
    }
    func set(_ path: String, _ data: Obj?) { docs[path] = data; touch() }
    func touch() { rev += 1; dirty = true; changed() }
    func mark() { dirty = true }
    func batch(_ ops: [Obj]) -> Bool {
        guard ops.count <= 500, ops.allSatisfy({ matches($0["path"] as? String ?? "", Store.pathRule) && ($0["data"] is Obj || $0["data"] is NSNull || $0["data"] == nil) }) else { return false }
        for o in ops { docs[o["path"] as! String] = o["data"] as? Obj }
        touch(); save(); return true
    }
    func save() {
        guard dirty else { return }
        var s: Obj = ["docs": docs, "agenda": agenda]; if let timer { s["timer"] = timer }; if let shared { s["shared"] = shared }
        guard JSONSerialization.isValidJSONObject(s), let d = try? JSONSerialization.data(withJSONObject: s, options: [.sortedKeys]) else { return }
        do { try d.write(to: file, options: .atomic); dirty = false } catch { NSLog("Dari Timur: gagal nyimpen data: \(error)") }
    }
    /// Centang harian cukup disimpan 60 hari terakhir.
    func prune() { let k = docs.keys.filter { $0.hasPrefix("lists/checks/") }.sorted(); if k.count > 60 { k.prefix(k.count - 60).forEach { docs[$0] = nil }; touch() } }
    func restore(_ d: Data) -> Bool {
        guard let s = (try? JSONSerialization.jsonObject(with: d)) as? Obj, let k = s["docs"] as? Obj else { return false }
        let c = Store.clean(k); guard !c.isEmpty else { return false }
        docs = c; touch(); save(); return true
    }
    var backup: Data? { try? JSONSerialization.data(withJSONObject: ["app": "Dari Timur", "docs": docs], options: [.prettyPrinted, .sortedKeys]) }
}

import AppKit
import EventKit

/// Kapasitas disk, dibaca langsung dari sistem.
struct Disk { let id: String, name: String, total: Double, free: Double }

func slug(_ s: String) -> String {
    let t = s.lowercased().replacingOccurrences(of: "[^a-z0-9]+", with: "-", options: .regularExpression).trimmingCharacters(in: CharacterSet(charactersIn: "-"))
    return t.isEmpty ? "drive" : String(t.prefix(60))
}
func readDisks() -> [Disk] {
    var list: UnsafeMutablePointer<statfs>?
    let n = Int(getmntinfo(&list, MNT_NOWAIT)); guard n > 0, let list else { return [] }
    func text<T>(_ t: T) -> String { withUnsafeBytes(of: t) { String(decoding: $0.prefix { $0 != 0 }, as: UTF8.self) } }
    let rows = (0..<n).map { i -> (from: String, on: String, total: Double, free: Double) in
        let s = list[i], b = Double(s.f_bsize); return (text(s.f_mntfromname), text(s.f_mntonname), Double(s.f_blocks) * b, Double(s.f_bavail) * b)
    }
    let main = "/System/Volumes/Data"
    func box(_ s: String) -> String { s.range(of: "^/dev/disk[0-9]+", options: .regularExpression).map { String(s[$0]) } ?? "" }
    let mac = box(rows.first { $0.on == main }?.from ?? "")
    return rows.compactMap { r in
        guard r.total >= 16e9 else { return nil } // file .dmg yang lagi kebuka
        if r.on == main { return Disk(id: "mac-internal", name: "Mac (internal)", total: r.total, free: r.free) }
        guard r.on.range(of: "^/Volumes/[^./][^/]*$", options: .regularExpression) != nil else { return nil }
        if !mac.isEmpty, box(r.from) == mac { return nil } // partisi bawaan macOS, ruangnya sama dengan disk Mac
        let name = String(r.on.dropFirst(9)); return Disk(id: slug(name), name: name, total: r.total, free: r.free)
    }
}

/// Kapasitas Google Drive lewat skrip milik pengguna sendiri.
enum GoogleDrive {
    static let rule = "https://script\\.google\\.com/(?:a/macros/[A-Za-z0-9_.-]+|macros)/s/[A-Za-z0-9_-]+/exec"
    static func fetch(_ url: String) async -> (code: Int, text: String) {
        guard matches(url, rule), let u = URL(string: url) else { return (1, "") }
        var q = URLRequest(url: u, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 25); q.setValue("application/json", forHTTPHeaderField: "Accept")
        guard let (d, _) = try? await URLSession.shared.data(for: q) else { return (1, "") }
        return (0, String(decoding: d.prefix(4000), as: UTF8.self))
    }
    static func parse(_ r: (code: Int, text: String)) -> (total: Double, free: Double)? {
        guard r.code == 0, let j = jsonObj(r.text), let t = num(j["total"]), let u = num(j["used"]), t > 0, u >= 0 else { return nil }
        return (t, max(0, t - u))
    }
}

/// Limit Claude dari Claude Code, lewat status line yang nulis file kecil.
enum ClaudeCode {
    static var home: URL { FileManager.default.homeDirectoryForCurrentUser.appendingPathComponent(".claude") }
    static var usage: URL { home.appendingPathComponent("dari-timur-usage.json") }
    static var settings: URL { home.appendingPathComponent("settings.json") }
    static func ours(_ s: Obj) -> Bool { ((s["statusLine"] as? Obj)?["command"] as? String)?.contains("dari-timur-status.sh") ?? false }
    static var linked: Bool { guard let d = try? Data(contentsOf: settings), let s = (try? JSONSerialization.jsonObject(with: d)) as? Obj else { return false }; return ours(s) }
    static func read(_ old: Obj?) -> Obj? {
        guard let m = (try? FileManager.default.attributesOfItem(atPath: usage.path))?[.modificationDate] as? Date else { return nil }
        let at = (m.timeIntervalSince1970 * 1000).rounded(); if let o = num(old?["at"]), o >= at { return nil }
        guard let d = try? Data(contentsOf: usage), let r = ((try? JSONSerialization.jsonObject(with: d)) as? Obj)?["rate_limits"] as? Obj else { return nil }
        func win(_ k: String) -> Obj? { guard let w = r[k] as? Obj, let u = num(w["used_percentage"]) else { return nil }; return ["used": min(100, max(0, u)), "reset": (num(w["resets_at"]) ?? 0) * 1000] }
        let five = win("five_hour"), week = win("seven_day"); guard five != nil || week != nil else { return nil }
        return ["five": five ?? old?["five"] ?? NSNull(), "week": week ?? old?["week"] ?? NSNull(), "credit": old?["credit"] ?? "", "at": at, "src": "auto"]
    }
    static func link() -> String? {
        let fm = FileManager.default; guard fm.fileExists(atPath: home.path) else { return "Claude Code belum pernah dipakai di Mac ini. Isi angka manual dulu, atau pasang Claude Code lalu balik ke sini." }
        var s: Obj = [:]
        do {
            if fm.fileExists(atPath: settings.path) {
                let raw = try Data(contentsOf: settings)
                if !raw.isEmpty { guard let j = (try? JSONSerialization.jsonObject(with: raw)) as? Obj else { return "settings.json ngga kebaca sebagai JSON, jadi ngga gw sentuh." }; s = j }
                if s["statusLine"] != nil, !ours(s) { return "Lu udah punya status line sendiri. Ngga gw timpa, isi angka manual aja." }
                try raw.write(to: home.appendingPathComponent("settings.json.cadangan-dari-timur"))
            }
            let sh = "#!/bin/sh\n# Dibuat app Dari Timur: simpan angka limit Claude ke file lokal.\ninput=$(cat)\ncase \"$input\" in *'\"rate_limits\"'*)\n  printf '%s' \"$input\" > \"$HOME/.claude/dari-timur-usage.tmp\" && mv \"$HOME/.claude/dari-timur-usage.tmp\" \"$HOME/.claude/dari-timur-usage.json\" ;;\nesac\necho \"limit tersambung ke Dari Timur\"\n"
            try Data(sh.utf8).write(to: home.appendingPathComponent("dari-timur-status.sh"))
            s["statusLine"] = ["type": "command", "command": "sh ~/.claude/dari-timur-status.sh"]
            try JSONSerialization.data(withJSONObject: s, options: [.prettyPrinted, .sortedKeys, .withoutEscapingSlashes]).write(to: settings, options: .atomic)
            return nil
        } catch { return "Gagal: \(error.localizedDescription)" }
    }
}

/// Kalender Mac, termasuk akun Google yang ditambahkan di System Settings. Cuma dibaca.
@MainActor final class CalendarReader {
    let store = EKEventStore()
    var allowed: Bool { EKEventStore.authorizationStatus(for: .event) == .fullAccess }
    func ask() async -> Bool { if allowed { return true }; return (try? await store.requestFullAccessToEvents()) ?? false }
    func items() -> [Obj] {
        let cal = Calendar.current, from = cal.date(byAdding: .day, value: -1, to: cal.startOfDay(for: Date()))!, to = cal.date(byAdding: .day, value: 21, to: cal.startOfDay(for: Date()))!
        let cals = store.calendars(for: .event).filter { $0.type != .birthday && $0.title.range(of: "holiday|hari libur|hari raya", options: [.regularExpression, .caseInsensitive]) == nil }
        guard !cals.isEmpty else { return [] }
        let day = DateFormatter(); day.locale = Locale(identifier: "en_US_POSIX"); day.dateFormat = "yyyy-MM-dd"; let hm = DateFormatter(); hm.locale = day.locale; hm.dateFormat = "HH:mm"
        var out: [Obj] = []
        for e in store.events(matching: store.predicateForEvents(withStart: from, end: to, calendars: cals)) {
            if e.status == .canceled { continue }; guard let a = e.startDate, let b = e.endDate else { continue }
            let title = String((e.title ?? "Tanpa judul").prefix(140)), key = "g-" + slug((e.eventIdentifier ?? title) + "-" + day.string(from: a))
            if e.isAllDay {
                var d = max(a, from), i = 0; while i < 22 && (i == 0 || d < b) && d < to { out.append(["id": "\(key)-\(i)", "title": title, "g": true, "date": day.string(from: d), "t": ""]); d = cal.date(byAdding: .day, value: 1, to: d)!; i += 1 }
            } else {
                var o: Obj = ["id": key + "-" + hm.string(from: a).replacingOccurrences(of: ":", with: ""), "title": title, "g": true, "date": day.string(from: a), "t": hm.string(from: a), "rem": 10]
                if cal.isDate(a, inSameDayAs: b), b > a { o["end"] = hm.string(from: b) }; out.append(o)
            }
        }
        return Array(out.sorted { (($0["date"] as! String) + ($0["t"] as! String)) < (($1["date"] as! String) + ($1["t"] as! String)) }.prefix(250))
    }
}

/// Spotify dan Apple Music lewat Apple Events, cuma kalau app-nya lagi kebuka.
enum Music {
    static let apps = ["Spotify": "com.spotify.client", "Music": "com.apple.Music"], commands: Set<String> = ["playpause", "next track", "previous track"]
    static func script(_ s: String) async -> (code: Int32, out: String, err: String) {
        await withCheckedContinuation { c in
            DispatchQueue.global().async {
                let p = Process(), o = Pipe(), e = Pipe(); p.executableURL = URL(fileURLWithPath: "/usr/bin/osascript"); p.arguments = ["-e", s]; p.standardOutput = o; p.standardError = e
                do { try p.run() } catch { return c.resume(returning: (1, "", error.localizedDescription)) }
                let a = o.fileHandleForReading.readDataToEndOfFile(), b = e.fileHandleForReading.readDataToEndOfFile(); p.waitUntilExit()
                c.resume(returning: (p.terminationStatus, String(decoding: a, as: UTF8.self), String(decoding: b, as: UTF8.self)))
            }
        }
    }
    static func open(_ a: String) -> Bool { apps[a].map { !NSRunningApplication.runningApplications(withBundleIdentifier: $0).isEmpty } ?? false }
    static func status() async -> Obj {
        var got: Obj = [:]
        for a in ["Spotify", "Music"] where open(a) {
            let r = await script("tell application \"\(a)\" to return (player state as string) & linefeed & (name of current track) & linefeed & (artist of current track)")
            if r.err.contains("-1743") { return ["error": "Izin musik ditolak. Nyalain di System Settings, Privacy & Security, bagian Automation."] }
            let l = r.out.split(separator: "\n", omittingEmptySubsequences: false).map(String.init); guard r.code == 0, l.count >= 3 else { continue }
            if got.isEmpty || l[0] == "playing" { got = ["a": a, "state": l[0], "t": l[1], "by": l[2]] }
        }
        return got
    }
    static func send(_ a: String, _ cmd: String) async { guard commands.contains(cmd), open(a) else { return }; _ = await script("tell application \"\(a)\" to \(cmd)") }
}

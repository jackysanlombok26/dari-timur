import AppKit
import EventKit
import ServiceManagement
import UserNotifications
import WebKit

struct Prefs {
    var isle = true, wall = true, click = false, rem = true
    static let keys = ["isle", "wall", "click", "rem"]
    var dict: [String: Bool] { ["isle": isle, "wall": wall, "click": click, "rem": rem] }
    mutating func set(_ k: String, _ v: Bool) { switch k { case "isle": isle = v; case "wall": wall = v; case "click": click = v; case "rem": rem = v; default: break } }
}

@MainActor final class AppCore: NSObject, NSApplicationDelegate, NSMenuDelegate, UNUserNotificationCenterDelegate {
    let test = ProcessInfo.processInfo.environment["DT_SELFTEST"] != nil
    let files = Files(), calendar = CalendarReader(), store: Store
    lazy var webData: WKWebsiteDataStore = test ? .nonPersistent() : .default()
    var prefs = Prefs(), online: [String] = [], cloudErr: [String: String] = [:], calErr = ""
    private(set) var island: Island!, wallpaper: Wallpaper!, dash: Dashboard!
    private var status: NSStatusItem?, activity: NSObjectProtocol?, linked = false, pushing = false, calBusy = false
    private(set) var ringing = 0.0; private var lastRing = 0.0, tDisk = 0.0, tCloud = 0.0, tSlow = 0.0
    var alarms = 0

    override init() {
        let env = ProcessInfo.processInfo.environment["DT_SELFTEST"], support = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
        if let env { store = Store(dir: URL(fileURLWithPath: env).appendingPathComponent("data"), oldState: nil) }
        else { store = Store(dir: support.appendingPathComponent("com.daritimur.app"), oldState: support.appendingPathComponent("DariTimur/state.json")) }
        super.init()
        if !test { for k in Prefs.keys { if let v = UserDefaults.standard.object(forKey: k) as? Bool { prefs.set(k, v) } } }
    }

    func applicationDidFinishLaunching(_ n: Notification) {
        activity = ProcessInfo.processInfo.beginActivity(options: [.userInitiatedAllowingIdleSystemSleep], reason: "Timer dan pengingat")
        store.changed = { [weak self] in self?.pushSoon() }
        linked = ClaudeCode.linked; mainMenu(); refreshDisks()
        island = Island(self); wallpaper = Wallpaper(self); dash = Dashboard(self); wallpaper.rebuild(); statusItem()
        let t = Timer(timeInterval: 1, repeats: true) { [weak self] _ in MainActor.assumeIsolated { self?.tick() } }; RunLoop.main.add(t, forMode: .common)
        let nc = NotificationCenter.default, wc = NSWorkspace.shared.notificationCenter
        nc.addObserver(self, selector: #selector(screens), name: NSApplication.didChangeScreenParametersNotification, object: nil)
        nc.addObserver(self, selector: #selector(calendarChanged), name: .EKEventStoreChanged, object: calendar.store)
        for x in [NSWorkspace.didMountNotification, NSWorkspace.didUnmountNotification] { wc.addObserver(self, selector: #selector(volumes), name: x, object: nil) }
        if test { SelfTest.run(self); return }
        UNUserNotificationCenter.current().delegate = self
        let first = !UserDefaults.standard.bool(forKey: "started"); UserDefaults.standard.set(true, forKey: "started")
        if first { dash.show() }
        UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound]) { _, _ in }
        if store.imported { say("Data dari versi sebelumnya udah kebawa.", "Jadwal, fokus, drive, dan tombol lu udah masuk ke app ini. Matiin versi lama (wallpaper Plash dan app Dari Timur dari Claude) biar ngga dobel.") }
        refreshCalendar()
    }
    func applicationShouldTerminateAfterLastWindowClosed(_ s: NSApplication) -> Bool { false }
    func applicationShouldHandleReopen(_ s: NSApplication, hasVisibleWindows f: Bool) -> Bool { dash.show(); return true }
    func applicationWillTerminate(_ n: Notification) { store.save() }

    // MARK: Halaman
    var pages: [Page] { [island?.page, dash?.page].compactMap { $0 } + (wallpaper?.items.map(\.page) ?? []) }
    func info(_ p: Page) -> Obj {
        var o: Obj = ["rev": store.rev, "docs": store.docs, "online": online, "prefs": prefs.dict, "cloudErr": cloudErr, "claudeLinked": linked, "calErr": calErr]
        if let s = p.screen { let f = s.frame, v = s.visibleFrame, b = v.minY - f.minY, l = v.minX - f.minX, r = f.maxX - v.maxX; o["dock"] = b > 0 ? ["side": "bottom", "size": b] as Obj : l > 0 ? ["side": "left", "size": l] as Obj : ["side": "right", "size": r] as Obj }
        return o
    }
    func pushSoon() { if pushing { return }; pushing = true; DispatchQueue.main.async { [weak self] in guard let self else { return }; self.pushing = false; for p in self.pages { p.push(jsonText(self.info(p))) } } }

    func handle(_ path: String, _ b: Obj, _ page: Page) async -> Obj? {
        switch path {
        case "/state":
            if b["first"] as? Bool == true, let t = store.shared { let j = jsonText(t); DispatchQueue.main.async { page.js("window.__dtTimer&&__dtTimer(\(j))") } }
            return info(page)
        case "/batch": guard let ops = b["ops"] as? [Obj], store.batch(ops) else { return nil }; return ["rev": store.rev]
        case "/share":
            guard let t = b["T"] as? Obj else { return nil }; store.shared = t; store.mark(); let j = jsonText(t); for p in pages where p !== page { p.js("window.__dtTimer&&__dtTimer(\(j))") }; return [:]
        case "/timer":
            ringing = 0; UNUserNotificationCenterSafe { $0.removeDeliveredNotifications(withIdentifiers: ["alarm"]) }
            let e = num(b["end"]) ?? 0; store.timer = e > 0 ? ["end": e, "head": b["head"] as? String ?? "Waktu habis", "text": b["text"] as? String ?? "", "rung": false] : nil; store.mark(); return [:]
        case "/agenda":
            guard let i = b["items"] as? [Obj], i.count <= 400 else { return nil }; store.agenda = i.compactMap { guard let a = num($0["at"]), a > nowMs(), let t = $0["body"] as? String else { return nil }; return ["at": a, "body": String(t.prefix(300))] }; store.mark(); return [:]
        case "/fit": guard page.role == "isle", let w = num(b["w"]), let h = num(b["h"]) else { return nil }; island.fit(w, h, b["open"] as? Bool ?? false); return [:]
        case "/dash": dash.show(); return [:]
        case "/tray": status?.button?.title = " " + String((b["title"] as? String ?? "").prefix(30)); return [:]
        case "/pref": for k in Prefs.keys { if let v = b[k] as? Bool { setPref(k, v) } }; return [:]
        case "/test": chime(); return [:]
        case "/read": refreshDisks(); await refreshCloud(); return [:]
        case "/google": let r = await GoogleDrive.fetch(b["url"] as? String ?? ""); return ["code": r.code, "stdout": r.text]
        case "/claude-link": if let e = ClaudeCode.link() { return ["error": e] }; linked = true; pushSoon(); return [:]
        case "/calendar":
            if b["on"] as? Bool != true { calErr = ""; store.set("gcal", ["on": false, "at": nowMs(), "items": [Obj]()]); store.save(); return [:] }
            guard await calendar.ask() else { calErr = "Izin kalender belum dikasih. Nyalain di System Settings, Privacy & Security, bagian Calendars."; return ["error": calErr] }
            calErr = ""; store.set("gcal", ["on": true, "at": nowMs(), "items": calendar.items()]); store.save(); return [:]
        case "/music": if let c = b["cmd"] as? String { await Music.send(b["a"] as? String ?? "", c); return [:] }; return await Music.status()
        case "/open":
            if let a = b["app"] as? String, matches(a, "[\\w .+-]{1,60}") { let p = Process(); p.executableURL = URL(fileURLWithPath: "/usr/bin/open"); p.arguments = ["-a", a]; let web = b["url"] as? String; p.terminationHandler = { q in if q.terminationStatus != 0, let web, let u = URL(string: web), u.scheme == "https" { NSWorkspace.shared.open(u) } }; try? p.run(); return [:] }
            guard let s = b["url"] as? String, let u = URL(string: s), u.scheme == "https", u.host != nil else { return nil }; NSWorkspace.shared.open(u); return [:]
        case "/err": page.errors.append(b["e"] as? String ?? "?"); return [:]
        default: return nil
        }
    }
    func setPref(_ k: String, _ v: Bool) {
        prefs.set(k, v); if !test { UserDefaults.standard.set(v, forKey: k) }
        if k == "click", v, !prefs.wall { prefs.wall = true; wallpaper.rebuild() }
        if k == "isle" { island.show() } else if k == "wall" { wallpaper.rebuild() } else if k == "click" { wallpaper.layer() }
        store.touch()
    }

    // MARK: Detak, alarm, pengingat
    func tick() {
        let t = Date().timeIntervalSince1970
        if t - tDisk >= 300 { refreshDisks() }
        if t - tCloud >= 1800 { tCloud = t; Task { await refreshCloud() } }
        if t - tSlow >= 10 { tSlow = t; store.prune(); if let c = ClaudeCode.read(store.docs["claude"]), !test { store.set("claude", c) } }
        if var a = store.timer, a["rung"] as? Bool != true, let e = num(a["end"]), e <= nowMs() {
            a["rung"] = true; store.timer = a; store.mark(); ringing = t; lastRing = 0; alarms += 1; notify("alarm", a["head"] as? String ?? "Waktu habis", a["text"] as? String ?? "")
        }
        if ringing > 0 { if t - ringing > 120 { ringing = 0 } else if t - lastRing >= 3 { lastRing = t; chime() } }
        let due = store.agenda.filter { (num($0["at"]) ?? 0) <= nowMs() }
        if !due.isEmpty { store.agenda.removeAll { (num($0["at"]) ?? 0) <= nowMs() }; store.mark(); if prefs.rem { for d in due where nowMs() - (num(d["at"]) ?? 0) < 3e5 { notify(UUID().uuidString, "Dari Timur", d["body"] as? String ?? "") } } }
        store.save()
    }
    func chime() { if test { return }; let s = NSSound(contentsOfFile: "/System/Library/Sounds/Glass.aiff", byReference: true); s?.play() }
    func UNUserNotificationCenterSafe(_ f: (UNUserNotificationCenter) -> Void) { if !test { f(.current()) } }
    func notify(_ id: String, _ title: String, _ body: String) {
        UNUserNotificationCenterSafe { let c = UNMutableNotificationContent(); c.title = title; c.body = body; if id != "alarm" { c.sound = .default }; $0.add(UNNotificationRequest(identifier: id, content: c, trigger: nil)) }
    }
    nonisolated func userNotificationCenter(_ c: UNUserNotificationCenter, willPresent n: UNNotification) async -> UNNotificationPresentationOptions { [.banner, .sound, .list] }

    // MARK: Disk, Google Drive, kalender
    func refreshDisks() {
        tDisk = Date().timeIntervalSince1970
        Task { let L = await Task.detached { readDisks() }.value; apply(L) }
    }
    func apply(_ L: [Disk]) {
        let ids = L.map(\.id).sorted(); if ids != online { online = ids; store.touch() }
        for d in L { putDrive(d.id, d.name, "disk", d.total, d.free) }
    }
    func putDrive(_ id: String, _ name: String, _ kind: String, _ total: Double, _ free: Double) {
        let k = "lists/drives/\(id)", o = store.docs[k]
        if let o, o["src"] as? String == "auto", abs((num(o["free"]) ?? 0) - free) <= min(total * 0.005, 2e9), nowMs() - (num(o["at"]) ?? 0) < 3 * 36e5 { return }
        var d: Obj = o ?? [:]; if d["label"] as? Bool != true { d["name"] = name }
        d["kind"] = kind; d["total"] = total; d["free"] = free; d["at"] = nowMs(); d["src"] = "auto"; store.set(k, d)
    }
    func refreshCloud() async {
        for (k, d) in store.docs where k.hasPrefix("lists/drives/") {
            guard let u = d["url"] as? String, matches(u, GoogleDrive.rule) else { continue }; let id = String(k.dropFirst(13))
            if let r = GoogleDrive.parse(await GoogleDrive.fetch(u)) { cloudErr[id] = nil; if store.docs[k] != nil { putDrive(id, d["name"] as? String ?? "Google Drive", "cloud", r.total, r.free) } }
            else { cloudErr[id] = "Google belum ngasih angka. Cek internet, atau cek Deploy: Who has access harus Anyone." }
        }
        store.touch()
    }
    @objc func calendarChanged() { if calBusy { return }; calBusy = true; DispatchQueue.main.asyncAfter(deadline: .now() + 2) { [weak self] in self?.calBusy = false; self?.refreshCalendar() } }
    func refreshCalendar() {
        guard let g = store.docs["gcal"], g["on"] as? Bool == true else { return }
        guard calendar.allowed else { calErr = "Izin kalender lagi mati. Klik Ambil sekarang buat ngasih izin lagi."; store.touch(); return }
        calErr = ""; store.set("gcal", ["on": true, "at": nowMs(), "items": calendar.items()])
    }
    @objc func volumes() { refreshDisks() }
    @objc func screens() { DispatchQueue.main.asyncAfter(deadline: .now() + 0.6) { [weak self] in self?.island.place(); self?.wallpaper.rebuild() } }

    // MARK: Menu bar
    func statusItem() {
        let s = NSStatusBar.system.statusItem(withLength: NSStatusItem.variableLength); s.button?.image = NSImage(systemSymbolName: "sun.horizon.fill", accessibilityDescription: "Dari Timur"); s.button?.imagePosition = .imageLeading
        let m = NSMenu(); m.delegate = self; s.menu = m; status = s
    }
    func menuNeedsUpdate(_ m: NSMenu) {
        m.removeAllItems()
        func add(_ t: String, _ a: Selector, _ on: Bool? = nil, _ rep: String? = nil) { let i = NSMenuItem(title: t, action: a, keyEquivalent: ""); i.target = self; i.representedObject = rep; if let on { i.state = on ? .on : .off }; m.addItem(i) }
        add("Buka Dasbor", #selector(openDash)); m.addItem(.separator())
        add("Dynamic island", #selector(flip(_:)), prefs.isle, "isle"); add("Wallpaper hidup", #selector(flip(_:)), prefs.wall, "wall"); add("Wallpaper bisa diklik", #selector(flip(_:)), prefs.click && prefs.wall, "click"); add("Pengingat sholat dan jadwal", #selector(flip(_:)), prefs.rem, "rem"); m.addItem(.separator())
        add("Lokasi dan pengaturan", #selector(openSettings)); add("Buka otomatis saat Mac nyala", #selector(flipLogin), SMAppService.mainApp.status == .enabled); add("Simpan cadangan data...", #selector(saveBackup)); add("Pulihkan data...", #selector(loadBackup)); m.addItem(.separator())
        let v = Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? "?", i = NSMenuItem(title: "Dari Timur \(v)", action: nil, keyEquivalent: ""); i.isEnabled = false; m.addItem(i)
        let q = NSMenuItem(title: "Keluar", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q"); m.addItem(q)
    }
    @objc func openDash() { dash.show() }
    @objc func openSettings() { let fresh = dash.page == nil; dash.show(); DispatchQueue.main.asyncAfter(deadline: .now() + (fresh ? 1.2 : 0.1)) { [weak self] in self?.dash.page?.js("window.__dtSettings&&__dtSettings()") } }
    @objc func flip(_ i: NSMenuItem) { if let k = i.representedObject as? String { setPref(k, i.state != .on) } }
    @objc func flipLogin() { do { if SMAppService.mainApp.status == .enabled { try SMAppService.mainApp.unregister() } else { try SMAppService.mainApp.register() } } catch { say("Belum bisa diubah.", "Pindahin dulu app-nya ke folder Applications, lalu coba lagi. (\(error.localizedDescription))") } }
    @objc func saveBackup() { NSApp.activate(ignoringOtherApps: true); let p = NSSavePanel(); p.nameFieldStringValue = "Cadangan Dari Timur.json"; guard p.runModal() == .OK, let u = p.url else { return }; do { try store.backup?.write(to: u, options: .atomic) } catch { say("Cadangan gagal disimpan.", error.localizedDescription) } }
    @objc func loadBackup() {
        NSApp.activate(ignoringOtherApps: true); let p = NSOpenPanel(); p.allowedContentTypes = [.json]; guard p.runModal() == .OK, let u = p.url, let d = try? Data(contentsOf: u) else { return }
        let a = NSAlert(); a.messageText = "Ganti semua data dengan isi cadangan ini?"; a.informativeText = "Jadwal, fokus, catatan, dan tombol yang sekarang bakal ketimpa."; a.addButton(withTitle: "Ganti"); a.addButton(withTitle: "Batal")
        if a.runModal() == .alertFirstButtonReturn, !store.restore(d) { say("File ini bukan cadangan Dari Timur.", "Datanya ngga ada yang diubah.") }
    }
    func say(_ t: String, _ s: String) { NSApp.activate(ignoringOtherApps: true); let a = NSAlert(); a.messageText = t; a.informativeText = s; a.runModal() }
    /// Menu standar, biar Cmd+C, Cmd+V, Cmd+W, dan Cmd+Q jalan di kolom isian.
    func mainMenu() {
        let m = NSMenu(); func sub(_ t: String, _ L: [(String, Selector, String)]) { let i = NSMenuItem(), s = NSMenu(title: t); for (n, a, k) in L { s.addItem(NSMenuItem(title: n, action: a, keyEquivalent: k)) }; i.submenu = s; m.addItem(i) }
        sub("Dari Timur", [("Sembunyikan Dari Timur", #selector(NSApplication.hide(_:)), "h"), ("Keluar dari Dari Timur", #selector(NSApplication.terminate(_:)), "q")])
        sub("Edit", [("Undo", Selector(("undo:")), "z"), ("Redo", Selector(("redo:")), "Z"), ("Potong", #selector(NSText.cut(_:)), "x"), ("Salin", #selector(NSText.copy(_:)), "c"), ("Tempel", #selector(NSText.paste(_:)), "v"), ("Pilih semua", #selector(NSText.selectAll(_:)), "a")])
        sub("Jendela", [("Tutup", #selector(NSWindow.performClose(_:)), "w"), ("Kecilkan", #selector(NSWindow.performMiniaturize(_:)), "m")]); NSApp.mainMenu = m
    }
}

@main enum Main {
    @MainActor static func main() {
        let a = NSApplication.shared
        if ProcessInfo.processInfo.environment["DT_SELFTEST"] == nil, let id = Bundle.main.bundleIdentifier, let o = NSRunningApplication.runningApplications(withBundleIdentifier: id).first(where: { $0 != .current }) { o.activate(); return }
        let core = AppCore(); a.delegate = core; a.setActivationPolicy(.accessory); withExtendedLifetime(core) { a.run() }
    }
}

import AppKit
import WebKit

final class ClickWeb: WKWebView { override func acceptsFirstMouse(for event: NSEvent?) -> Bool { true } }
final class KeyPanel: NSPanel { override var canBecomeKey: Bool { true } }
final class KeyWindow: NSWindow { override var canBecomeKey: Bool { true } }
final class DragStrip: NSView { override func mouseDown(with event: NSEvent) { if event.clickCount == 2 { window?.performZoom(nil) } else { window?.performDrag(with: event) } } }

/// Nyajiin file tampilan dari dalam app lewat alamat daritimur://app/
final class Files: NSObject, WKURLSchemeHandler {
    static let types = ["html": "text/html", "js": "text/javascript", "css": "text/css", "woff2": "font/woff2", "txt": "text/plain"]
    func webView(_ webView: WKWebView, start task: any WKURLSchemeTask) {
        guard let url = task.request.url, let root = Bundle.main.resourceURL?.appendingPathComponent("web").standardizedFileURL else { return task.didFailWithError(URLError(.badURL)) }
        let f = root.appendingPathComponent(url.path == "/" || url.path.isEmpty ? "index.html" : url.path).standardizedFileURL
        guard f.path.hasPrefix(root.path + "/"), let type = Files.types[f.pathExtension], let d = try? Data(contentsOf: f),
              let r = HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: ["Content-Type": type == "font/woff2" ? type : type + "; charset=utf-8", "Content-Length": "\(d.count)", "Cache-Control": "no-store"]) else { return task.didFailWithError(URLError(.fileDoesNotExist)) }
        task.didReceive(r); task.didReceive(d); task.didFinish()
    }
    func webView(_ webView: WKWebView, stop task: any WKURLSchemeTask) {}
}

/// Satu halaman di satu jendela: isle, dash, atau wall.
@MainActor final class Page: NSObject, WKScriptMessageHandlerWithReply, WKNavigationDelegate {
    let role: String, web: ClickWeb; unowned let app: AppCore; weak var screen: NSScreen?; var errors: [String] = []
    init(_ role: String, _ app: AppCore, screen: NSScreen? = nil) {
        self.role = role; self.app = app; self.screen = screen
        let c = WKWebViewConfiguration(); c.setURLSchemeHandler(app.files, forURLScheme: "daritimur"); c.websiteDataStore = app.webData
        c.mediaTypesRequiringUserActionForPlayback = []; c.preferences.inactiveSchedulingPolicy = .none
        web = ClickWeb(frame: .zero, configuration: c); super.init()
        if app.test { c.userContentController.addUserScript(WKUserScript(source: "addEventListener('error',e=>webkit.messageHandlers.dt.postMessage(JSON.stringify({path:'/err',body:{e:String(e.message)+' @'+e.lineno}})));addEventListener('unhandledrejection',e=>webkit.messageHandlers.dt.postMessage(JSON.stringify({path:'/err',body:{e:'janji: '+String(e.reason&&e.reason.message||e.reason)}})))", injectionTime: .atDocumentStart, forMainFrameOnly: true)) }
        c.userContentController.addScriptMessageHandler(self, contentWorld: .page, name: "dt")
        web.navigationDelegate = self; web.autoresizingMask = [.width, .height]; web.allowsMagnification = false
        if role != "dash" { web.setValue(false, forKey: "drawsBackground") }
        web.load(URLRequest(url: URL(string: "daritimur://app/index.html?v=\(role)")!))
    }
    func js(_ s: String) { web.evaluateJavaScript(s, completionHandler: nil) }
    func push(_ json: String) { js("window.__dtPush&&__dtPush(\(json))") }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage, replyHandler: @escaping @MainActor @Sendable (Any?, String?) -> Void) {
        guard message.frameInfo.isMainFrame, message.frameInfo.securityOrigin.protocol == "daritimur", let s = message.body as? String, let m = jsonObj(s), let path = m["path"] as? String else { return replyHandler(nil, "pesan ngga dikenal") }
        let body = m["body"] as? Obj ?? [:]
        Task { @MainActor in
            if let r = await self.app.handle(path, body, self) { replyHandler(jsonText(r), nil) } else { replyHandler(nil, "ditolak: \(path)") }
        }
    }
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping @MainActor @Sendable (WKNavigationActionPolicy) -> Void) {
        guard let u = action.request.url else { return decisionHandler(.cancel) }
        if u.scheme == "daritimur" || u.scheme == "about" || u.scheme == "blob" { return decisionHandler(.allow) }
        if u.scheme == "https" { NSWorkspace.shared.open(u) }; decisionHandler(.cancel)
    }
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { webView.reload() }
}

func mainScreen() -> NSScreen? { NSScreen.screens.first }

/// Pil di tengah atas layar, melebar waktu didekati.
@MainActor final class Island {
    let page: Page, panel: KeyPanel; unowned let app: AppCore
    private(set) var open = false; private var size = CGSize(width: 216, height: 28), near = 0, poll: Timer?
    init(_ app: AppCore) {
        self.app = app; page = Page("isle", app)
        panel = KeyPanel(contentRect: NSRect(x: 0, y: 0, width: 216, height: 28), styleMask: [.borderless, .nonactivatingPanel], backing: .buffered, defer: false)
        panel.level = .statusBar; panel.collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary, .stationary, .ignoresCycle]
        panel.isOpaque = false; panel.backgroundColor = .clear; panel.hasShadow = false; panel.hidesOnDeactivate = false; panel.isMovable = false; panel.isReleasedWhenClosed = false; panel.canHide = false; panel.animationBehavior = .none
        panel.contentView = page.web; place(); panel.orderFrontRegardless()
        let t = Timer(timeInterval: 0.12, repeats: true) { [weak self] _ in MainActor.assumeIsolated { self?.look() } }; RunLoop.main.add(t, forMode: .common); poll = t
    }
    /// Halamannya tetap hidup walau island dimatiin, karena alarm dan jadwal diurus dari sini.
    func show() { let on = app.prefs.isle || open; panel.alphaValue = on ? 1 : 0; panel.ignoresMouseEvents = !on }
    func place() {
        guard let v = mainScreen()?.visibleFrame else { return }
        panel.setFrame(NSRect(x: (v.midX - size.width / 2).rounded(), y: v.maxY - size.height, width: size.width, height: size.height), display: true); show()
    }
    func fit(_ w: Double, _ h: Double, _ o: Bool) {
        size = CGSize(width: min(max(w, 100), 1000), height: min(max(h, 20), 700)); let was = open; open = o; place()
        if was, !o, panel.isKeyWindow { panel.orderOut(nil); panel.orderFrontRegardless() } // balikin fokus ketikan ke app sebelumnya
    }
    private func look() {
        guard app.prefs.isle || open, !app.test else { return }
        let m: CGFloat = open ? 14 : 0, p = NSEvent.mouseLocation, f = panel.frame, inside = p.x >= f.minX - m && p.x <= f.maxX + m && p.y >= f.minY - m && p.y <= f.maxY + 3
        if inside { near += 1; if near == 2 { page.js("window.__dtHover&&__dtHover(true)") } } else { if near > 0 || open { page.js("window.__dtHover&&__dtHover(false)") }; near = 0 }
    }
}

/// Wallpaper hidup, satu jendela per layar di lapisan desktop.
@MainActor final class Wallpaper {
    unowned let app: AppCore; private(set) var items: [(win: KeyWindow, page: Page)] = []
    init(_ app: AppCore) { self.app = app }
    func rebuild() {
        for i in items { i.win.orderOut(nil); i.win.close() }; items = []; guard app.prefs.wall else { return }
        for s in NSScreen.screens {
            let w = KeyWindow(contentRect: s.frame, styleMask: [.borderless], backing: .buffered, defer: false), p = Page("wall", app, screen: s)
            w.collectionBehavior = [.canJoinAllSpaces, .stationary, .ignoresCycle, .fullScreenNone]; w.isReleasedWhenClosed = false; w.hasShadow = false; w.isMovable = false; w.animationBehavior = .none; w.canHide = false
            w.backgroundColor = NSColor(red: 0.03, green: 0.16, blue: 0.2, alpha: 1); w.contentView = p.web; w.setFrame(s.frame, display: true); items.append((w, p))
        }
        layer()
    }
    /// Mode klik: di atas ikon desktop. Mode kunci: di bawah ikon, klik tembus ke desktop.
    func layer() {
        let click = app.prefs.click, base = Int(CGWindowLevelForKey(click ? .desktopIconWindow : .desktopWindow))
        for i in items { i.win.level = NSWindow.Level(rawValue: click ? base + 1 : base); i.win.ignoresMouseEvents = !click; i.win.orderFrontRegardless() }
    }
}

/// Jendela biasa buat ngatur semuanya.
@MainActor final class Dashboard: NSObject, NSWindowDelegate {
    unowned let app: AppCore; private(set) var page: Page?; private var win: NSWindow?
    init(_ app: AppCore) { self.app = app }
    func show() {
        if win == nil {
            let w = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 1360, height: 860), styleMask: [.titled, .closable, .miniaturizable, .resizable, .fullSizeContentView], backing: .buffered, defer: false), p = Page("dash", app)
            w.title = "Dari Timur"; w.titlebarAppearsTransparent = true; w.titleVisibility = .hidden; w.isReleasedWhenClosed = false; w.minSize = NSSize(width: 360, height: 420); w.backgroundColor = NSColor(red: 0.03, green: 0.16, blue: 0.2, alpha: 1); w.appearance = NSAppearance(named: .darkAqua)
            let box = NSView(frame: NSRect(x: 0, y: 0, width: 1360, height: 860)); p.web.frame = box.bounds; box.addSubview(p.web)
            let strip = DragStrip(frame: NSRect(x: 0, y: 860 - 34, width: 1360, height: 34)); strip.autoresizingMask = [.width, .minYMargin]; box.addSubview(strip)
            w.contentView = box; w.delegate = self; w.center(); w.setFrameAutosaveName("dasbor"); win = w; page = p
        }
        NSApp.setActivationPolicy(.regular); win?.makeKeyAndOrderFront(nil); NSApp.activate(ignoringOtherApps: true)
    }
    func windowWillClose(_ notification: Notification) { NSApp.setActivationPolicy(.accessory) }
}

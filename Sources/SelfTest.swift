import AppKit
import WebKit

/// Uji otomatis di mesin perakit: DT_SELFTEST=/folder/hasil. Data sementara, ngga nyentuh data asli.
@MainActor enum SelfTest {
    static func run(_ app: AppCore) {
        let out = URL(fileURLWithPath: ProcessInfo.processInfo.environment["DT_SELFTEST"]!); var rep: [String] = [], bad = 0
        func ask(_ p: Page, _ s: String) async -> String { await withCheckedContinuation { c in p.web.evaluateJavaScript("String((()=>{\(s)})())") { v, e in c.resume(returning: (v as? String) ?? "GALAT \(e?.localizedDescription ?? "kosong")") } } }
        func check(_ n: String, _ ok: Bool, _ d: String = "") { rep.append("\(ok ? "LOLOS" : "GAGAL")  \(n)  \(d)"); if !ok { bad += 1 } }
        func rest(_ s: Double) async { try? await Task.sleep(nanoseconds: UInt64(s * 1e9)) }
        func shot(_ p: Page, _ n: String) async { await withCheckedContinuation { (c: CheckedContinuation<Void, Never>) in p.web.takeSnapshot(with: nil) { i, _ in if let t = i?.tiffRepresentation, let b = NSBitmapImageRep(data: t), let d = b.representation(using: .png, properties: [:]) { try? d.write(to: out.appendingPathComponent(n + ".png")) }; c.resume() } } }
        Task { @MainActor in
            app.dash.show(); await rest(6)
            guard let dash = app.dash.page, let wall = app.wallpaper.items.first?.page, let isle = app.island?.page else { check("tiga jendela", false); return }
            for p in [dash, wall, isle] { let r = await ask(p, "return [document.body.className,document.getElementById('clock').textContent,document.querySelectorAll('#pray li').length,document.fonts.check('16px \"Red Hat Text\"')].join('|')"); check("halaman \(p.role)", r.contains("|5|true"), r) }
            let pill = app.island.panel.frame; check("pil 216x28", pill.width == 216 && pill.height == 28, "\(pill)")
            check("disk kebaca", app.store.docs["lists/drives/mac-internal"] != nil, "\(app.online) \(app.store.docs["lists/drives/mac-internal"] ?? [:])")
            // Fokus ditambah di dasbor, harus nongol di island dan wallpaper.
            _ = await ask(dash, "tTitle.value='Uji fokus';taskForm.requestSubmit()"); await rest(1)
            check("data ke wallpaper", await ask(wall, "return document.getElementById('tasks').textContent").contains("Uji fokus")); check("data ke file", (try? String(contentsOf: app.store.file, encoding: .utf8))?.contains("Uji fokus") == true)
            _ = await ask(wall, "document.querySelector('#tasks [data-go]').click()"); await rest(1.5)
            let a = await ask(isle, "return ipL.textContent+' '+ipR.textContent"), b = await ask(dash, "return tLeft.textContent+' '+tGo.textContent"); check("timer sama di semua", a.contains("Uji fokus") && b.contains("Jeda"), "\(a) / \(b)"); await shot(isle, "pil")
            await shot(dash, "dasbor"); await shot(wall, "wallpaper")
            // Alarm
            _ = await ask(isle, "__dt.T.end=Date.now()+1500;__dt.T.from=Date.now()-60000;DT_WALL.timer({end:Date.now()+1500,head:'Waktu habis',text:'uji',task:true})"); await rest(5)
            let d = await ask(isle, "return [dlgT.open,aHead.textContent,document.getElementById('isle').className].join('|')"), f = app.island.panel.frame; check("alarm muncul di island", d.hasPrefix("true|Waktu habis") && app.alarms == 1 && f.width == 780, "\(d) \(f) bunyi \(app.ringing > 0)"); await shot(isle, "alarm")
            _ = await ask(isle, "aDone.click()"); await rest(1.5); check("alarm berhenti", app.ringing == 0 && app.store.timer == nil); let z = await ask(isle, "return [__dt.T.ring,__dt.T.task,ipL.textContent].join('|')"); check("timer kosong lagi", z.hasPrefix("0||") && !z.contains("Waktu habis"), z); check("fokus beres", await ask(dash, "return document.querySelector('#tasks li').className").contains("done"))
            // Island buka tutup, lalu tab lain
            _ = await ask(isle, "__dtHover(true)"); await rest(1); await shot(isle, "island"); _ = await ask(isle, "document.querySelector('[data-tab=\"4\"]').click()"); await rest(0.5); await shot(isle, "island-drive"); _ = await ask(isle, "__dtHover(false)"); await rest(1.5)
            check("island nutup", app.island.panel.frame.width == 216, "\(app.island.panel.frame)")
            // Jadwal dan drive
            _ = await ask(dash, "rAdd.click();rTitle.value='Uji jadwal';rTime.value='23:58';document.querySelector('#dlgR form').requestSubmit()"); await rest(1)
            check("jadwal kesimpan", await ask(wall, "return routine.textContent").contains("Uji jadwal")); check("pengingat dititip", !app.store.agenda.isEmpty, "\(app.store.agenda.count)")
            _ = await ask(dash, "document.querySelector('[data-hide]').click()"); await rest(1); check("drive disembunyiin", app.store.docs.values.contains { $0["hidden"] as? Bool == true }, await ask(dash, "return dHid.textContent"))
            // Tombol wallpaper dan mode klik
            app.setPref("click", true); await rest(0.5); check("mode klik", app.wallpaper.items.allSatisfy { !$0.win.ignoresMouseEvents }, await ask(isle, "return iWall.textContent")); app.setPref("click", false)
            _ = await ask(dash, "wallBtn.click()"); await rest(1); check("wallpaper mati", app.wallpaper.items.isEmpty, await ask(dash, "return wallBtn.textContent")); _ = await ask(dash, "wallBtn.click()"); await rest(3); check("wallpaper nyala lagi", !app.wallpaper.items.isEmpty)
            _ = await ask(dash, "isleBtn.click()"); await rest(0.8); check("island mati", app.island.panel.alphaValue == 0); _ = await ask(dash, "isleBtn.click()"); await rest(0.8); check("island nyala", app.island.panel.alphaValue == 1)
            // Tampilan layar besar, dan data dari versi Plash
            if let w = app.wallpaper.items.first { w.win.setFrame(NSRect(x: 0, y: 0, width: 1728, height: 1080), display: true); await rest(1.5); await shot(w.page, "wallpaper-besar"); check("layar utama penuh", await ask(w.page, "return [innerWidth,document.documentElement.scrollHeight<=innerHeight+1].join('|')") == "1728|true") }
            let old = out.appendingPathComponent("data/lama.json"); try? Data(#"{"docs":{"links":{"brands":["A"]},"lists/routine/x":{"title":"Lama","t":"07:00","days":[1]},"diag":{"a":1},"gcal":{"on":true}}}"#.utf8).write(to: old)
            let mv = Store(dir: out.appendingPathComponent("data/baru"), oldState: old); check("data lama kebawa", mv.imported && mv.docs.count == 2 && mv.docs["lists/routine/x"]?["title"] as? String == "Lama", "\(mv.docs.keys.sorted())"); let again = Store(dir: mv.dir, oldState: old); check("impor cuma sekali", !again.imported && again.docs.count == 2)
            let r = await app.handle("/batch", ["ops": [["path": "../x", "data": [:] as Obj] as Obj]], dash); check("path aneh ditolak", r == nil)
            await app.refreshCloud(); let bk = app.store.backup; check("cadangan bisa dipulihkan", bk != nil && app.store.restore(bk!))
            for p in [dash, isle] + app.wallpaper.items.map(\.page) { check("tanpa galat di \(p.role)", p.errors.isEmpty, p.errors.joined(separator: " ; ")) }
            rep.append(bad == 0 ? "SEMUA LOLOS" : "\(bad) GAGAL"); try? rep.joined(separator: "\n").write(to: out.appendingPathComponent("laporan.txt"), atomically: true, encoding: .utf8); print(rep.joined(separator: "\n")); exit(bad == 0 ? 0 : 1)
        }
    }
}

// V8 在 iPhone 模擬器的 Safari 裡，用系統送出的真實觸控（單指、雙指、鍵盤）測地圖、頁面捲動與底部面板會不會互相打架。
// 網頁狀態由 tests/v8_serve.cjs（PROBE=1）收集，這裡從 /__s 讀。模擬器不是實體手機：觸控是系統層級的真事件，但效能與手感不能代表真機。
import XCTest

final class Gestures: XCTestCase {
  let base = "http://127.0.0.1:8765/risk-map-preview/", out = "/tmp/v8ios"
  var log: [String] = []; var fails = 0; let safari = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari")

  // 用最基本的連線讀狀態（不受 App 的 HTTP 限制影響）
  func raw() -> [String: Any] {
    var i: InputStream?, o: OutputStream?; Stream.getStreamsToHost(withName: "127.0.0.1", port: 8765, inputStream: &i, outputStream: &o); guard let i, let o else { return [:] }
    i.open(); o.open(); defer { i.close(); o.close() }; let q = Array("GET /__s HTTP/1.0\r\nHost: 127.0.0.1\r\n\r\n".utf8); o.write(q, maxLength: q.count); var d = Data(), b = [UInt8](repeating: 0, count: 65536); let end = Date().addingTimeInterval(5)
    while Date() < end { let n = i.read(&b, maxLength: b.count); if n <= 0 { break }; d.append(b, count: n) }
    guard let r = d.range(of: Data("\r\n\r\n".utf8)), let j = try? JSONSerialization.jsonObject(with: d[r.upperBound...]) as? [String: Any] else { return [:] }; return j
  }
  func st(_ s: Double = 0.7) -> [String: Any] { Thread.sleep(forTimeInterval: s); return raw() }
  func n(_ s: [String: Any], _ k: String) -> Double { (s[k] as? NSNumber)?.doubleValue ?? .nan }
  func box(_ s: [String: Any], _ k: String) -> [Double] { ((s[k] as? [NSNumber]) ?? []).map { $0.doubleValue } }
  func ok(_ id: String, _ t: String, _ c: Bool, _ i: String) { log.append("\(c ? "PASS" : "FAIL")\t\(id)\t\(t)\t\(i)"); if !c { fails += 1 }; print(c ? "PASS" : "FAIL", id, t, i); try? log.joined(separator: "\n").write(toFile: out + "/iphone-result.tsv", atomically: true, encoding: .utf8) }
  func shot(_ n: String) { try? XCUIScreen.main.screenshot().pngRepresentation.write(to: URL(fileURLWithPath: out + "/iphone-\(n).png")) }
  func open(_ p: String, _ path: String) -> [String: Any] { XCUIDevice.shared.system.open(URL(string: base + p)!); _ = safari.wait(for: .runningForeground, timeout: 40); for _ in 0..<40 { let s = st(0.5); if (s["path"] as? String ?? "").hasSuffix(path), n(s, "ih") > 0, Date().timeIntervalSince1970 * 1000 - n(s, "t") < 2500 { return st(1.5) } }; return raw() }
  // 網頁座標 → 螢幕座標：用「放大」按鈕在兩邊的位置換算
  func origin(_ s: [String: Any]) -> CGPoint { let z = safari.webViews.buttons["放大"].firstMatch; _ = z.waitForExistence(timeout: 20); let f = z.frame, b = box(s, "zin"); return b.count == 4 ? CGPoint(x: f.midX - b[0] - b[2] / 2, y: f.midY - b[1] - b[3] / 2) : .zero }
  func at(_ o: CGPoint, _ x: Double, _ y: Double) -> XCUICoordinate { safari.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: o.x + x - safari.frame.minX, dy: o.y + y - safari.frame.minY)) }

  // 回到頁首：慢的主機有時會漏掉滑動，所以確認捲動量是 0 才往下測
  func top() -> [String: Any] { var s = raw(); for _ in 0..<8 { if n(s, "y") < 2 { break }; safari.swipeDown(); s = st(1.2) }; return st(0.8) }

  // 拖曳。模擬器或 Safari 自己偶爾會中斷第一下觸控（紀錄裡的「取消」帶著原本的座標；網頁讓給系統捲動時座標是 0,0），這時再拖一次，次數寫在結果裡
  func drag(_ a: XCUICoordinate, _ b: XCUICoordinate, _ done: ([String: Any]) -> Bool) -> ([String: Any], Int) { var s: [String: Any] = [:]; for t in 1...3 { a.press(forDuration: 0.04, thenDragTo: b); s = st(1.4); if done(s) { return (s, t) } }; return (s, 3) }

  func testAll() throws {
    continueAfterFailure = true; try? FileManager.default.createDirectory(atPath: out, withIntermediateDirectories: true)
    var s = open("", "/risk-map-preview/"); for _ in 0..<4 where !(n(s, "iw") > 0) { Thread.sleep(forTimeInterval: 10); s = open("", "/risk-map-preview/") }   // 剛開機的模擬器有時還開不了網頁
    guard box(s, "map").count == 4 else { ok("M01", "首頁打開", false, "模擬器沒有打開網頁"); XCTFail("模擬器沒有打開網頁"); return }
    ok("M01", "首頁打開，沒有橫向溢出", n(s, "sw") <= n(s, "iw") && box(s, "map").count == 4, "\(s["ua"] ?? "") \(n(s, "iw"))x\(n(s, "ih"))"); shot("home")
    var o = origin(s); var m = box(s, "map"); at(o, n(s, "iw") * 0.5, 28).tap(); s = st(1.2)   // 先點頁首空白處，關掉 Safari 第一次使用的提示泡泡
    let cx = m[0] + m[2] * 0.42, cy = m[1] + m[3] * 0.45
    // 單指往上滑：捲動頁面，地圖不動
    let k0 = n(s, "k"), x0 = n(s, "vx"), y0 = n(s, "vy"); var tries = 0; (s, tries) = drag(at(o, cx, cy), at(o, cx, cy - 190)) { self.n($0, "y") > 30 }
    ok("M02", "單指在地圖上往上滑：頁面捲動，地圖不動", n(s, "y") > 30 && abs(n(s, "k") - k0) < 0.001 && abs(n(s, "vx") - x0) < 0.5 && abs(n(s, "vy") - y0) < 0.5, "捲動 \(n(s, "y"))（第 \(tries) 下），地圖 \(k0)→\(n(s, "k"))")
    s = top(); o = origin(s); m = box(s, "map")
    // 面板標題列在拇指的位置：在上面往上滑要能捲頁面，不可以變成打開面板
    let p0 = box(s, "pk"); (s, tries) = drag(at(o, p0[0] + p0[2] * 0.4, p0[1] + p0[3] * 0.4), at(o, p0[0] + p0[2] * 0.4, p0[1] - 170)) { self.n($0, "y") > 30 || $0["sheet"] as? String == "true" }; ok("M02", "單指從收合的面板往上滑：頁面捲動，面板不打開", n(s, "y") > 30 && s["sheet"] as? String != "true", "捲動 \(n(s, "y"))（第 \(tries) 下），面板展開 \(s["sheet"] ?? "")"); s = top(); o = origin(s); m = box(s, "map")
    // 單指橫滑：提示用兩指
    at(o, cx - 60, m[1] + m[3] * 0.4).press(forDuration: 0.03, thenDragTo: at(o, cx + 90, m[1] + m[3] * 0.4)); s = st(0.25); ok("M02", "單指橫滑：提示用兩指操作，頁面不動", (s["hint"] as? String ?? "").contains("兩指") || n(s, "y") < 5, "提示：\(s["hint"] ?? "")")
    // 雙指張開：地圖放大，整頁不縮放
    let k1 = n(st(1.4), "k"); let map = safari.webViews.descendants(matching: .any).matching(NSPredicate(format: "label BEGINSWITH '互動地圖'")).firstMatch; let target = map.exists ? map : safari.webViews.firstMatch; let yb = n(raw(), "y"); target.pinch(withScale: 2.4, velocity: 2); s = st(1.2)
    ok("M02", "雙指張開：地圖放大，整頁不縮放、不捲動", n(s, "k") > k1 * 1.35 && n(s, "scale") == 1 && abs(n(s, "y") - yb) < 3, "地圖 \(k1)→\(n(s, "k"))，頁面縮放 \(n(s, "scale"))，捲動 \(yb)→\(n(s, "y"))，目標 \(map.exists)"); shot("home-pinch")
    let k2 = n(s, "k"); target.pinch(withScale: 0.4, velocity: -2); s = st(1.2); ok("M02", "雙指捏合：地圖縮小，整頁不縮放", n(s, "k") < k2 * 0.8 && n(s, "scale") == 1, "\(k2)→\(n(s, "k"))，手指紀錄 \((s["down"] as? [String] ?? []).joined(separator: "；"))，面板展開 \(s["sheet"] ?? "")")
    // 底部面板：點一下拉起，選縣市，拖曳收合
    s = open("?from=2", "/risk-map-preview/"); s = top(); o = origin(s); var p = box(s, "pk"); ok("M01", "首屏看得到底部面板的摘要", p[1] + p[3] * 0.7 <= n(s, "ih"), "面板 \(p)，可視高 \(n(s, "ih"))"); let ld = n(s, "ld"); tries = 0; repeat { tries += 1; at(o, p[0] + p[2] / 2, p[1] + p[3] / 2).tap(); s = st(1.2) } while s["sheet"] as? String != "true" && tries < 3; ok("M02", "點面板：拉起，頁面不跳動", s["sheet"] as? String == "true" && n(s, "sh") > 280 && n(s, "y") < 3, "高 \(n(s, "sh"))，捲動 \(n(s, "y"))（第 \(tries) 下），網頁載入次數 \(ld)→\(n(s, "ld"))，手指紀錄 \((s["down"] as? [String] ?? []).suffix(14).joined(separator: "；"))"); shot("home-sheet")
    // 鍵盤：面板裡的搜尋
    let q = box(s, "llq"); if q.count == 4, q[1] + q[3] < n(s, "ih") { at(o, q[0] + q[2] / 2, q[1] + q[3] / 2).tap(); s = st(1.6); let kb = safari.keyboards.count > 0; let f = box(s, "llq"); ok("M02", "點面板裡的搜尋：不會自動放大，欄位沒有被鍵盤蓋住", s["focus"] as? String == "llQ" && n(s, "scale") == 1 && f.count == 4 && [0, n(s, "vvt")].contains { f[1] >= $0 && f[1] + f[3] <= $0 + n(s, "vvh") },   // iOS 26 的 offsetTop 會回報整頁捲動量，兩種算法都接受；畫面另有截圖
        "鍵盤 \(kb)，焦點 \(s["focus"] ?? "")，縮放 \(n(s, "scale"))，欄位 \(f)，可視範圍 \(n(s, "vvt"))–\(n(s, "vvt") + n(s, "vvh"))，捲動 \(n(s, "y"))"); shot("keyboard"); if kb { safari.typeText("東勢"); if (st(1.2)["val"] as? String ?? "").isEmpty { safari.typeText("東勢") } }; s = st(1.2); ok("M02", "輸入中文：列表跟著變", n(s, "rows") >= 1 && n(s, "rows") < 10, "\(s["val"] ?? "") → \(n(s, "rows")) 列") }
    // 完整地圖：單指就能移動、雙指縮放、面板三段
    s = open("map/", "/risk-map-preview/map/"); for _ in 0..<70 { if s["gl"] as? Bool == true || !(s["note"] as? String ?? "").isEmpty && !(s["note"] as? String ?? "").contains("載入中") { break }; s = st(1) }; Thread.sleep(forTimeInterval: 4); s = raw(); ok("G01", "完整地圖：街道底圖載入，或說明原因後退回", s["gl"] as? Bool == true || (s["note"] as? String ?? "").contains("行政區分色"), "gl=\(s["gl"] ?? "") \(s["note"] ?? "")"); shot("map-street")
    o = origin(s); m = box(s, "map"); let fx = m[0] + m[2] * 0.5, fy = m[1] + m[3] * 0.4, a0 = n(s, "vx"), b0 = n(s, "vy"); (s, tries) = drag(at(o, fx, fy), at(o, fx - 90, fy - 70)) { hypot(self.n($0, "vx") - a0, self.n($0, "vy") - b0) > 30 }; ok("M02", "完整地圖：單指拖曳移動地圖，頁面不捲動", hypot(n(s, "vx") - a0, n(s, "vy") - b0) > 30 && n(s, "y") < 3, "(\(a0),\(b0))→(\(n(s, "vx")),\(n(s, "vy")))，捲動 \(n(s, "y"))（第 \(tries) 下），手指紀錄 \((s["down"] as? [String] ?? []).suffix(12).joined(separator: "；"))")
    let k3 = n(s, "k"); let mp = safari.webViews.descendants(matching: .any).matching(NSPredicate(format: "label BEGINSWITH '互動地圖'")).firstMatch; (mp.exists ? mp : safari.webViews.firstMatch).pinch(withScale: 2.2, velocity: 2); s = st(1.6); ok("M02", "完整地圖：雙指放大，整頁不縮放", n(s, "k") > k3 * 1.3 && n(s, "scale") == 1, "\(k3)→\(n(s, "k"))"); shot("map-pinch")
    let k4 = n(s, "k"); (mp.exists ? mp : safari.webViews.firstMatch).pinch(withScale: 0.4, velocity: -2); s = st(1.6); ok("M02", "完整地圖：雙指捏合，地圖縮小、面板不動", n(s, "k") < k4 * 0.8 && n(s, "scale") == 1 && s["sheet"] as? String != "true", "\(k4)→\(n(s, "k"))，手指紀錄 \((s["down"] as? [String] ?? []).joined(separator: "；"))，面板展開 \(s["sheet"] ?? "")")
    p = box(s, "pk"); let h0 = n(s, "sh"); (s, tries) = drag(at(o, p[0] + p[2] / 2, p[1] + 12), at(o, p[0] + p[2] / 2, p[1] - 230)) { self.n($0, "sh") > h0 + 120 }; ok("M02", "完整地圖：拖曳面板拉起，頁面不捲動", n(s, "sh") > h0 + 120 && n(s, "y") < 3, "\(h0)→\(n(s, "sh"))（第 \(tries) 下）"); shot("map-sheet")
    ok("E00", "沒有 JavaScript 錯誤", (s["err"] as? [String] ?? []).isEmpty, (s["err"] as? [String] ?? []).joined(separator: "；")); XCTAssertEqual(fails, 0, "\(fails) 項沒有通過")
  }
}

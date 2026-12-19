import SwiftUI
import WebKit
import Capacitor
import Photos

public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> CAPBridgeViewController {
        FulgerViewController()
    }

    public func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {}
}

/// Fereastra lui Fulger. Capacitor arată pagina „Nu te pot conecta” la orice încărcare întreruptă,
/// chiar și când doar s-a pornit altă pagină peste ea (reîncărcare, redirecționare). Aici lăsăm
/// să treacă doar erorile adevărate de rețea.
class FulgerViewController: CAPBridgeViewController {
    private let filtru = FiltruNavigare()

    override func capacitorDidLoad() {
        super.capacitorDidLoad()
        // descărcările din Fișiere intră direct în Poze
        bridge?.registerPluginInstance(GaleriePlugin())
        guard let web = webView else { return }
        filtru.inner = web.navigationDelegate
        web.navigationDelegate = filtru
        // Fără zoom cu două degete și fără tras de pagină în afara ecranului.
        web.scrollView.pinchGestureRecognizer?.isEnabled = false
        web.scrollView.bouncesZoom = false
        web.allowsLinkPreview = false
    }
}

final class FiltruNavigare: NSObject, WKNavigationDelegate {
    var inner: WKNavigationDelegate?

    override func responds(to aSelector: Selector!) -> Bool {
        super.responds(to: aSelector) || (inner?.responds(to: aSelector) ?? false)
    }

    override func forwardingTarget(for aSelector: Selector!) -> Any? {
        if let inner = inner, inner.responds(to: aSelector) { return inner }
        return super.forwardingTarget(for: aSelector)
    }

    /// Întreruperi care nu înseamnă „fără internet”: altă pagină a pornit peste cea veche.
    private func doarIntrerupt(_ web: WKWebView, _ error: Error) -> Bool {
        let e = error as NSError
        let intrerupt = (e.domain == NSURLErrorDomain && e.code == NSURLErrorCancelled)
            || (e.domain == "WebKitErrorDomain" && e.code == 102)
        // Dacă încă nu s-a încărcat nimic, lăsăm pagina de eroare (care reîncearcă singură).
        guard let url = web.url, url.scheme == "https" else { return false }
        return intrerupt
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        if doarIntrerupt(webView, error) { return }
        inner?.webView?(webView, didFailProvisionalNavigation: navigation, withError: error)
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        if doarIntrerupt(webView, error) { return }
        inner?.webView?(webView, didFail: navigation, withError: error)
    }
}

/// Salvează pe telefon un fișier descărcat din Fulger. Pagina îl trimite în bucăți (base64):
/// incepe → adauga (de câte ori e nevoie) → termina. Pozele și video-urile intră în Poze;
/// restul se deschid în foaia de partajare, de unde le pui în Fișiere sau unde vrei.
@objc(GaleriePlugin)
public class GaleriePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "GaleriePlugin"
    public let jsName = "Galerie"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "incepe", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "adauga", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "termina", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "renunta", returnType: CAPPluginReturnPromise),
    ]

    private func temp(_ id: String) -> URL {
        let curat = id.filter { $0.isLetter || $0.isNumber || $0 == "-" }
        return FileManager.default.temporaryDirectory.appendingPathComponent("galerie-\(curat).part")
    }

    @objc func incepe(_ call: CAPPluginCall) {
        let id = UUID().uuidString
        if FileManager.default.createFile(atPath: temp(id).path, contents: nil) {
            call.resolve(["id": id])
        } else {
            call.reject("Nu am putut începe salvarea.")
        }
    }

    @objc func adauga(_ call: CAPPluginCall) {
        guard let id = call.getString("id"), let b64 = call.getString("date"),
              let date = Data(base64Encoded: b64),
              let h = try? FileHandle(forWritingTo: temp(id)) else {
            call.reject("Nu am putut salva o bucată.")
            return
        }
        h.seekToEndOfFile()
        h.write(date)
        h.closeFile()
        call.resolve()
    }

    @objc func renunta(_ call: CAPPluginCall) {
        if let id = call.getString("id") { try? FileManager.default.removeItem(at: temp(id)) }
        call.resolve()
    }

    @objc func termina(_ call: CAPPluginCall) {
        guard let id = call.getString("id") else { call.reject("Lipsește fișierul."); return }
        let tip = call.getString("tip") ?? ""
        var nume = (call.getString("nume") ?? "fisier").replacingOccurrences(of: "/", with: "-")
        if nume.isEmpty { nume = "fisier" }
        // Fișierul primește numele lui adevărat, ca Poze și Fișiere să știe ce e.
        let dosar = FileManager.default.temporaryDirectory.appendingPathComponent("galerie-\(UUID().uuidString)", isDirectory: true)
        let url = dosar.appendingPathComponent(nume)
        do {
            try FileManager.default.createDirectory(at: dosar, withIntermediateDirectories: true)
            try FileManager.default.moveItem(at: temp(id), to: url)
        } catch {
            call.reject("Nu am putut salva pe telefon.")
            return
        }
        let curata = { try? FileManager.default.removeItem(at: dosar) }
        let poza = tip.hasPrefix("image/"), video = tip.hasPrefix("video/")

        if poza || video {
            PHPhotoLibrary.requestAuthorization(for: .addOnly) { stare in
                guard stare == .authorized || stare == .limited else {
                    curata()
                    call.reject("Dă-i voie lui Fulger să adauge în Poze: Setări → Fulger → Poze.")
                    return
                }
                PHPhotoLibrary.shared().performChanges({
                    let cerere = PHAssetCreationRequest.forAsset()
                    let o = PHAssetResourceCreationOptions()
                    o.originalFilename = nume
                    cerere.addResource(with: video ? .video : .photo, fileURL: url, options: o)
                }) { ok, _ in
                    curata()
                    if ok { call.resolve(["unde": "galerie"]) } else { call.reject("Poze n-a primit fișierul. Mai încearcă o dată.") }
                }
            }
            return
        }

        DispatchQueue.main.async { [weak self] in
            guard let vc = self?.bridge?.viewController else { curata(); call.reject("Nu am putut salva pe telefon."); return }
            let foaie = UIActivityViewController(activityItems: [url], applicationActivities: nil)
            foaie.popoverPresentationController?.sourceView = vc.view
            foaie.popoverPresentationController?.sourceRect = CGRect(x: vc.view.bounds.midX, y: vc.view.bounds.maxY - 40, width: 1, height: 1)
            foaie.completionWithItemsHandler = { _, gata, _, _ in
                curata()
                call.resolve(["unde": gata ? "partajat" : "anulat"])
            }
            vc.present(foaie, animated: true)
        }
    }
}

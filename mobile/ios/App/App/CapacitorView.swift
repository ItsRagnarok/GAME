import SwiftUI
import WebKit
import Capacitor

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

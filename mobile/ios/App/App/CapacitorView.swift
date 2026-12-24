import SwiftUI
import Capacitor

public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> CAPBridgeViewController {
        HuelleViewController()
    }

    public func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {}
}

/// Hintergrund hinter der Oberfläche in den Farben der App (hell/dunkel): kein weißes Aufblitzen beim Start, Drehen und Einblenden der Tastatur
class HuelleViewController: CAPBridgeViewController {
    override func viewDidLoad() {
        super.viewDidLoad()
        let grund = UIColor(named: "Grund") ?? .black
        view.backgroundColor = grund
        webView?.isOpaque = false
        webView?.backgroundColor = grund
        webView?.scrollView.backgroundColor = grund
        webView?.allowsLinkPreview = false
    }
}

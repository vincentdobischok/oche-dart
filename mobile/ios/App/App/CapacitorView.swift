import AVFoundation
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
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(StimmenPlugin())
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        let grund = UIColor(named: "Grund") ?? .black
        view.backgroundColor = grund
        webView?.isOpaque = false
        webView?.backgroundColor = grund
        webView?.scrollView.backgroundColor = grund
        webView?.allowsLinkPreview = false
        #if DEBUG
        rauchtest()
        #endif
    }

    #if DEBUG
    /// Nur im Debug-Bau und nur, wenn der Rauchtest (mobile/test/ios.mjs) beim Start den Pfad mitgibt:
    /// führt die dort abgelegte Datei in der Seite aus und schreibt die Antwort als antwort.json daneben.
    private func rauchtest() {
        guard let pfad = ProcessInfo.processInfo.environment["DARTPATH_RAUCHTEST"] else { return }
        let befehl = URL(fileURLWithPath: pfad)
        let antwort = befehl.deletingLastPathComponent().appendingPathComponent("antwort.json")
        Task { @MainActor [weak self] in
            while let web = self?.webView {
                try? await Task.sleep(nanoseconds: 200_000_000)
                guard !web.isLoading, let code = try? String(contentsOf: befehl, encoding: .utf8) else { continue }
                try? FileManager.default.removeItem(at: befehl)
                var text: String
                do {
                    text = try await web.callAsyncJavaScript(code, arguments: [:], in: nil, contentWorld: .page) as? String ?? "{\"f\":\"leer\"}"
                } catch {
                    text = "{\"f\":\"Seite neu geladen oder Fehler im Skript\"}"
                }
                try? text.write(to: antwort, atomically: true, encoding: .utf8)
            }
        }
    }
    #endif
}

/// Stimmen des Systems für den Ansager. iOS braucht für die erste Liste je nach Gerät viele Sekunden.
/// Alle Bausteine teilen sich eine Warteschlange, deshalb läuft die Abfrage daneben: Sonst warten Sicherung und Startbild mit.
@objc(StimmenPlugin)
class StimmenPlugin: CAPPlugin, CAPBridgedPlugin {
    let identifier = "StimmenPlugin"
    let jsName = "Stimmen"
    let pluginMethods: [CAPPluginMethod] = [CAPPluginMethod(name: "liste", returnType: CAPPluginReturnPromise)]

    @objc func liste(_ call: CAPPluginCall) {
        DispatchQueue.global(qos: .utility).async {
            let voices = AVSpeechSynthesisVoice.speechVoices().map { ["name": $0.name, "lang": $0.language, "voiceURI": $0.identifier] }
            call.resolve(["voices": voices])
        }
    }
}

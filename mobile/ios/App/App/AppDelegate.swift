import AVFoundation
import UIKit
import Capacitor

class AppDelegate: NSObject, UIApplicationDelegate {
    func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        // Töne und Ansager auch bei stummgeschaltetem iPhone; Musik aus anderen Apps läuft weiter
        try? AVAudioSession.sharedInstance().setCategory(.playback, options: [.mixWithOthers])
        webSpeicherOhneICloud()
        return true
    }

    func applicationDidEnterBackground(_ application: UIApplication) {
        webSpeicherOhneICloud()
    }

    /// Im Web-Speicher liegen die Anmelde-Schlüssel: nicht in die iCloud-Sicherung. Gesichert wird die Kopie des Spielstands ohne Schlüssel (Library/stand, dev/src/native.js).
    private func webSpeicherOhneICloud() {
        guard var ordner = FileManager.default.urls(for: .libraryDirectory, in: .userDomainMask).first?.appendingPathComponent("WebKit", isDirectory: true) else { return }
        try? FileManager.default.createDirectory(at: ordner, withIntermediateDirectories: true)
        var werte = URLResourceValues()
        werte.isExcludedFromBackup = true
        try? ordner.setResourceValues(werte)
    }

    func application(
        _ application: UIApplication,
        configurationForConnecting connectingSceneSession: UISceneSession,
        options: UIScene.ConnectionOptions
    ) -> UISceneConfiguration {
        let configuration = UISceneConfiguration(name: nil, sessionRole: connectingSceneSession.role)
        configuration.delegateClass = SceneDelegate.self
        return configuration
    }

    func application(
        _ application: UIApplication,
        supportedInterfaceOrientationsFor window: UIWindow?
    ) -> UIInterfaceOrientationMask {
        ApplicationDelegateProxy.shared.application(application, supportedInterfaceOrientationsFor: window)
    }
}

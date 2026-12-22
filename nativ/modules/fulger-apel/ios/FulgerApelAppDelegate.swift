// La fiecare pornire (și când iOS o pornește în fundal pentru un apel), aplicația se înscrie la PushKit
// și își pregătește CallKit, ca un apel să sune chiar dacă aplicația era închisă.
import ExpoModulesCore
import UIKit

public class FulgerApelAppDelegate: ExpoAppDelegateSubscriber {
  public func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
    ApelCentral.shared.porneste()
    return true
  }
}

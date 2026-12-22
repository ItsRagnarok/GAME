// Apelul lui Fulger cu aplicația închisă și telefonul blocat: iOS pornește aplicația în fundal pentru apel,
// dar nu deschide nicio scenă, iar React Native (deci vocea) pornește doar din SceneDelegate. Pluginul pune în
// AppDelegate.swift un ajutor care, la cererea modulului de apel (ApelCentral, la răspuns), pornește React Native
// într-o fereastră ascunsă, iar în SceneDelegate.swift folosirea aceleiași ferestre când deschizi aplicația.
// Ori schimbă ambele fișiere, ori niciunul (fără ele, apelul merge doar cu aplicația deschisă sau în fundal).
const fs = require("fs");
const path = require("path");
const { withDangerousMod } = require("expo/config-plugins");

const SEMN = "FulgerApelReact";

const AJUTOR = `

// Fulger (pus de modules/fulger-apel/app.plugin.js): un apel răspuns cu aplicația închisă și telefonul blocat.
// iOS nu deschide atunci nicio scenă, deci SceneDelegate n-ar porni React Native și vocea n-ar începe.
// La cererea modulului de apel (ApelCentral), îl pornim într-o fereastră ascunsă; când deschizi aplicația,
// SceneDelegate pune pe ecran exact fereastra asta, fără o a doua pornire.
final class FulgerApelReact {
  static var fereastra: UIWindow?
  private static var observator: NSObjectProtocol?

  static func asculta() {
    guard FulgerApelReact.observator == nil else { return }
    FulgerApelReact.observator = NotificationCenter.default.addObserver(
      forName: Notification.Name("FulgerApelPornesteReact"),
      object: nil,
      queue: OperationQueue.main
    ) { _ in
      FulgerApelReact.porneste()
    }
  }

  static func porneste() {
    // Rulează deja (are scenă sau fereastra noastră): nimic de făcut.
    guard FulgerApelReact.fereastra == nil, UIApplication.shared.connectedScenes.isEmpty else { return }
    guard let provider = UIApplication.shared.delegate as? ExpoReactNativeFactoryProvider,
      let factory = provider.reactNativeFactory
    else { return }
    let w = UIWindow(frame: UIScreen.main.bounds)
    FulgerApelReact.fereastra = w
    provider.window = w
    factory.startReactNative(
      withModuleName: provider.reactNativeFactoryModuleName,
      in: w,
      initialProperties: nil,
      launchOptions: nil
    )
  }
}
`;

const SCENA = `
  // Fulger (modules/fulger-apel/app.plugin.js): React Native pornit deja în fundal pentru un apel
  // (FulgerApelReact, în AppDelegate.swift): fereastra lui trece pe ecran, fără o a doua pornire.
  override func scene(
    _ scene: UIScene,
    willConnectTo session: UISceneSession,
    options connectionOptions: UIScene.ConnectionOptions
  ) {
    if let windowScene = scene as? UIWindowScene, let w = FulgerApelReact.fereastra {
      FulgerApelReact.fereastra = nil
      w.windowScene = windowScene
      w.frame = windowScene.coordinateSpace.bounds
      window = w
      if let provider = UIApplication.shared.delegate as? ExpoReactNativeFactoryProvider {
        provider.window = w
      }
      w.makeKeyAndVisible()
      return
    }
    super.scene(scene, willConnectTo: session, options: connectionOptions)
  }
`;

const PORNIRE = /^([ \t]*)return super\.application\(application, didFinishLaunchingWithOptions: launchOptions\)/m;
const CLASA = /(class SceneDelegate: ExpoAppSceneDelegate \{[^\n]*\n)/;

function cuApelInFundal(config) {
  return withDangerousMod(config, [
    "ios",
    async (cfg) => {
      const dir = path.join(cfg.modRequest.platformProjectRoot, cfg.modRequest.projectName);
      const fApp = path.join(dir, "AppDelegate.swift");
      const fScena = path.join(dir, "SceneDelegate.swift");
      if (!fs.existsSync(fApp) || !fs.existsSync(fScena)) {
        console.warn("[fulger-apel] Lipsesc AppDelegate.swift sau SceneDelegate.swift: apelul cu aplicația închisă nu pornește vocea.");
        return cfg;
      }
      const app = fs.readFileSync(fApp, "utf8");
      const scena = fs.readFileSync(fScena, "utf8");
      if (app.includes(SEMN) && scena.includes(SEMN)) return cfg;
      if (app.includes(SEMN) || scena.includes(SEMN) || !PORNIRE.test(app) || !CLASA.test(scena) || /willConnectTo/.test(scena)) {
        console.warn("[fulger-apel] AppDelegate.swift sau SceneDelegate.swift nu mai arată ca în șablonul Expo 58: nu le schimb.");
        return cfg;
      }
      const appNou =
        app.replace(PORNIRE, (_m, ind) => `${ind}// Fulger: apelul răspuns cu aplicația închisă pornește React Native (FulgerApelReact).\n${ind}FulgerApelReact.asculta()\n${_m}`).trimEnd() +
        AJUTOR;
      const scenaNoua = scena.replace(CLASA, (m) => m + SCENA);
      fs.writeFileSync(fApp, appNou);
      fs.writeFileSync(fScena, scenaNoua);
      return cfg;
    },
  ]);
}

module.exports = cuApelInFundal;

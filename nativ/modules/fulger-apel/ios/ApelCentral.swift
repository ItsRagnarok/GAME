// Apelul lui Fulger pe iPhone, ca un apel adevărat: PushKit (VoIP) trezește aplicația chiar și închisă,
// iar CallKit sună cu ecranul de apel al telefonului. Tot ce e aici rulează pe firul principal.
import AVFoundation
import CallKit
import ExpoModulesCore
import PushKit
import UIKit
#if canImport(WebRTC)
import WebRTC
#endif

/// Un apel de la Fulger: motivul, conversația și ora (ms) venite de la server.
struct ApelFulger {
  let uuid: UUID
  let motiv: String
  let conv: String
  let at: Double
  /// Ai răspuns din ecranul de apel al telefonului.
  var raspuns = false
  /// Aplicația a aflat că ai răspuns (sau poate citi asta la pornire).
  var anuntat = false
  /// Aplicația a cerut deja închiderea.
  var seIncheie = false

  var valori: [String: Any] {
    return ["id": uuid.uuidString, "motiv": motiv, "conv": conv, "at": at]
  }
}

final class ApelCentral: NSObject, PKPushRegistryDelegate, CXProviderDelegate {
  static let shared = ApelCentral()

  /// Cât sună până devine apel ratat.
  private static let sunaSecunde = 45.0
  /// Un mesaj mai vechi de atât (a întârziat pe drum) nu mai sună.
  private static let preaVechiMs = 60_000.0
  /// Cât așteptăm ca aplicația să preia apelul răspuns, până îl închidem.
  private static let preluareSecunde = 25.0
  /// Cât așteptăm ca iOS să pornească sunetul apelului, până pornim oricum.
  private static let sunetSecunde = 3.0
  private static let cheieRatate = "fulger.apel.ratate"
  /// Cererea către aplicație (AppDelegate, pus de pluginul din app.plugin.js): pornește React Native și fără ecran,
  /// pentru un apel răspuns cu aplicația închisă (iOS nu deschide atunci nicio scenă).
  static let pornesteReact = Notification.Name("FulgerApelPornesteReact")

  /// Modulul văzut din aplicație: prin el pleacă evenimentele.
  weak var modul: FulgerApelModule?
  /// Ecranul de apel din aplicație e deschis: un apel nou nu-l întrerupe.
  var ocupat = false
  private(set) var tokenVoip: String?

  private var registru: PKPushRegistry?
  private var furnizor: CXProvider?
  private let control = CXCallController()
  /// Apelurile telefonului (GSM, FaceTime, alte aplicații): cât e unul în curs, Fulger nu sună peste el.
  private let observator = CXCallObserver()
  private var apel: ApelFulger?
  private var raspunsAsteptat: [String: Any]?
  private var sunetPornit = false
  private var ceasuri: [DispatchWorkItem] = []

  var areApel: Bool {
    return apel != nil
  }

  /// Apelul cu id-ul ăsta e încă în curs (gol = oricare).
  func esteActiv(_ id: String) -> Bool {
    guard let a = apel, !a.seIncheie else { return false }
    return id.isEmpty || a.uuid.uuidString == id
  }

  /// La fiecare pornire, și când iOS pornește aplicația în fundal pentru un apel.
  func porneste() {
    if furnizor == nil {
      let p = CXProvider(configuration: ApelCentral.configuratie())
      p.setDelegate(self, queue: nil)
      furnizor = p
      let centru = NotificationCenter.default
      centru.addObserver(self, selector: #selector(sunetulSaMutat), name: AVAudioSession.routeChangeNotification, object: nil)
      centru.addObserver(self, selector: #selector(aplicatiaSaMutat), name: UIApplication.didBecomeActiveNotification, object: nil)
      centru.addObserver(self, selector: #selector(aplicatiaSaMutat), name: UIApplication.didEnterBackgroundNotification, object: nil)
    }
    if registru == nil {
      let r = PKPushRegistry(queue: DispatchQueue.main)
      r.delegate = self
      r.desiredPushTypes = [.voIP]
      registru = r
    }
  }

  // MARK: - PushKit

  func pushRegistry(_ registry: PKPushRegistry, didUpdate pushCredentials: PKPushCredentials, for type: PKPushType) {
    guard type == .voIP else { return }
    let t = pushCredentials.token.map { String(format: "%02x", $0) }.joined()
    tokenVoip = t
    trimite("token", ["token": t])
  }

  func pushRegistry(_ registry: PKPushRegistry, didInvalidatePushTokenFor type: PKPushType) {
    guard type == .voIP else { return }
    tokenVoip = nil
    modul?.sendEvent("token", ["token": nil])
  }

  func pushRegistry(_ registry: PKPushRegistry, didReceiveIncomingPushWith payload: PKPushPayload, for type: PKPushType, completion: @escaping () -> Void) {
    guard type == .voIP else {
      completion()
      return
    }
    primeste(payload.dictionaryPayload, gata: completion)
  }

  /// iOS cere ca fiecare mesaj VoIP să ajungă la CallKit, altfel oprește aplicația și nu le mai trimite.
  /// Unul vechi, fără motiv sau venit în timpul altui apel e arătat și închis imediat, ca apel ratat.
  private func primeste(_ p: [AnyHashable: Any], gata: @escaping () -> Void) {
    porneste()
    guard let furnizor = furnizor else {
      gata()
      return
    }
    let motiv = ((p["apel"] as? String) ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
    let conv = (p["conv"] as? String) ?? "main"
    let acum = Date().timeIntervalSince1970 * 1000
    let at = ApelCentral.numar(p["at"]) ?? acum
    let a = ApelFulger(uuid: UUID(), motiv: String(motiv.prefix(200)), conv: conv, at: at)
    // Ocupat: alt apel de la Fulger, ecranul de apel din aplicație sau un apel al telefonului (GSM, FaceTime).
    let altApel = observator.calls.contains { !$0.hasEnded }
    let refuzat = motiv.isEmpty || acum - at > ApelCentral.preaVechiMs || apel != nil || ocupat || altApel
    if !refuzat {
      apel = a
    }
    furnizor.reportNewIncomingCall(with: a.uuid, update: ApelCentral.actualizare()) { eroare in
      DispatchQueue.main.async {
        if eroare != nil {
          // De exemplu „Nu deranja”: telefonul n-a sunat. Rămâne ca apel ratat.
          if self.apel?.uuid == a.uuid {
            self.curata()
          }
          self.noteazaRatat(a)
        } else if refuzat {
          furnizor.reportCall(with: a.uuid, endedAt: Date(), reason: .failed)
          self.noteazaRatat(a)
        } else {
          let id = a.uuid
          self.programeaza(ApelCentral.sunaSecunde) { [weak self] in
            self?.nepreluat(id)
          }
        }
        gata()
      }
    }
  }

  /// A sunat destul și n-ai răspuns.
  private func nepreluat(_ id: UUID) {
    guard let a = apel, a.uuid == id, !a.raspuns else { return }
    furnizor?.reportCall(with: id, endedAt: Date(), reason: .unanswered)
    curata()
    noteazaRatat(a)
  }

  // MARK: - CallKit

  func providerDidReset(_ provider: CXProvider) {
    if sunetPornit {
      sunetPornit = false
      #if canImport(WebRTC)
      RTCAudioSession.sharedInstance().audioSessionDidDeactivate(AVAudioSession.sharedInstance())
      #endif
    }
    guard let a = apel else { return }
    curata()
    if a.raspuns {
      trimite("inchis", ["id": a.uuid.uuidString])
    } else {
      noteazaRatat(a)
    }
  }

  func provider(_ provider: CXProvider, perform action: CXAnswerCallAction) {
    guard var a = apel, a.uuid == action.callUUID else {
      action.fail()
      return
    }
    anuleazaCeasuri()
    // Sunetul de apel îl pornește iOS după răspuns (didActivate); aici doar îl pregătim.
    // .allowBluetoothHFP există doar în SDK-ul din Xcode 26 (Swift 6.2) și ține locul lui .allowBluetooth, învechit.
    #if swift(>=6.2)
    let optiuni: AVAudioSession.CategoryOptions = [.allowBluetoothHFP, .allowBluetoothA2DP]
    #else
    let optiuni: AVAudioSession.CategoryOptions = [.allowBluetooth, .allowBluetoothA2DP]
    #endif
    try? AVAudioSession.sharedInstance().setCategory(.playAndRecord, mode: .voiceChat, options: optiuni)
    a.raspuns = true
    apel = a
    action.fulfill()
    // Aplicația era închisă și iOS n-a deschis nicio scenă: fără asta, React Native (deci vocea) n-ar porni
    // până nu deschizi aplicația. AppDelegate îl pornește într-o fereastră ascunsă; dacă rulează deja, nu face nimic.
    NotificationCenter.default.post(name: ApelCentral.pornesteReact, object: nil)
    if sunetPornit {
      anuntaRaspuns()
    } else {
      // De obicei iOS pornește sunetul imediat; dacă întârzie, aplicația pornește apelul oricum.
      programeaza(ApelCentral.sunetSecunde) { [weak self] in
        self?.anuntaRaspuns()
      }
    }
  }

  func provider(_ provider: CXProvider, perform action: CXEndCallAction) {
    if let a = apel, a.uuid == action.callUUID {
      curata()
      if a.raspuns {
        trimite("inchis", ["id": a.uuid.uuidString])
      } else {
        // L-ai respins.
        noteazaRatat(a)
      }
    }
    action.fulfill()
  }

  func provider(_ provider: CXProvider, perform action: CXSetMutedCallAction) {
    trimite("mut", ["mut": action.isMuted])
    action.fulfill()
  }

  func provider(_ provider: CXProvider, didActivate audioSession: AVAudioSession) {
    sunetPornit = true
    #if canImport(WebRTC)
    // Biblioteca de voce află că sunetul e pornit de CallKit: nu-l mai pornește și nu-l oprește ea.
    RTCAudioSession.sharedInstance().audioSessionDidActivate(audioSession)
    #endif
    anuntaRaspuns()
  }

  func provider(_ provider: CXProvider, didDeactivate audioSession: AVAudioSession) {
    guard sunetPornit else { return }
    sunetPornit = false
    #if canImport(WebRTC)
    RTCAudioSession.sharedInstance().audioSessionDidDeactivate(audioSession)
    #endif
  }

  // MARK: - Difuzor și ureche

  /// Sunetul iese prin difuzor (nu la ureche, nu în căști).
  var peDifuzor: Bool {
    return iese(prin: .builtInSpeaker)
  }

  private func iese(prin port: AVAudioSession.Port) -> Bool {
    return AVAudioSession.sharedInstance().currentRoute.outputs.contains { $0.portType == port }
  }

  /// iOS anunță de pe alt fir.
  @objc private func sunetulSaMutat() {
    DispatchQueue.main.async {
      self.potrivesteEcranul()
      guard let a = self.apel, a.raspuns, !a.seIncheie else { return }
      self.trimite("difuzor", ["pornit": self.peDifuzor])
    }
  }

  @objc private func aplicatiaSaMutat() {
    potrivesteEcranul()
  }

  /// Ca la telefon: cât vorbiți cu telefonul la ureche și cu Fulger în față, ecranul se stinge lângă obraz.
  /// Cu telefonul blocat, de asta are grijă ecranul de apel al telefonului.
  private func potrivesteEcranul() {
    let vorbesc = apel.map { $0.raspuns && !$0.seIncheie } ?? false
    let v = vorbesc && UIApplication.shared.applicationState != .background && iese(prin: .builtInReceiver)
    if UIDevice.current.isProximityMonitoringEnabled != v {
      UIDevice.current.isProximityMonitoringEnabled = v
      // La ureche nu atingi ecranul: telefonul nu se blochează singur în timpul apelului.
      UIApplication.shared.isIdleTimerDisabled = v
    }
  }

  // MARK: - Pentru aplicație

  /// Apelul răspuns, o singură dată (cine îl ia pornește vocea).
  func iaRaspuns() -> [String: Any]? {
    let r = raspunsAsteptat
    raspunsAsteptat = nil
    return r
  }

  /// Apelurile ratate sau respinse, încă nescrise în chat. Le dă o singură dată.
  func iaRatate() -> [[String: Any]] {
    let l = UserDefaults.standard.array(forKey: ApelCentral.cheieRatate) as? [[String: Any]] ?? []
    UserDefaults.standard.removeObject(forKey: ApelCentral.cheieRatate)
    return l
  }

  /// Aplicația a terminat apelul (ai apăsat Închide, s-a terminat vorba, eroare): se închide și ecranul telefonului.
  /// Doar apelul cu id-ul dat (gol = cel în curs), ca o închidere întârziată să nu oprească un apel nou.
  func incheie(_ id: String) {
    guard var a = apel, !a.seIncheie, id.isEmpty || a.uuid.uuidString == id else { return }
    a.seIncheie = true
    apel = a
    potrivesteEcranul()
    let uuid = a.uuid
    control.request(CXTransaction(action: CXEndCallAction(call: uuid))) { [weak self] eroare in
      guard eroare != nil else { return }
      DispatchQueue.main.async {
        // CallKit n-a primit cererea: închidem apelul direct, ca ecranul telefonului să nu rămână agățat.
        guard let self = self, self.apel?.uuid == uuid else { return }
        self.furnizor?.reportCall(with: uuid, endedAt: Date(), reason: .remoteEnded)
        self.curata()
      }
    }
  }

  /// Microfonul oprit sau pornit din aplicație: butonul din ecranul telefonului arată la fel.
  func mut(_ v: Bool) {
    guard let a = apel, a.raspuns, !a.seIncheie else { return }
    control.request(CXTransaction(action: CXSetMutedCallAction(call: a.uuid, muted: v))) { _ in }
  }

  // MARK: - Ajutoare

  private func anuntaRaspuns() {
    guard var a = apel, a.raspuns, !a.anuntat, !a.seIncheie else { return }
    a.anuntat = true
    apel = a
    potrivesteEcranul()
    raspunsAsteptat = a.valori
    trimite("raspuns", a.valori)
    // Dacă aplicația nu-l preia (n-a pornit încă, nu ești intrat în cont), nu lăsăm apelul agățat.
    let id = a.uuid
    programeaza(ApelCentral.preluareSecunde) { [weak self] in
      guard let self = self, self.raspunsAsteptat != nil, let b = self.apel, b.uuid == id else { return }
      self.furnizor?.reportCall(with: id, endedAt: Date(), reason: .failed)
      self.curata()
      self.noteazaRatat(b)
    }
  }

  private func noteazaRatat(_ a: ApelFulger) {
    guard !a.motiv.isEmpty else { return }
    var l = UserDefaults.standard.array(forKey: ApelCentral.cheieRatate) as? [[String: Any]] ?? []
    l.append(a.valori)
    UserDefaults.standard.set(Array(l.suffix(10)), forKey: ApelCentral.cheieRatate)
    trimite("ratat", a.valori)
  }

  private func curata() {
    anuleazaCeasuri()
    apel = nil
    raspunsAsteptat = nil
    potrivesteEcranul()
  }

  private func programeaza(_ secunde: Double, _ fa: @escaping () -> Void) {
    let w = DispatchWorkItem(block: fa)
    ceasuri.append(w)
    DispatchQueue.main.asyncAfter(deadline: .now() + secunde, execute: w)
  }

  private func anuleazaCeasuri() {
    ceasuri.forEach { $0.cancel() }
    ceasuri.removeAll()
  }

  private func trimite(_ nume: String, _ corp: [String: Any]) {
    modul?.sendEvent(nume, corp.mapValues { Optional($0) })
  }

  private static func numar(_ v: Any?) -> Double? {
    if let n = v as? NSNumber {
      return n.doubleValue
    }
    if let s = v as? String {
      return Double(s)
    }
    return nil
  }

  private static func configuratie() -> CXProviderConfiguration {
    let c = CXProviderConfiguration()
    c.supportsVideo = false
    c.maximumCallsPerCallGroup = 1
    c.maximumCallGroups = 1
    c.supportedHandleTypes = [.generic]
    c.includesCallsInRecents = false
    c.iconTemplateImageData = iconita()
    // Fără ringtoneSound: sună cu tonul de apel ales în telefon.
    return c
  }

  private static func actualizare() -> CXCallUpdate {
    let u = CXCallUpdate()
    u.remoteHandle = CXHandle(type: .generic, value: "Fulger")
    u.localizedCallerName = "Fulger"
    u.hasVideo = false
    u.supportsHolding = false
    u.supportsGrouping = false
    u.supportsUngrouping = false
    u.supportsDTMF = false
    return u
  }

  /// Fulgerul din aplicație (Bolt.tsx, cutia de 24), desenat pe 40 de puncte; iOS folosește doar forma lui.
  private static func iconita() -> Data? {
    let latura: CGFloat = 40
    let s: CGFloat = 1.6
    let dx = latura / 2 - 12.05 * s
    let dy = latura / 2 - 12 * s
    let pct = { (x: CGFloat, y: CGFloat) -> CGPoint in
      return CGPoint(x: dx + x * s, y: dy + y * s)
    }
    let cale = UIBezierPath()
    cale.move(to: pct(15.6, 1))
    cale.addLine(to: pct(4.4, 13.6))
    cale.addLine(to: pct(11.3, 13.6))
    cale.addLine(to: pct(8.6, 23))
    cale.addLine(to: pct(19.7, 10.3))
    cale.addLine(to: pct(12.8, 10.3))
    cale.close()
    let format = UIGraphicsImageRendererFormat.default()
    format.opaque = false
    let desen = UIGraphicsImageRenderer(size: CGSize(width: latura, height: latura), format: format)
    let imagine = desen.image { _ in
      UIColor.white.setFill()
      cale.fill()
    }
    return imagine.pngData()
  }
}

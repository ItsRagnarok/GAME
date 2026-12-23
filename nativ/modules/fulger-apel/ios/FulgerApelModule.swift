// Ce vede aplicația din apelul nativ: tokenul VoIP, apelul răspuns, apelurile ratate și evenimentele lor.
// Starea stă în ApelCentral (pe firul principal), ca nimic să nu se piardă până ascultă aplicația.
import ExpoModulesCore

public class FulgerApelModule: Module {
  public func definition() -> ModuleDefinition {
    Name("FulgerApel")

    Events("token", "raspuns", "inchis", "ratat", "mut", "difuzor")

    OnCreate {
      DispatchQueue.main.async {
        ApelCentral.shared.porneste()
        ApelCentral.shared.modul = self
      }
    }

    AsyncFunction("token") { (promise: Promise) in
      promise.resolve(ApelCentral.shared.tokenVoip as Any?)
    }.runOnQueue(.main)

    AsyncFunction("raspunsInAsteptare") { (promise: Promise) in
      promise.resolve(ApelCentral.shared.iaRaspuns() as Any?)
    }.runOnQueue(.main)

    AsyncFunction("ratate") { (promise: Promise) in
      promise.resolve(ApelCentral.shared.iaRatate() as Any?)
    }.runOnQueue(.main)

    // Apelul cu id-ul dat e încă în curs (gol = oricare).
    AsyncFunction("activ") { (id: String) -> Bool in
      return ApelCentral.shared.esteActiv(id)
    }.runOnQueue(.main)

    // Sunetul apelului iese prin difuzor.
    AsyncFunction("peDifuzor") { () -> Bool in
      return ApelCentral.shared.peDifuzor
    }.runOnQueue(.main)

    // Închide apelul cu id-ul dat (gol = cel în curs).
    Function("incheie") { (id: String) in
      DispatchQueue.main.async {
        ApelCentral.shared.incheie(id)
      }
    }

    Function("mut") { (v: Bool) in
      DispatchQueue.main.async {
        ApelCentral.shared.mut(v)
      }
    }

    Function("ocupat") { (v: Bool) in
      DispatchQueue.main.async {
        ApelCentral.shared.ocupat = v
      }
    }
  }
}

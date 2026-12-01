import ExpoModulesCore
import UIKit

/// Expo Module (Swift): synchronous device info over JSI, async haptics, and a
/// native gradient view rendered as a Fabric component.
public class UdsDeviceModule: Module {
  public func definition() -> ModuleDefinition {
    Name("UdsDevice")

    Function("getDeviceInfo") { () -> [String: String] in
      let device = UIDevice.current
      return [
        "os": device.systemName,
        "osVersion": device.systemVersion,
        "model": Self.modelIdentifier(),
      ]
    }

    AsyncFunction("impactAsync") { (style: String) -> Bool in
      let feedbackStyle: UIImpactFeedbackGenerator.FeedbackStyle
      switch style {
      case "light": feedbackStyle = .light
      case "heavy": feedbackStyle = .heavy
      default: feedbackStyle = .medium
      }
      let generator = UIImpactFeedbackGenerator(style: feedbackStyle)
      generator.prepare()
      generator.impactOccurred()
      return true
    }.runOnQueue(.main)

    View(UdsGradientView.self) {
      Prop("colors") { (view: UdsGradientView, colors: [String]) in
        view.setColors(colors)
      }
      Prop("angle") { (view: UdsGradientView, angle: Double?) in
        view.setAngle(angle ?? 0)
      }
      Prop("cornerRadius") { (view: UdsGradientView, radius: Double?) in
        view.setCornerRadius(radius ?? 0)
      }
    }
  }

  /// Hardware identifier, e.g. "iPhone17,1" (or the simulated model on a simulator).
  private static func modelIdentifier() -> String {
    if let simulated = ProcessInfo.processInfo.environment["SIMULATOR_MODEL_IDENTIFIER"] {
      return "\(simulated) (Simulator)"
    }
    var systemInfo = utsname()
    uname(&systemInfo)
    return withUnsafePointer(to: &systemInfo.machine) {
      $0.withMemoryRebound(to: CChar.self, capacity: 1) { String(cString: $0) }
    }
  }
}

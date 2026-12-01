import ExpoModulesCore
import UIKit

/// Linear gradient backed by CAGradientLayer. Inherits from ExpoView so React
/// Native styles (border radius, shadows) apply as usual.
class UdsGradientView: ExpoView {
  private let gradient = CAGradientLayer()

  required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    clipsToBounds = true
    layer.insertSublayer(gradient, at: 0)
    setAngle(0)
  }

  override func layoutSubviews() {
    super.layoutSubviews()
    gradient.frame = bounds
  }

  func setColors(_ hexColors: [String]) {
    let colors = hexColors.compactMap(UIColor.init(udsHex:))
    gradient.colors = (colors.count == 1 ? colors + colors : colors).map(\.cgColor)
  }

  /// 0° = left → right, 90° = top → bottom.
  func setAngle(_ degrees: Double) {
    let radians = degrees * .pi / 180
    let dx = cos(radians) / 2
    let dy = sin(radians) / 2
    gradient.startPoint = CGPoint(x: 0.5 - dx, y: 0.5 - dy)
    gradient.endPoint = CGPoint(x: 0.5 + dx, y: 0.5 + dy)
  }

  /// Corner radius in points; masksToBounds clips the gradient sublayer and children to it.
  func setCornerRadius(_ radius: Double) {
    layer.cornerRadius = CGFloat(radius)
    layer.masksToBounds = true
  }
}

extension UIColor {
  /// Parses #RGB, #RRGGBB and #RRGGBBAA.
  convenience init?(udsHex: String) {
    var hex = udsHex.trimmingCharacters(in: .whitespaces)
    if hex.hasPrefix("#") { hex.removeFirst() }
    if hex.count == 3 { hex = hex.map { "\($0)\($0)" }.joined() }
    if hex.count == 6 { hex += "ff" }
    guard hex.count == 8, let value = UInt64(hex, radix: 16) else { return nil }
    self.init(
      red: CGFloat((value >> 24) & 0xff) / 255,
      green: CGFloat((value >> 16) & 0xff) / 255,
      blue: CGFloat((value >> 8) & 0xff) / 255,
      alpha: CGFloat(value & 0xff) / 255
    )
  }
}

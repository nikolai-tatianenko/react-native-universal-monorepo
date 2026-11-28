# Native runtime captures

Captured locally on 2026-11-21 from self-contained Release apps with Maestro 2.11.0.
No Metro server, paid CI or EAS build was used.

| Runtime                    | Device                                            | Captures                                                                                                                                                                                                                                                                 |
| -------------------------- | ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Android 17 / API 37, ARM64 | Medium_Phone emulator, Google sdk_gphone16k_arm64 | [Light](android/device-lab-light.png), [dark](android/device-lab-dark.png), [gallery light](android/gallery-light.png), [gallery dark](android/gallery-dark.png), [gradient light](android/native-gradient-light.png), [gradient dark](android/native-gradient-dark.png) |
| iOS 27.2, ARM64            | iPhone 18 Pro simulator                           | [Light](ios/device-lab-light.png), [dark](ios/device-lab-dark.png), [gallery light](ios/gallery-light.png), [gallery dark](ios/gallery-dark.png), [gradient light](ios/native-gradient-light.png), [gradient dark](ios/native-gradient-dark.png)                         |

The flow asserts Hermes, `C++ TurboModule (JSI, sync)` and the exact SHA-256 vector
`95606c4ce163de297628bad2015111fd2200cd91b67729ba28fc7b9752b623c3`, native gradient visibility,
gallery controls and theme selection, including returning to Light. Both runtimes passed.
A copy with the expected hash changed to 64 zeros failed at that exact hash assertion on each.

These images are newly reviewed native visual coverage, not comparisons against historical
baselines. Device lab, gallery controls, gradient, semantic colors, typography and readable iOS
status-bar icons were reviewed in light and dark. Capture geometry and spinner frames can vary.
The native gradient API/corner-radius work in Plan P2 remains a separate acceptance item.

## Interactive components (2026-11-28)

The same flow now also walks the Tabs, Text Field, Select, Checkbox, Tooltip (long press),
Dialog and Toast section of the gallery. Both runs passed end to end with Maestro 2.0.2 (the local
install; CI pins 2.11.0). Maestro 2.0.2 saves screenshots under `<report>/screenshots/`, so the
runner's copy step, written for 2.11.0, reported them missing; they were copied by hand.

| Runtime             | Device                                  | Captures                                                                                                         |
| ------------------- | --------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Android 14 / API 34 | Pixel_10_Pro_Fold_API34 emulator, ARM64 | [Components](android/components-light.png), [dialog](android/dialog-light.png), [toast](android/toast-light.png) |
| iOS 27.2, ARM64     | iPhone 18 Pro simulator                 | [Components](ios/components-light.png), [dialog](ios/dialog-light.png), [toast](ios/toast-light.png)             |

A first Android run on a physical Samsung Galaxy Tab S7 (SM-T870, Android 13) rendered the app
and stopped at the theme radio check: a text match landed on the label inside the radio. The flow
now asserts the radio by id. The tablet was disconnected before the rerun.

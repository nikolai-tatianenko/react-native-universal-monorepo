# 0009 — Native runtime layout contracts

Status: accepted, 2026-11-21

The first local Release runtime tests exposed two layout problems that JS exports and the
existing stylesheet-presence test could not detect.

Home passed `className` to the third-party SafeAreaView, which does not consume the library's
styled primitive API. Its flex child collapsed. Use explicit `style.flex: 1` and the reactive
`useTokenColor('background')` value for this native host boundary.

Tailwind emits typography line height as `var(--tw-leading, <token length>)`.
react-native-css 3.1.0-rc.1 converts that fallback length to a number, then its runtime
lineHeight resolver treats the number as a multiplier. For `text-xs` the 16-point height became
192 points; the 36-point heading's 40-point height became 1440. This pushed Device lab out of
the initial viewport and stretched every text-containing control.

Override native typography line heights with unitless ratios. The installed runtime resolver
then produces the original design-token heights. The web entry retains its existing token
lengths. The contract test compiles all typography utilities and executes the installed runtime
line-height resolver against the authoritative font sizes/heights in tokens/src/base.json.
It failed with `192 !== 16` before the native override and passes with it.

Keep this contract test on dependency updates. Remove the workaround only when the same actual
runtime outputs and native screenshots establish correct behavior without it. A stylesheet
containing a class name is not sufficient proof that native layout works.

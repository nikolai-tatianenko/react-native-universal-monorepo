/**
 * Styled host primitives. Every component in this library renders through
 * these, so `className` works on iOS/Android (react-native-css stylesheet) and
 * on the web (react-native-web + real CSS classes) without a Babel plugin.
 *
 * Per-component ESM entry points keep web bundles tree-shakable.
 */
export { ActivityIndicator } from 'react-native-css/components/ActivityIndicator';
export { Image } from 'react-native-css/components/Image';
export { Pressable } from 'react-native-css/components/Pressable';
export { ScrollView } from 'react-native-css/components/ScrollView';
export { Text as RNText } from 'react-native-css/components/Text';
export { TextInput as RNTextInput } from 'react-native-css/components/TextInput';
export { View } from 'react-native-css/components/View';

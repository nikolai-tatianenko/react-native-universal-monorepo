import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useResolvedColorScheme } from '@universal-ds/ui';
// Resolves global.web.css on web and global.css on iOS/Android.
import '../global';

export default function RootLayout() {
  const scheme = useResolvedColorScheme();
  return (
    <SafeAreaProvider>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{ headerShown: false, statusBarStyle: scheme === 'dark' ? 'light' : 'dark' }}
      />
    </SafeAreaProvider>
  );
}

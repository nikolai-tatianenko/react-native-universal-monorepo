import { Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ShowcaseScreen } from '@nt-ui/app';
import { GradientView } from '@nt-ui/native-device';
import { Text, VStack, useTokenColor } from '@nt-ui/ui';

const host = Platform.select({
  ios: 'Expo · iOS',
  android: 'Expo · Android',
  default: 'Expo · Web',
});

export default function Home() {
  const backgroundColor = useTokenColor('background');
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor }} edges={['top', 'left', 'right']}>
      <ShowcaseScreen host={host}>
        <VStack gap={2}>
          <Text variant="small">Native view (Fabric, Expo Modules)</Text>
          <GradientView
            testID="native-gradient"
            colors={['#4f46e5', '#0ea5e9']}
            angle={135}
            style={{ height: 96, borderRadius: 16 }}
          />
        </VStack>
      </ShowcaseScreen>
    </SafeAreaView>
  );
}

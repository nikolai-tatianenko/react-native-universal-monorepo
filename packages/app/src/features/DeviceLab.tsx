import { useState } from 'react';
import { getPlatform, type HashResult } from '@universal-ds/platform';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  HStack,
  Input,
  Label,
  Text,
  VStack,
} from '@universal-ds/ui';
import { useDeviceInfo } from '../hooks/use-device-info';

function Row({ label, value }: { label: string; value: string | undefined }) {
  return (
    <HStack justify="between" gap={4}>
      <Text variant="muted">{label}</Text>
      <Text variant="small" className="shrink text-right" numberOfLines={1}>
        {value ?? '…'}
      </Text>
    </HStack>
  );
}

/**
 * Calls the same capability API on every host and shows which implementation
 * answered: C++ TurboModule, Rust command, Node over IPC, or WebCrypto.
 */
export function DeviceLab() {
  const info = useDeviceInfo();
  const [input, setInput] = useState('hello, universal world');
  const [result, setResult] = useState<HashResult>();
  const [haptic, setHaptic] = useState<boolean>();

  return (
    <Card>
      <CardHeader>
        <CardTitle>Device lab</CardTitle>
        <CardDescription>One TypeScript API, a native implementation per platform.</CardDescription>
      </CardHeader>
      <CardContent>
        <VStack gap={4}>
          <VStack gap={2}>
            <Row label="Runtime" value={info?.runtime} />
            <Row label="OS" value={info ? `${info.os} ${info.osVersion}`.trim() : undefined} />
            <Row label="Device" value={info?.model} />
            <Row label="Engine" value={info?.engine} />
          </VStack>

          <VStack gap={2}>
            <Label nativeID="lab-input">SHA-256 input</Label>
            <Input aria-labelledby="lab-input" value={input} onChangeText={setInput} />
            <HStack gap={2}>
              <Button
                className="flex-1"
                onPress={() => {
                  void getPlatform().sha256(input).then(setResult);
                }}
              >
                Hash
              </Button>
              <Button
                variant="outline"
                onPress={() => {
                  void getPlatform().haptic('medium').then(setHaptic);
                }}
              >
                Haptic
              </Button>
            </HStack>
          </VStack>

          {result ? (
            <VStack gap={2} testID="hash-result">
              <HStack gap={2} wrap>
                <Badge variant="info">{result.implementation}</Badge>
                <Badge variant="outline">{`${result.durationMs.toFixed(2)} ms`}</Badge>
              </HStack>
              <Text variant="code" selectable>
                {result.hash}
              </Text>
            </VStack>
          ) : null}
          {haptic === undefined ? null : (
            <Text variant="muted">
              {haptic ? 'Haptic fired.' : 'No haptic engine on this device.'}
            </Text>
          )}
        </VStack>
      </CardContent>
    </Card>
  );
}

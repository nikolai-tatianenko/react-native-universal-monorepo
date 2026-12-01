/**
 * Codegen spec for the UdsCrypto TurboModule. React Native codegen turns this
 * file into C++ (JSI), Objective-C++ and Java/Kotlin interfaces at build time.
 */
import type { TurboModule } from 'react-native';
import { TurboModuleRegistry } from 'react-native';

export interface Spec extends TurboModule {
  /** Synchronous JSI call into the shared C++ core. Returns lowercase hex. */
  sha256(input: string): string;
  /** Name of the native backend, e.g. "C++ (iOS)". */
  implementation(): string;
}

export default TurboModuleRegistry.get<Spec>('UdsCrypto');

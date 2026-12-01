import { requireOptionalNativeModule } from 'expo-modules-core';

export const isAvailable = requireOptionalNativeModule('UdsDevice') !== null;

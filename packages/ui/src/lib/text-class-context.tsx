import { createContext, useContext } from 'react';

/**
 * React Native does not inherit text styles from parent Views like the DOM
 * does. Containers (Button, Badge, ...) publish the text classes their label
 * should use, and <Text> merges them in.
 */
export const TextClassContext = createContext<string | undefined>(undefined);

export const useTextClass = () => useContext(TextClassContext);

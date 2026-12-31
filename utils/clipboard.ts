import { TurboModuleRegistry, type TurboModule } from 'react-native';

interface ClipboardModule extends TurboModule {
  setString: (text: string) => void;
}

/** Puts text on the clipboard; false if it couldn't.
 *
 *  React Native still ships this module, it only stopped exporting a
 *  wrapper for it. If an update ever drops it, this returns false: switch
 *  to expo-clipboard then, which needs a new native build. */
export async function copyText(text: string): Promise<boolean> {
  const clipboard = TurboModuleRegistry.get<ClipboardModule>('Clipboard');
  if (!clipboard) return false;
  clipboard.setString(text);
  return true;
}

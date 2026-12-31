import { useLayoutEffect, useRef, useState } from 'react';
import { Platform, type TextInput, type TextInputProps } from 'react-native';

/** Lets a phone keyboard own the text while somebody is typing.
 *
 *  A field given a `value` has every letter written back into it. When the
 *  next letter is already on its way, iOS can lose it: the second letter of
 *  an email address, typically, and then the confirmation never arrives.
 *
 *  This leaves the field alone while the app agrees with what was typed,
 *  and writes to it only when the app doesn't: a form reset, a cleared
 *  box, a code field that refuses a letter.
 *
 *  Only for fields that start empty. One that starts with text would be
 *  put back to it whenever its colours change, e.g. on switching theme. */
export function useTypedText(
  value: string | undefined,
  onChangeText: TextInputProps['onChangeText'],
) {
  const input = useRef<TextInput>(null);
  const typed = useRef(value);
  const loose = useRef(Platform.OS !== 'web' && value === '').current;
  // Counts keystrokes, because a refused letter leaves `value` as it was
  // and would otherwise go unnoticed.
  const [keystroke, setKeystroke] = useState(0);

  // A layout effect, so it runs before the next letter is handled. Any
  // later and it would compare this value with text typed since.
  useLayoutEffect(() => {
    if (!loose || value === undefined || value === typed.current) return;
    typed.current = value;
    input.current?.setNativeProps({ text: value });
  }, [loose, value, keystroke]);

  const props: Pick<TextInputProps, 'value' | 'defaultValue' | 'onChangeText'> = loose
    ? {
        defaultValue: '',
        onChangeText: (text) => {
          typed.current = text;
          onChangeText?.(text);
          setKeystroke((n) => n + 1);
        },
      }
    : { value, onChangeText };

  return { input, props };
}

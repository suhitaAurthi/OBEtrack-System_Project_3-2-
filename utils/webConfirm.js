// webConfirm.js — on the web, React Native's Alert.alert shows nothing, so a
// "Delete this?" question with Cancel / Delete buttons did nothing at all.
// There, a question with two or more buttons becomes the browser's confirm
// box: OK runs the action button, Cancel the cancel button. One-button
// messages are left as they were (the screens show those inline too).
import { Alert, Platform } from 'react-native';

export function installWebConfirm() {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || !window.confirm) return;
  const original = Alert.alert;
  Alert.alert = (title, message, buttons, options) => {
    if (!Array.isArray(buttons) || buttons.length < 2) return original(title, message, buttons, options);
    const cancel = buttons.find((b) => b.style === 'cancel');
    const action = buttons.find((b) => b !== cancel) || buttons[buttons.length - 1];
    const yes = window.confirm([title, message].filter(Boolean).join('\n\n'));
    const chosen = yes ? action : cancel;
    if (chosen && chosen.onPress) chosen.onPress();
  };
}

// push.js — push notifications for students (automatic attendance alerts).
//
// Needs a development / production build of the app with an EAS project id
// (run `eas init` once; see README). Expo Go on Android can't receive remote
// pushes since SDK 53, and the web build has none — in those cases this does
// nothing and the alerts still show in the app.
import { Platform } from 'react-native';
import { api } from './api';

let configured = false;
let lastToken = null;

export function setupNotificationHandling() {
  if (configured || Platform.OS === 'web') return;
  configured = true;
  try {
    const Notifications = require('expo-notifications');
    Notifications.setNotificationHandler({
      handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
    });
  } catch (e) {
    // module unavailable
  }
}

// → { ok, token?, reason? }
export async function registerForPush() {
  if (Platform.OS === 'web') return { ok: false, reason: 'web' };
  try {
    const Notifications = require('expo-notifications');
    const Constants = require('expo-constants').default;
    setupNotificationHandling();
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('attendance', {
        name: 'Attendance alerts',
        importance: Notifications.AndroidImportance.HIGH,
      });
    }
    let { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') status = (await Notifications.requestPermissionsAsync()).status;
    if (status !== 'granted') return { ok: false, reason: 'permission' };
    const projectId = (Constants.expoConfig && Constants.expoConfig.extra && Constants.expoConfig.extra.eas && Constants.expoConfig.extra.eas.projectId) || (Constants.easConfig && Constants.easConfig.projectId);
    if (!projectId) return { ok: false, reason: 'no EAS project id' };
    const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
    await api('POST', '/push-tokens', { token });
    lastToken = token;
    return { ok: true, token };
  } catch (e) {
    return { ok: false, reason: e.message || 'unavailable' };
  }
}

export const currentPushToken = () => lastToken;

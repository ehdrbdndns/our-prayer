import { ASYNC_PERSONAL_PRAYER_ALARM_TIME, ASYNC_STREAK_REMINDER_NOTIFICATION_ID } from '@/storage/asyncStorageKeys';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import * as Device from "expo-device";
import {
  AndroidImportance,
  cancelScheduledNotificationAsync,
  getAllScheduledNotificationsAsync,
  getExpoPushTokenAsync,
  getPermissionsAsync,
  requestPermissionsAsync,
  SchedulableTriggerInputTypes,
  scheduleNotificationAsync,
  setNotificationChannelAsync
} from "expo-notifications";
import { Platform } from "react-native";

const STREAK_REMINDER_TITLE = '오늘 기도하셨나요?';
const STREAK_REMINDER_BODY = '오늘 기도를 하지 않으면 연속 기도 기록이 초기화될 수 있어요.';

export async function registerForPushNotificationsAsync() {
  if (Platform.OS === 'android') {
    setNotificationChannelAsync('default', {
      name: 'default',
      importance: AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#FF231F7C',
    });
  }

  if (Device.isDevice) {
    const { status: existingStatus } = await getPermissionsAsync();
    let finalStatus = existingStatus;
    if (existingStatus !== 'granted') {
      const { status } = await requestPermissionsAsync();
      finalStatus = status;
    }
    if (finalStatus !== 'granted') {
      return '';
    }

    // need to test this
    const projectId = Constants?.expoConfig?.extra?.eas?.projectId ?? Constants?.easConfig?.projectId;

    if (!projectId) {
      throw new Error('No project ID found');
    }

    try {
      const pushTokenString = (
        await getExpoPushTokenAsync({
          projectId,
        })
      ).data;

      return pushTokenString;
    } catch (e: unknown) {
      throw new Error(e as string);
    }
  } else {
    return ""
    // throw new Error('Must use physical device for push notifications');
  }
}

export async function cancelStreakReminderNotification() {
  const notificationId = await AsyncStorage.getItem(ASYNC_STREAK_REMINDER_NOTIFICATION_ID);
  if (!notificationId) {
    return;
  }

  await cancelScheduledNotificationAsync(notificationId);
  await AsyncStorage.removeItem(ASYNC_STREAK_REMINDER_NOTIFICATION_ID);
}

export async function scheduleStreakReminderForTomorrow() {
  const { status } = await getPermissionsAsync();
  if (status !== 'granted') {
    return;
  }

  await cancelStreakReminderNotification();

  const triggerDate = new Date();
  triggerDate.setDate(triggerDate.getDate() + 1);
  triggerDate.setHours(22, 0, 0, 0);

  const notificationId = await scheduleNotificationAsync({
    content: {
      title: STREAK_REMINDER_TITLE,
      body: STREAK_REMINDER_BODY,
      sound: true,
    },
    trigger: {
      type: SchedulableTriggerInputTypes.DATE,
      date: triggerDate,
    },
  });

  await AsyncStorage.setItem(ASYNC_STREAK_REMINDER_NOTIFICATION_ID, notificationId);
}

// 예전 버전이 쓴 제목도 넣는다. 저장된 id를 잃어버린 알림은 제목으로만 찾을 수 있다.
const PRAYER_SOON_TITLE = '곧 기도 시간입니다.';
const PRAYER_NOW_TITLE = '기도 시간입니다.';
const PERSONAL_PRAYER_TITLES = [PRAYER_SOON_TITLE, PRAYER_NOW_TITLE, '기도 시간 알림'];

type PersonalPrayerNotificationIds = Record<string, string[]>;

// 지우기와 예약이 겹치면 id를 잃어버리므로 한 번에 하나씩 실행한다.
let personalPrayerTask: Promise<unknown> = Promise.resolve();
const runInOrder = <T>(task: () => Promise<T>): Promise<T> => {
  const result = personalPrayerTask.then(task);
  personalPrayerTask = result.catch(() => undefined);
  return result;
};

const readPersonalPrayerNotificationIds = async (): Promise<PersonalPrayerNotificationIds> => {
  const json = await AsyncStorage.getItem(ASYNC_PERSONAL_PRAYER_ALARM_TIME);
  try {
    return (json && JSON.parse(json)) || {};
  } catch {
    return {};
  }
};

const savePersonalPrayerNotificationIds = (idsByHour: PersonalPrayerNotificationIds): Promise<void> =>
  AsyncStorage.setItem(ASYNC_PERSONAL_PRAYER_ALARM_TIME, JSON.stringify(idsByHour));

const toPrayerHours = (idsByHour: PersonalPrayerNotificationIds): number[] => {
  const hours = Object.keys(idsByHour)
    .map((key) => (key === '24' ? 0 : Number(key)))
    .filter((hour) => Number.isInteger(hour) && hour >= 0 && hour <= 23);
  return [...new Set(hours)].sort((a, b) => a - b);
};

const getScheduledPersonalPrayerIds = async (): Promise<string[]> => {
  const requests = await getAllScheduledNotificationsAsync();
  return requests
    .filter(({ content }) => PERSONAL_PRAYER_TITLES.includes(content.title ?? ''))
    .map(({ identifier }) => identifier);
};

const cancelScheduledPersonalPrayers = async (): Promise<void> => {
  for (const id of await getScheduledPersonalPrayerIds()) {
    await cancelScheduledNotificationAsync(id);
  }
};

const scheduleDaily = (title: string, body: string, hour: number, minute: number): Promise<string> =>
  scheduleNotificationAsync({
    content: { title, body, sound: true },
    trigger: { type: SchedulableTriggerInputTypes.DAILY, hour, minute },
  });

const schedulePersonalPrayers = async (hours: number[]): Promise<void> => {
  await cancelScheduledPersonalPrayers();

  // 고른 시간을 먼저 저장해 둔다. 예약하다 실패해도 다음에 앱을 열 때 다시 맞출 수 있다.
  const idsByHour: PersonalPrayerNotificationIds = Object.fromEntries(hours.map((hour) => [hour, []]));
  await savePersonalPrayerNotificationIds(idsByHour);

  try {
    for (const hour of hours) {
      // 밤 12시의 10분 전은 23시 50분이다.
      idsByHour[hour].push(await scheduleDaily(PRAYER_SOON_TITLE, '기도 시간 10분 전입니다.', (hour + 23) % 24, 50));
      idsByHour[hour].push(await scheduleDaily(PRAYER_NOW_TITLE, '기도를 시작하세요.', hour, 0));
    }
  } finally {
    await savePersonalPrayerNotificationIds(idsByHour);
  }
};

/** 사용자가 고른 기도 시간(0~23시)을 돌려준다. */
export async function getPersonalPrayerHours(): Promise<number[]> {
  return toPrayerHours(await readPersonalPrayerNotificationIds());
}

/** 기도 시간 알림을 모두 지우고 고른 시간으로 다시 예약한다. */
export function replacePersonalPrayerNotifications(hours: number[]): Promise<void> {
  return runInOrder(() => schedulePersonalPrayers(hours));
}

/** 기도 시간 알림을 모두 지운다. 고른 시간은 남겨 두어 다시 켤 때 쓴다. */
export function cancelPersonalPrayerNotifications(): Promise<void> {
  return runInOrder(cancelScheduledPersonalPrayers);
}

/** 예전 버전이 남긴 알림처럼 저장된 값과 어긋난 예약을 바로잡는다. */
export function reconcilePersonalPrayerNotifications(isAlarmEnabled: boolean): Promise<void> {
  return runInOrder(async () => {
    if (!isAlarmEnabled) {
      await cancelScheduledPersonalPrayers();
      return;
    }

    const idsByHour = await readPersonalPrayerNotificationIds();
    const hours = toPrayerHours(idsByHour);
    const savedIds = Object.values(idsByHour).flat();
    const scheduledIds = await getScheduledPersonalPrayerIds();
    const isMatched = savedIds.length === hours.length * 2
      && scheduledIds.length === savedIds.length
      && savedIds.every((id) => scheduledIds.includes(id));

    if (!isMatched) {
      await schedulePersonalPrayers(hours);
    }
  });
}

/** '오전 12시'와 '오후 12시'는 헷갈리므로 밤 12시, 낮 12시로 쓴다. */
export function formatPrayerHour(hour: number): string {
  if (hour === 0) return '밤 12시';
  if (hour === 12) return '낮 12시';
  return hour < 12 ? `오전 ${hour}시` : `오후 ${hour - 12}시`;
}

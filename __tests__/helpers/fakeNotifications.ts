/**
 * 휴대폰에 예약된 알림을 흉내 낸다.
 * 시간이 0~23을 벗어나면 expo-notifications처럼 RangeError를 던진다.
 */
type Trigger = { type: string; hour?: number; minute?: number; date?: Date };
type Request = { identifier: string; content: { title: string; body?: string }; trigger: Trigger };

export const createFakeNotifications = () => {
  let scheduled: Request[] = [];
  let nextId = 1;
  const state = { permission: "granted", failAfter: Infinity };

  const add = (title: string, trigger: Trigger, identifier = `n${nextId++}`) => {
    scheduled.push({ identifier, content: { title }, trigger });
    return identifier;
  };

  return {
    state,
    add,
    reset: () => { scheduled = []; nextId = 1; state.permission = "granted"; state.failAfter = Infinity; },
    ids: () => scheduled.map((item) => item.identifier),
    times: () => scheduled
      .filter((item) => item.trigger.type === "daily")
      .map(({ trigger }) => `${trigger.hour}:${String(trigger.minute).padStart(2, "0")}`)
      .sort(),
    titles: () => scheduled.map((item) => item.content.title),
    module: {
      AndroidImportance: { MAX: 5 },
      SchedulableTriggerInputTypes: { DAILY: "daily", DATE: "date" },
      setNotificationChannelAsync: async () => null,
      getPermissionsAsync: async () => ({ status: state.permission }),
      requestPermissionsAsync: async () => ({ status: state.permission }),
      getExpoPushTokenAsync: async () => ({ data: "token" }),
      getAllScheduledNotificationsAsync: async () => [...scheduled],
      cancelScheduledNotificationAsync: async (id: string) => {
        await new Promise((resolve) => setTimeout(resolve, 1));
        scheduled = scheduled.filter((item) => item.identifier !== id);
      },
      cancelAllScheduledNotificationsAsync: async () => { scheduled = []; },
      scheduleNotificationAsync: async ({ content, trigger }: { content: { title: string }; trigger: Trigger }) => {
        if (trigger.type === "daily" && (trigger.hour! < 0 || trigger.hour! > 23)) {
          throw new RangeError(`The hour parameter needs to be between 0 and 23. Found: ${trigger.hour}`);
        }
        await new Promise((resolve) => setTimeout(resolve, 1));
        if (state.failAfter-- <= 0) throw new Error("schedule failed");
        return add(content.title, trigger);
      },
    },
  };
};

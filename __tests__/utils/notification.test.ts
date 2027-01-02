/**
 * 테스트 설계:
 * 1) 고른 시간마다 10분 전과 정각 알림이 예약되고, 저장한 id가 실제 예약과 같은지 검증한다.
 * 2) id를 잃어버린 알림(예전 버전이 남긴 것)도 지우는지 검증한다.
 * 3) 예약이 실패하거나 동시에 불러도 고른 시간과 예약이 어긋나지 않는지 검증한다.
 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  cancelPersonalPrayerNotifications,
  formatPrayerHour,
  getPersonalPrayerHours,
  reconcilePersonalPrayerNotifications,
  replacePersonalPrayerNotifications,
} from "@/utils/notification";
import { createFakeNotifications } from "../helpers/fakeNotifications";

const mockFake = createFakeNotifications();

jest.mock("@react-native-async-storage/async-storage", () => (
  require("@react-native-async-storage/async-storage/jest/async-storage-mock")
));
jest.mock("expo-constants", () => ({}));
jest.mock("expo-device", () => ({ isDevice: false }));
jest.mock("expo-notifications", () => new Proxy({}, {
  get: (_, key) => (key === "__esModule" ? true : (mockFake.module as Record<string | symbol, unknown>)[key]),
}));

const KEY = "notificationIds";
const daily = (hour: number, minute: number) => ({ type: "daily", hour, minute });
const storedIds = async () => Object.values(JSON.parse((await AsyncStorage.getItem(KEY)) ?? "{}")).flat();

beforeEach(async () => {
  mockFake.reset();
  await AsyncStorage.clear();
});

it("밤 12시를 고르면 전날 23:50과 0:00에 예약하고 id를 저장한다", async () => {
  await replacePersonalPrayerNotifications([0]);
  expect(mockFake.times()).toEqual(["0:00", "23:50"]);
  expect(await storedIds()).toEqual(mockFake.ids());
  expect(await getPersonalPrayerHours()).toEqual([0]);
});

it("낮 12시는 11:50과 12:00에 예약한다", async () => {
  await replacePersonalPrayerNotifications([12]);
  expect(mockFake.times()).toEqual(["11:50", "12:00"]);
});

it("하루 24시간을 모두 골라도 예약한 id를 빠짐없이 저장한다", async () => {
  const hours = Array.from({ length: 24 }, (_, hour) => hour);
  await replacePersonalPrayerNotifications(hours);
  expect(mockFake.ids()).toHaveLength(48);
  expect((await storedIds()).sort()).toEqual(mockFake.ids().sort());
  expect(await getPersonalPrayerHours()).toEqual(hours);
});

it("다시 저장하면 예전 알림을 지우고 새로 고른 시간만 남긴다", async () => {
  await replacePersonalPrayerNotifications([6, 21]);
  await replacePersonalPrayerNotifications([7]);
  expect(mockFake.times()).toEqual(["6:50", "7:00"]);
  await replacePersonalPrayerNotifications([]);
  expect(mockFake.ids()).toEqual([]);
  expect(await getPersonalPrayerHours()).toEqual([]);
});

it("id를 잃어버린 23:50 알림을 지우고, 연속 기도 알림은 남긴다", async () => {
  mockFake.add("곧 기도 시간입니다.", daily(23, 50));
  mockFake.add("곧 기도 시간입니다.", daily(23, 50));
  mockFake.add("오늘 기도하셨나요?", { type: "date" });
  await reconcilePersonalPrayerNotifications(true);
  expect(mockFake.titles()).toEqual(["오늘 기도하셨나요?"]);
});

it("저장된 id가 실제 예약과 다르면 저장된 시간으로 다시 맞춘다", async () => {
  await AsyncStorage.setItem(KEY, JSON.stringify({ 21: ["old1", "old2"] }));
  mockFake.add("곧 기도 시간입니다.", daily(20, 50));
  mockFake.add("기도 시간입니다.", daily(21, 0));
  mockFake.add("곧 기도 시간입니다.", daily(23, 50));
  await reconcilePersonalPrayerNotifications(true);
  expect(mockFake.times()).toEqual(["20:50", "21:00"]);
  expect(await storedIds()).toEqual(mockFake.ids());
});

it("이미 맞으면 다시 예약하지 않는다", async () => {
  await replacePersonalPrayerNotifications([9]);
  const before = mockFake.ids();
  await reconcilePersonalPrayerNotifications(true);
  expect(mockFake.ids()).toEqual(before);
});

it("알림이 꺼져 있으면 모두 지우지만 고른 시간은 기억한다", async () => {
  await replacePersonalPrayerNotifications([9]);
  mockFake.add("기도 시간입니다.", daily(21, 0));
  await reconcilePersonalPrayerNotifications(false);
  expect(mockFake.ids()).toEqual([]);
  expect(await getPersonalPrayerHours()).toEqual([9]);
  await cancelPersonalPrayerNotifications();
  await reconcilePersonalPrayerNotifications(true);
  expect(mockFake.times()).toEqual(["8:50", "9:00"]);
});

it("중간에 실패하면 오류를 알리고, 고른 시간을 잃지 않으며 다음에 바로잡는다", async () => {
  mockFake.state.failAfter = 3;
  await expect(replacePersonalPrayerNotifications([6, 7])).rejects.toThrow("schedule failed");
  expect(await getPersonalPrayerHours()).toEqual([6, 7]);
  mockFake.state.failAfter = Infinity;
  await reconcilePersonalPrayerNotifications(true);
  expect(mockFake.times()).toEqual(["5:50", "6:00", "6:50", "7:00"]);
});

it("동시에 불러도 마지막에 고른 시간만 남는다", async () => {
  await Promise.all([
    replacePersonalPrayerNotifications([6]),
    reconcilePersonalPrayerNotifications(true),
    replacePersonalPrayerNotifications([8, 20]),
  ]);
  expect(mockFake.times()).toEqual(["19:50", "20:00", "7:50", "8:00"]);
  expect((await storedIds()).sort()).toEqual(mockFake.ids().sort());
});

it("깨진 값이나 쓸 수 없는 시간은 건너뛰고 24는 밤 12시로 읽는다", async () => {
  await AsyncStorage.setItem(KEY, "{");
  expect(await getPersonalPrayerHours()).toEqual([]);
  await AsyncStorage.setItem(KEY, JSON.stringify({ 24: [], 7: [], 31: [], x: [] }));
  expect(await getPersonalPrayerHours()).toEqual([0, 7]);
});

it("시간 이름을 헷갈리지 않게 쓴다", () => {
  expect([0, 1, 11, 12, 13, 23].map(formatPrayerHour)).toEqual(["밤 12시", "오전 1시", "오전 11시", "낮 12시", "오후 1시", "오후 11시"]);
});

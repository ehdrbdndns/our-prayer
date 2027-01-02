/**
 * 테스트 설계:
 * 1) 화면에 쓰인 시간과 실제로 예약되는 시간이 같은지 검증한다.
 * 2) 예약이 모두 끝난 뒤에만 저장됐다고 알리고, 실패하면 실패했다고 알리는지 검증한다.
 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { fireEvent, render, waitFor } from "@testing-library/react-native";
import React from "react";
import { Alert } from "react-native";
import PrayerTime from "@/app/(app)/(stacks)/prayerTime";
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
jest.mock("expo-router", () => ({ router: { back: jest.fn() } }));
jest.mock("react-native-safe-area-context", () => ({ useSafeAreaInsets: () => ({ top: 0 }) }));
jest.mock("@/assets/images/icon/leftArrow.svg", () => () => null);
jest.mock("@/assets/images/icon/checkedCircle.svg", () => () => null);
jest.mock("@/assets/images/icon/unCheckedCircle.svg", () => () => null);

let alertSpy: jest.SpyInstance;
beforeEach(async () => {
  mockFake.reset();
  await AsyncStorage.clear();
  alertSpy = jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
});
afterEach(() => alertSpy.mockRestore());

it.each([
  ["밤 12시", ["0:00", "23:50"]],
  ["낮 12시", ["11:50", "12:00"]],
  ["오후 9시", ["20:50", "21:00"]],
])("%s를 저장하면 그 시각에 울린다", async (label, times) => {
  const { getByText } = render(<PrayerTime />);
  fireEvent.press(getByText(label));
  fireEvent.press(getByText("저장하기"));
  await waitFor(() => expect(alertSpy).toHaveBeenCalled());
  expect(alertSpy.mock.calls[0][0]).toBe("저장되었습니다.");
  expect(mockFake.times()).toEqual(times);
  expect(Object.values(JSON.parse((await AsyncStorage.getItem("notificationIds"))!)).flat()).toEqual(mockFake.ids());
});

it("예약에 실패하면 저장됐다고 말하지 않는다", async () => {
  mockFake.state.failAfter = 0;
  const errorSpy = jest.spyOn(console, "error").mockImplementation(() => undefined);
  const { getByText } = render(<PrayerTime />);
  fireEvent.press(getByText("오후 9시"));
  fireEvent.press(getByText("저장하기"));
  await waitFor(() => expect(alertSpy).toHaveBeenCalled());
  expect(alertSpy.mock.calls[0][0]).toBe("저장하지 못했습니다.");
  errorSpy.mockRestore();
});

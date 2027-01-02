/**
 * 테스트 설계:
 * 1) 앱을 열 때 알림 켜짐 값이 세션, 서버, 예약된 알림에서 서로 어긋나지 않는지 검증한다.
 * 2) 설정에서 알림을 껐다 켜도 예약한 알림을 모두 끌 수 있는지 검증한다.
 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, render } from "@testing-library/react-native";
import React from "react";
import { Alert, Switch } from "react-native";
import MyPage from "@/app/(app)/(tabs)/mypage";
import AppLayout from "@/app/(app)/_layout";
import { createFakeNotifications } from "../helpers/fakeNotifications";

const mockFake = createFakeNotifications();
const mockMutate = jest.fn();
const mockToken = jest.fn();
let mockUser: { alarm: boolean | number } | undefined;
let mockSession: string | null;
let mockSetSession: (next: string) => void;

jest.mock("@react-native-async-storage/async-storage", () => (
  require("@react-native-async-storage/async-storage/jest/async-storage-mock")
));
jest.mock("expo-constants", () => ({ expoConfig: { extra: { eas: { projectId: "p" } } } }));
jest.mock("expo-device", () => ({ isDevice: true }));
jest.mock("expo-notifications", () => new Proxy({}, {
  get: (_, key) => {
    if (key === "__esModule") return true;
    if (key === "getExpoPushTokenAsync") return async () => ({ data: await mockToken() });
    return (mockFake.module as Record<string | symbol, unknown>)[key];
  },
}));
jest.mock("@/contexts/AuthContext", () => {
  const { useCallback, useState } = require("react");
  return {
    useSession: () => {
      const [session, set] = useState(mockSession);
      // 실제 setSession처럼 함수가 바뀌지 않게 한다.
      const setSession = useCallback((next: string) => { mockSession = next; set(next); }, []);
      mockSetSession = setSession;
      return { session, isLoading: false, signOut: jest.fn(), setSession };
    },
  };
});
jest.mock("@/utils/mutation", () => ({
  useUserMutation: () => ({ mutate: mockMutate }),
  useDeleteUserMutation: () => ({ mutate: jest.fn() }),
}));
jest.mock("@/utils/queries", () => ({
  useUserQuery: () => ({ data: mockUser }),
  useHistoryQuery: () => ({ data: [] }),
  useAppInfoQuery: () => ({ data: undefined, isSuccess: false }),
}));
jest.mock("@tanstack/react-query", () => ({ useQueryClient: () => ({}) }));
jest.mock("@react-native-community/netinfo", () => ({ addEventListener: () => () => undefined }));
jest.mock("expo-application", () => ({}));
jest.mock("expo-web-browser", () => ({}));
jest.mock("expo-router", () => ({ Redirect: () => null, Stack: () => null, router: { navigate: jest.fn() } }));
jest.mock("react-native-safe-area-context", () => ({ useSafeAreaInsets: () => ({ top: 0 }) }));
jest.mock("@/components/BackgroundWithImage", () => () => null);
jest.mock("@/components/NetworkErrorPage", () => () => null);
jest.mock("@/components/ScreenLayout", () => ({ children }: { children: React.ReactNode }) => children);
jest.mock("@/assets/images/icon/edit.svg", () => () => null);
jest.mock("@/assets/images/icon/star.svg", () => () => null);

const wait = () => act(async () => { await new Promise((resolve) => setTimeout(resolve, 40)); });
// 상태 변경은 act가 끝날 때 반영되고 알림 정리는 그 뒤에 시작하므로 여러 번 기다린다.
const settle = async () => { for (let i = 0; i < 3; i++) await wait(); };
const open = async (session: object) => {
  mockSession = JSON.stringify(session);
  const view = render(<AppLayout />);
  await settle();
  view.unmount();
  return JSON.parse(mockSession!);
};
const daily = (hour: number, minute: number) => ({ type: "daily", hour, minute });

let errorSpy: jest.SpyInstance;
beforeEach(async () => {
  mockFake.reset();
  mockMutate.mockClear();
  mockToken.mockReset().mockResolvedValue("token");
  mockUser = undefined;
  await AsyncStorage.clear();
  errorSpy = jest.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => errorSpy.mockRestore());

it("가입 때 거절했다가 나중에 허용하면 세션과 서버를 함께 켠다", async () => {
  const session = await open({ name: "a", alarm: false, alarm_off_by_permission: true, alarm_synced: true, expo_push_token: "" });
  expect(session).toMatchObject({ alarm: true, expo_push_token: "token" });
  expect(mockMutate).toHaveBeenCalledWith({ expoPushToken: "token", alarm: true });
});

it("예전 버전에서 서버만 켜진 사람은 한 번 바로잡는다", async () => {
  mockUser = { alarm: 1 };
  const session = await open({ name: "a", alarm: false, expoPushToken: "", expo_push_token: "token" });
  expect(session).toMatchObject({ alarm: true, alarm_synced: true });
});

it("스스로 끈 사람은 토큰이 바뀌거나 서버 값이 달라도 꺼진 채로 둔다", async () => {
  mockUser = { alarm: 1 };
  const session = await open({ name: "a", alarm: false, alarm_synced: true, expo_push_token: "old" });
  expect(session.alarm).toBe(false);
  expect(mockMutate).toHaveBeenCalledWith({ expoPushToken: "token", alarm: false });
});

it("예전 버전에서 직접 끈 사람의 기도 시간 알림을 되살리지 않는다", async () => {
  mockUser = { alarm: 1 };
  await AsyncStorage.setItem("notificationIds", JSON.stringify({ 21: ["a", "b"] }));
  const session = await open({ name: "a", alarm: false, expoPushToken: "token", expo_push_token: "" });
  expect(session.alarm).toBe(false);
  expect(mockFake.ids()).toEqual([]);
});

it("로그인하지 않은 상태로 열면 남아 있는 기도 시간 알림을 지운다", async () => {
  mockFake.add("기도 시간입니다.", daily(21, 0));
  mockSession = null;
  const view = render(<AppLayout />);
  await settle();
  view.unmount();
  expect(mockFake.ids()).toEqual([]);
});

it("토큰을 받지 못해도 알림을 끄지 않는다", async () => {
  mockToken.mockRejectedValue(new Error("offline"));
  const session = await open({ name: "a", alarm: true, alarm_synced: true, expo_push_token: "token" });
  expect(session).toMatchObject({ alarm: true, expo_push_token: "token" });
  expect(mockMutate).not.toHaveBeenCalled();
});

it("토큰을 받는 동안 알림을 꺼도 다시 켜지 않는다", async () => {
  let resolveToken: (token: string) => void = () => undefined;
  mockToken.mockImplementation(() => new Promise((resolve) => { resolveToken = resolve; }));
  mockSession = JSON.stringify({ name: "a", alarm: true, alarm_synced: true });
  const view = render(<AppLayout />);
  await settle();
  act(() => mockSetSession(JSON.stringify({ name: "a", alarm: false, alarm_off_by_permission: false, alarm_synced: true })));
  await settle();
  resolveToken("token");
  await settle();
  view.unmount();
  expect(JSON.parse(mockSession!)).toMatchObject({ alarm: false, expo_push_token: "token" });
});

it("앱을 열면 예전 버전이 남긴 23:50 알림을 지운다", async () => {
  await AsyncStorage.setItem("notificationIds", JSON.stringify({ 21: ["a", "b"] }));
  mockFake.add("곧 기도 시간입니다.", daily(20, 50), "a");
  mockFake.add("기도 시간입니다.", daily(21, 0), "b");
  mockFake.add("곧 기도 시간입니다.", daily(23, 50));
  await open({ name: "a", alarm: true, alarm_synced: true, expo_push_token: "token" });
  expect(mockFake.times()).toEqual(["20:50", "21:00"]);
});

it("설정에서 켰다가 끄면 기도 시간 알림이 하나도 남지 않는다", async () => {
  const alertSpy = jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
  await AsyncStorage.setItem("notificationIds", JSON.stringify({ 12: ["old1", "old2"], 21: ["old3", "old4"] }));
  mockSession = JSON.stringify({ name: "a", alarm: false, alarm_synced: true, expo_push_token: "token" });
  const { UNSAFE_getByType } = render(<MyPage />);
  const toggle = () => { const { onValueChange, onChange } = UNSAFE_getByType(Switch).props; return act(async () => { await (onValueChange ?? onChange)(); }); };

  await toggle();
  expect(mockFake.times()).toEqual(["11:50", "12:00", "20:50", "21:00"]);
  expect(JSON.parse(mockSession!).alarm).toBe(true);

  await toggle();
  expect(mockFake.ids()).toEqual([]);
  expect(JSON.parse(mockSession!).alarm).toBe(false);
  expect(mockMutate).toHaveBeenLastCalledWith({ alarm: false });
  expect(alertSpy).not.toHaveBeenCalled();
  alertSpy.mockRestore();
});

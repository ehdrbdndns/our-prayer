/**
 * 테스트 설계:
 * 1) 저장된 값을 읽은 뒤에 이름과 체크 상태를 채우는지 검증한다.
 * 2) 저장하면 고른 기도 제목만 옮기고 나머지는 그대로 두는지 검증한다.
 * 3) 쓸 수 없는 이름이면 저장하지 않는지 검증한다.
 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, waitFor } from "@testing-library/react-native";
import React from "react";
import { Alert } from "react-native";
import PrayerCategoryEditPage from "@/app/(app)/(stacks)/prayerCategoryEdit";
import { getPrayerTopicCategoryList, getPrayerTopicList } from "@/utils/prayerTopicStorage";

const mockBack = jest.fn();
const mockPreventRemove = jest.fn();
let mockParams: { category_id?: string } = {};

jest.mock("@react-native-async-storage/async-storage", () => (
  require("@react-native-async-storage/async-storage/jest/async-storage-mock")
));
jest.mock("expo-router", () => ({
  router: { back: () => mockBack() },
  useLocalSearchParams: () => mockParams,
  usePreventRemove: (...args: unknown[]) => mockPreventRemove(...args),
}));
jest.mock("react-native-safe-area-context", () => ({
  SafeAreaView: ({ children }: { children: React.ReactNode }) => children,
}));
jest.mock("@react-native-community/netinfo", () => ({ useNetInfo: () => ({ isConnected: true }) }));
jest.mock("expo-secure-store", () => ({}));
jest.mock("@expo/vector-icons/Feather", () => () => null);
jest.mock("@/assets/images/icon/leftArrow.svg", () => () => null);

const topic = (id: string, category_id?: string) => ({
  prayer_topic_id: id, content: `제목 ${id}`, priority: "medium", created_date: 1, updated_date: 1, ...(category_id && { category_id }),
});

let client: QueryClient;
const setup = () => {
  // 캐시를 지우는 타이머가 남아 테스트가 끝나지 않는 일을 막는다.
  client = new QueryClient({ defaultOptions: { mutations: { gcTime: Infinity } } });
  return render(<QueryClientProvider client={client}><PrayerCategoryEditPage /></QueryClientProvider>);
};

beforeEach(async () => {
  mockBack.mockClear();
  mockPreventRemove.mockClear();
  mockParams = {};
  await AsyncStorage.clear();
  await AsyncStorage.setItem("prayer-topic:list", JSON.stringify([topic("1"), topic("2", "pc-a"), topic("3", "pc-b")]));
  await AsyncStorage.setItem("prayer-topic:categories", JSON.stringify([
    { category_id: "pc-a", name: "가족" }, { category_id: "pc-b", name: "교회" },
  ]));
});

afterEach(() => client.clear());

it("이미 있는 카테고리의 이름만 바꾸면 들어 있던 기도 제목은 그대로다", async () => {
  mockParams = { category_id: "pc-a" };
  const { findByTestId, getByTestId } = setup();
  const input = await findByTestId("prayer-category-name");
  expect(input.props.value).toBe("가족");
  expect(getByTestId("prayer-category-topic-2").props.accessibilityState.checked).toBe(true);

  fireEvent.changeText(input, "우리 가족");
  fireEvent.press(getByTestId("prayer-category-save"));
  await waitFor(() => expect(mockBack).toHaveBeenCalledTimes(1));

  expect((await getPrayerTopicCategoryList()).map((item) => item.name)).toEqual(["우리 가족", "교회"]);
  expect((await getPrayerTopicList()).map((item) => item.category_id)).toEqual([undefined, "pc-a", "pc-b"]);
});

it("새 카테고리로 고른 기도 제목만 옮긴다", async () => {
  const { findByTestId, getByTestId, getByText } = setup();
  fireEvent.changeText(await findByTestId("prayer-category-name"), "중보기도");
  fireEvent.press(getByTestId("prayer-category-topic-3"));
  getByText("교회에서 옮겨요");
  fireEvent.press(getByTestId("prayer-category-save"));
  await waitFor(() => expect(mockBack).toHaveBeenCalledTimes(1));

  const added = (await getPrayerTopicCategoryList())[2];
  expect(added.name).toBe("중보기도");
  expect((await getPrayerTopicList()).map((item) => item.category_id)).toEqual([undefined, "pc-a", added.category_id]);
});

it("이미 있는 이름이면 저장하지 않는다", async () => {
  const { findByTestId, getByTestId, getByText } = setup();
  fireEvent.changeText(await findByTestId("prayer-category-name"), " 가족 ");
  getByText("이미 있는 카테고리예요.");
  fireEvent.press(getByTestId("prayer-category-save"));
  expect(await getPrayerTopicCategoryList()).toHaveLength(2);
  expect(mockBack).not.toHaveBeenCalled();
});

it("저장하지 않고 나가면 막던 것을 풀고 원래 이동을 이어 간다", async () => {
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  const { findByTestId } = setup();
  fireEvent.changeText(await findByTestId("prayer-category-name"), "중보기도");
  const [isPrevented, onPrevented] = mockPreventRemove.mock.lastCall!;
  expect(isPrevented).toBe(true);

  const repeat = jest.fn();
  onPrevented({ repeat });
  expect(repeat).not.toHaveBeenCalled();
  act(() => alert.mock.lastCall![2]![1].onPress!());

  expect(repeat).toHaveBeenCalledTimes(1);
  expect(mockPreventRemove.mock.lastCall![0]).toBe(false);
  alert.mockRestore();
});

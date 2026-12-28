/**
 * 테스트 설계:
 * 1) 추가할 때 고른 집중도와 카테고리를 함께 넘기는지 검증한다.
 * 2) 내용이 비어 있으면 저장할 수 없는지 검증한다.
 * 3) 수정할 때 카테고리를 바꾸지 않으면 저장돼 있던 값을 그대로 넘기는지 검증한다.
 * 4) 바꾼 내용이 있을 때만 닫기 전에 묻는지 검증한다.
 */
import React from "react";
import { fireEvent, render } from "@testing-library/react-native";
import { Alert } from "react-native";
import { PrayerTopicSheet } from "@/components/prayer/PrayerTopicSheet";
import { PrayerTopicType } from "@/utils/dataType";

jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock("@react-native-async-storage/async-storage", () => (
  require("@react-native-async-storage/async-storage/jest/async-storage-mock")
));
jest.mock("@expo/vector-icons/Feather", () => () => null);

const CATEGORIES = [
  { category_id: "pc-family", name: "가족" },
  { category_id: "pc-church", name: "교회" },
];
const TOPIC: PrayerTopicType = {
  prayer_topic_id: "pt-1", content: "어머니의 건강", priority: "high", created_date: 1, updated_date: 1,
};

const setup = (props: Partial<React.ComponentProps<typeof PrayerTopicSheet>> = {}) => {
  const handlers = { onClose: jest.fn(), onSubmit: jest.fn(), onDelete: jest.fn() };
  const view = render(<PrayerTopicSheet categories={CATEGORIES} isSaving={false} {...handlers} {...props} />);
  return { ...view, ...handlers };
};

beforeEach(() => {
  jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
});

afterEach(() => {
  jest.restoreAllMocks();
});

it("고른 집중도와 카테고리를 함께 저장한다", () => {
  const { getByTestId, queryByTestId, onSubmit } = setup();
  fireEvent.changeText(getByTestId("prayer-topic-create-input"), "  새 제목 ");
  fireEvent.press(getByTestId("prayer-topic-pick-priority"));
  expect(queryByTestId("prayer-topic-add")).toBeNull();
  fireEvent.press(getByTestId("prayer-topic-priority-high"));
  fireEvent.press(getByTestId("prayer-topic-pick-category"));
  fireEvent.press(getByTestId("prayer-topic-category-pc-church"));
  fireEvent.press(getByTestId("prayer-topic-add"));
  expect(onSubmit).toHaveBeenCalledWith({ content: "새 제목", priority: "high", category_id: "pc-church" });
});

it("내용이 공백뿐이면 저장하지 않는다", () => {
  const { getByTestId, onSubmit } = setup();
  fireEvent.changeText(getByTestId("prayer-topic-create-input"), "   ");
  fireEvent.press(getByTestId("prayer-topic-add"));
  expect(onSubmit).not.toHaveBeenCalled();
});

it("카테고리가 없으면 카테고리 버튼을 숨긴다", () => {
  expect(setup({ categories: [] }).queryByTestId("prayer-topic-pick-category")).toBeNull();
});

it.each([
  ["카테고리가 생기기 전에 저장한 기도 제목", undefined, null],
  ["모르는 카테고리를 가진 기도 제목", "pc-unknown", "pc-unknown"],
  ["카테고리가 있는 기도 제목", "pc-family", "pc-family"],
])("%s은 내용만 고치면 카테고리가 그대로다", (_, category_id, expected) => {
  const { getByTestId, onSubmit } = setup({ topic: { ...TOPIC, category_id } });
  fireEvent.changeText(getByTestId("prayer-topic-edit-input"), "어머니의 회복");
  fireEvent.press(getByTestId("prayer-topic-edit-save"));
  expect(onSubmit).toHaveBeenCalledWith({ content: "어머니의 회복", priority: "high", category_id: expected });
});

it("앞뒤에 공백이 있는 예전 기도 제목은 카테고리만 바꾸면 내용이 그대로다", () => {
  const { getByTestId, onSubmit } = setup({ topic: { ...TOPIC, content: "어머니의 건강 \n" } });
  fireEvent.press(getByTestId("prayer-topic-pick-category"));
  fireEvent.press(getByTestId("prayer-topic-category-pc-family"));
  fireEvent.press(getByTestId("prayer-topic-edit-save"));
  expect(onSubmit).toHaveBeenCalledWith({ content: "어머니의 건강 \n", priority: "high", category_id: "pc-family" });
});

it("바꾼 내용이 없으면 바로 닫고, 있으면 먼저 묻는다", () => {
  const { getByTestId, onClose } = setup({ topic: TOPIC });
  fireEvent.press(getByTestId("prayer-topic-close-add-modal"));
  expect(onClose).toHaveBeenCalledTimes(1);
  expect(Alert.alert).not.toHaveBeenCalled();

  fireEvent.changeText(getByTestId("prayer-topic-edit-input"), "다른 내용");
  fireEvent.press(getByTestId("prayer-topic-close-add-modal"));
  expect(onClose).toHaveBeenCalledTimes(1);
  expect(Alert.alert).toHaveBeenCalledWith("저장하지 않고 나갈까요?", "바꾼 내용이 사라져요.", expect.any(Array));
});

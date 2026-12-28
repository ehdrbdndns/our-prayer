/**
 * 테스트 설계:
 * 1) 카테고리가 생기기 전 버전이 저장한 데이터를 그대로 읽고, 고치고, 되돌릴 수 있는지 검증한다.
 * 2) 묶음 순서, 숫자, 접기, 빈 카테고리가 규칙대로 나오는지 검증한다.
 * 3) 카테고리만 바꾸면 수정 시각이 그대로인지 검증한다.
 * 4) 카테고리 저장과 삭제가 기도 제목을 잃지 않는지 검증한다.
 * 5) 카테고리 이름 규칙을 검증한다.
 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  buildPrayerTopicRows,
  createPrayerTopic,
  deletePrayerTopic,
  deletePrayerTopicCategory,
  getFoldedPrayerTopicCategoryIds,
  getPrayerTopicCategoryList,
  getPrayerTopicCategoryNameError,
  getPrayerTopicCheckMap,
  getPrayerTopicList,
  restorePrayerTopic,
  savePrayerTopicCategory,
  setPrayerTopicCategoryFolded,
  updatePrayerTopic,
} from "@/utils/prayerTopicStorage";
import { PrayerTopicType } from "@/utils/dataType";

jest.mock("@react-native-async-storage/async-storage", () => (
  require("@react-native-async-storage/async-storage/jest/async-storage-mock")
));

// 1.3.0 버전이 저장하던 모양 그대로다. category_id가 없다.
const LEGACY_TOPICS = [
  { prayer_topic_id: "pt-1", content: "어머니의 건강", priority: "medium", created_date: 100, updated_date: 100 },
  { prayer_topic_id: "pt-2", content: "면접 준비", priority: "high", created_date: 90, updated_date: 90 },
  { prayer_topic_id: "pt-3", content: "수련회", priority: "low", created_date: 300, updated_date: 300 },
  { prayer_topic_id: "pt-4", content: "동생의 학교", priority: "medium", created_date: 200, updated_date: 200 },
] as PrayerTopicType[];

const FAMILY = { category_id: "pc-family", name: "가족" };
const CHURCH = { category_id: "pc-church", name: "교회" };

const seed = async (values: Record<string, unknown>) => {
  await AsyncStorage.multiSet(Object.entries(values).map(([key, value]) => [key, JSON.stringify(value)]));
};

const describeRows = (params: Partial<Parameters<typeof buildPrayerTopicRows>[0]>) => (
  buildPrayerTopicRows({ topics: LEGACY_TOPICS, categories: [], foldedIds: [], checkedMap: {}, ...params }).map((row) => (
    row.type === "group" ? `[${row.name} ${row.checkedCount}/${row.totalCount}]` : row.topic.prayer_topic_id
  ))
);

const withCategory = (ids: Record<string, string | null>) => (
  LEGACY_TOPICS.map((topic) => ({ ...topic, category_id: ids[topic.prayer_topic_id] ?? null }))
);

beforeEach(async () => {
  await AsyncStorage.clear();
});

describe("기존 사용자 데이터 호환", () => {
  it("카테고리 저장 값이 없어도 기도 제목을 모두 예전 순서로 보여 준다", async () => {
    await seed({ "prayer-topic:list": LEGACY_TOPICS });

    expect(await getPrayerTopicList()).toEqual(LEGACY_TOPICS);
    expect(await getPrayerTopicCategoryList()).toEqual([]);
    expect(await getFoldedPrayerTopicCategoryIds()).toEqual([]);
    expect(describeRows({ topics: await getPrayerTopicList() })).toEqual(["pt-2", "pt-4", "pt-1", "pt-3"]);
  });

  it("읽기만 해서는 저장된 값을 바꾸지 않는다", async () => {
    await seed({ "prayer-topic:list": LEGACY_TOPICS });
    const before = await AsyncStorage.getItem("prayer-topic:list");
    await getPrayerTopicList();
    await getPrayerTopicCategoryList();

    expect(await AsyncStorage.getItem("prayer-topic:list")).toBe(before);
    expect(await AsyncStorage.getItem("prayer-topic:categories")).toBeNull();
  });

  it("예전 기도 제목을 고쳐도 나머지는 그대로이고 오늘 체크도 남는다", async () => {
    await seed({ "prayer-topic:list": LEGACY_TOPICS });
    const checkedKey = "prayer-topic:checked:2026-12-28";
    await seed({ [checkedKey]: { "pt-1": true } });

    await updatePrayerTopic({ prayer_topic_id: "pt-1", content: "어머니의 회복", priority: "medium", category_id: null });

    const topics = await getPrayerTopicList();
    expect(topics.map((topic) => topic.prayer_topic_id)).toEqual(["pt-1", "pt-2", "pt-3", "pt-4"]);
    expect(topics[0].content).toBe("어머니의 회복");
    expect(topics.slice(1)).toEqual(LEGACY_TOPICS.slice(1));
    expect(await getPrayerTopicCheckMap("2026-12-28")).toEqual({ "pt-1": true });
  });

  it("예전 기도 제목을 지웠다가 되돌릴 수 있다", async () => {
    await seed({ "prayer-topic:list": LEGACY_TOPICS });
    await deletePrayerTopic("pt-3");
    await restorePrayerTopic({ topic: LEGACY_TOPICS[2] });

    expect(await getPrayerTopicList()).toEqual(expect.arrayContaining(LEGACY_TOPICS));
  });

  it("카테고리를 만들어도 고르지 않은 예전 기도 제목은 그대로다", async () => {
    await seed({ "prayer-topic:list": LEGACY_TOPICS });
    const category = await savePrayerTopicCategory({ name: "가족", topicIds: ["pt-1"] });

    const topics = await getPrayerTopicList();
    expect(topics[0]).toEqual({ ...LEGACY_TOPICS[0], category_id: category.category_id });
    expect(topics.slice(1)).toEqual(LEGACY_TOPICS.slice(1));
  });
});

describe("buildPrayerTopicRows", () => {
  const topics = withCategory({ "pt-1": "pc-family", "pt-4": "pc-family", "pt-3": "pc-deleted" });

  it("카테고리 없음과 모르는 카테고리를 맨 위에 둔다", () => {
    expect(describeRows({ topics, categories: [FAMILY, CHURCH], checkedMap: { "pt-1": true } })).toEqual([
      "pt-2", "pt-3", "[가족 1/2]", "pt-4", "pt-1", "[교회 0/0]",
    ]);
  });

  it("접은 묶음은 제목줄과 숫자만 남기고, hideEmpty면 빈 카테고리를 뺀다", () => {
    expect(describeRows({
      topics, categories: [FAMILY, CHURCH], foldedIds: ["pc-family"], checkedMap: { "pt-1": true }, hideEmpty: true,
    })).toEqual(["pt-2", "pt-3", "[가족 1/2]"]);
  });

  it("묶음마다 첫 줄과 마지막 줄을 표시한다", () => {
    const rows = buildPrayerTopicRows({ topics, categories: [FAMILY], foldedIds: [], checkedMap: {} });
    expect(rows.map((row) => (row.type === "topic" ? [row.isFirst, row.isLast] : null))).toEqual([
      [true, false], [false, true], null, [true, false], [false, true],
    ]);
  });
});

describe("기도 제목 생성과 수정", () => {
  it("새 기도 제목에 카테고리를 저장한다", async () => {
    await createPrayerTopic({ content: "새 제목", priority: "medium", category_id: "pc-family" });
    expect((await getPrayerTopicList())[0].category_id).toBe("pc-family");
  });

  it("카테고리만 바꾸면 수정 시각이 그대로이고, 내용이나 집중도를 바꾸면 바뀐다", async () => {
    await seed({ "prayer-topic:list": LEGACY_TOPICS });
    const base = { prayer_topic_id: "pt-1", content: "어머니의 건강", priority: "medium" as const };

    await updatePrayerTopic({ ...base, category_id: "pc-family" });
    expect((await getPrayerTopicList())[0]).toEqual({ ...LEGACY_TOPICS[0], category_id: "pc-family" });

    await updatePrayerTopic({ ...base, priority: "high", category_id: "pc-family" });
    expect((await getPrayerTopicList())[0].updated_date).toBeGreaterThan(100);
  });
});

describe("카테고리 저장과 삭제", () => {
  it("넣고, 옮기고, 뺀 것을 한 번에 저장하고 수정 시각은 바꾸지 않는다", async () => {
    await seed({
      "prayer-topic:list": withCategory({ "pt-1": "pc-family", "pt-3": "pc-church" }),
      "prayer-topic:categories": [FAMILY, CHURCH],
    });

    await savePrayerTopicCategory({ category_id: "pc-family", name: "  우리   가족 ", topicIds: ["pt-2", "pt-3"] });

    const topics = await getPrayerTopicList();
    expect(topics.map((topic) => topic.category_id)).toEqual([null, "pc-family", "pc-family", null]);
    expect(topics.map((topic) => topic.updated_date)).toEqual([100, 90, 300, 200]);
    expect(await getPrayerTopicCategoryList()).toEqual([{ ...FAMILY, name: "우리 가족" }, CHURCH]);
  });

  it("카테고리를 지워도 기도 제목은 남고 접은 기록만 사라진다", async () => {
    await seed({
      "prayer-topic:list": withCategory({ "pt-1": "pc-family", "pt-3": "pc-church" }),
      "prayer-topic:categories": [FAMILY, CHURCH],
    });
    await setPrayerTopicCategoryFolded("pc-family", true);
    await setPrayerTopicCategoryFolded("pc-church", true);

    await deletePrayerTopicCategory("pc-family");

    expect((await getPrayerTopicList()).map((topic) => topic.category_id)).toEqual([null, null, "pc-church", null]);
    expect(await getPrayerTopicCategoryList()).toEqual([CHURCH]);
    expect(await getFoldedPrayerTopicCategoryIds()).toEqual(["pc-church"]);
  });

  it("되돌린 기도 제목은 카테고리를 그대로 가진다", async () => {
    const [topic] = withCategory({ "pt-1": "pc-family" });
    await seed({ "prayer-topic:list": [topic] });
    await deletePrayerTopic("pt-1");
    await restorePrayerTopic({ topic });
    expect((await getPrayerTopicList())[0].category_id).toBe("pc-family");
  });
});

describe("저장이 겹칠 때", () => {
  it("동시에 저장해도 앞의 변경이 사라지지 않는다", async () => {
    await seed({ "prayer-topic:list": LEGACY_TOPICS });

    await Promise.all([
      createPrayerTopic({ content: "하나", priority: "medium", category_id: null }),
      savePrayerTopicCategory({ name: "가족", topicIds: ["pt-1"] }),
      createPrayerTopic({ content: "둘", priority: "medium", category_id: null }),
      deletePrayerTopic("pt-3"),
      setPrayerTopicCategoryFolded("a", true),
      setPrayerTopicCategoryFolded("b", true),
    ]);

    const topics = await getPrayerTopicList();
    expect(topics.map((topic) => topic.content)).toEqual(["둘", "하나", "어머니의 건강", "면접 준비", "동생의 학교"]);
    expect(topics[2].category_id).toBeTruthy();
    expect(await getFoldedPrayerTopicCategoryIds()).toEqual(["a", "b"]);
  });

  it("앞의 저장이 실패해도 다음 저장은 된다", async () => {
    (AsyncStorage.setItem as jest.Mock).mockRejectedValueOnce(new Error("disk full"));
    await expect(createPrayerTopic({ content: "하나", priority: "medium", category_id: null })).rejects.toThrow("disk full");
    await createPrayerTopic({ content: "둘", priority: "medium", category_id: null });
    expect((await getPrayerTopicList()).map((topic) => topic.content)).toEqual(["둘"]);
  });
});

describe("getPrayerTopicCategoryNameError", () => {
  it.each([
    ["", ""],
    ["   ", ""],
    ["친구", ""],
    ["가나다라마바사아자차", ""],
    ["가나다라마바사아자차카", "이름은 10자까지 쓸 수 있어요."],
    [" 가족 ", "이미 있는 카테고리예요."],
    ["가족".normalize("NFD"), "이미 있는 카테고리예요."],
    ["CELL", "이미 있는 카테고리예요."],
    ["없음", "'없음'은 카테고리 이름으로 쓸 수 없어요."],
    ["카테고리  없음", "'카테고리 없음'은 카테고리 이름으로 쓸 수 없어요."],
  ])("%j → %j", (name, error) => {
    expect(getPrayerTopicCategoryNameError(name, [FAMILY, { category_id: "pc-cell", name: "Cell" }])).toBe(error);
  });

  it("수정할 때 자기 이름은 그대로 쓸 수 있다", () => {
    expect(getPrayerTopicCategoryNameError("가족", [FAMILY], "pc-family")).toBe("");
  });
});

import {
  ASYNC_PRAYER_TOPIC_CATEGORY_LIST,
  ASYNC_PRAYER_TOPIC_CHECK_PREFIX,
  ASYNC_PRAYER_TOPIC_FOLDED_LIST,
  ASYNC_PRAYER_TOPIC_LIST,
} from '@/storage/asyncStorageKeys';
import { PrayerTopicCategoryType, PrayerTopicDailyCheckType, PrayerTopicPriority, PrayerTopicType } from '@/utils/dataType';
import { calculateToday } from '@/utils/date';
import AsyncStorage from '@react-native-async-storage/async-storage';

type CreatePrayerTopicParams = {
  content: string;
  priority: PrayerTopicPriority;
  category_id: string | null;
}

type UpdatePrayerTopicParams = {
  prayer_topic_id: string;
  content: string;
  priority: PrayerTopicPriority;
  category_id: string | null;
}

type SavePrayerTopicCategoryParams = {
  category_id?: string; // 없으면 새로 만든다
  name: string;
  topicIds: string[]; // 이 카테고리에 넣을 기도 제목 전체
}

export type PrayerTopicListRow =
  | {
    type: 'group';
    key: string;
    category_id: string;
    name: string;
    totalCount: number;
    checkedCount: number;
    isFolded: boolean;
  }
  | {
    type: 'topic';
    key: string;
    topic: PrayerTopicType;
    isChecked: boolean;
    isFirst: boolean;
    isLast: boolean;
  };

type BuildPrayerTopicRowsParams = {
  topics: PrayerTopicType[];
  categories: PrayerTopicCategoryType[];
  foldedIds: string[];
  checkedMap: PrayerTopicDailyCheckType;
  hideEmpty?: boolean;
}

type TogglePrayerTopicCheckedParams = {
  prayer_topic_id: string;
  checked: boolean;
  dateKey?: string;
}

type RestorePrayerTopicParams = {
  topic: PrayerTopicType;
  checked?: boolean;
  dateKey?: string;
}

const PRIORITY_WEIGHT: Record<PrayerTopicPriority, number> = {
  high: 3,
  medium: 2,
  low: 1,
};

export const PRAYER_TOPIC_PRIORITY_LABEL: Record<PrayerTopicPriority, string> = {
  high: '높음',
  medium: '보통',
  low: '낮음',
};

export const MAX_PRAYER_TOPIC_CATEGORY_NAME_LENGTH = 10;

// 화면에서 '카테고리 없음'을 뜻하는 말이라 카테고리 이름으로 쓸 수 없습니다.
const RESERVED_CATEGORY_NAMES = ['없음', '카테고리 없음'];

const nowInSeconds = () => Math.floor(Date.now() / 1000);

const createId = (prefix: string) => `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

// 목록은 통째로 읽고 고쳐서 다시 쓴다. 저장이 겹쳐 앞의 변경이 사라지지 않도록 한 번에 하나씩 실행한다.
let writeQueue: Promise<unknown> = Promise.resolve();

const runInOrder = <T>(task: () => Promise<T>): Promise<T> => {
  const result = writeQueue.then(task);
  writeQueue = result.catch(() => undefined);
  return result;
}

const parseJSON = <T>(value: string | null, fallback: T): T => {
  if (!value) {
    return fallback;
  }

  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

export const getPrayerTopicCheckStorageKey = (dateKey: string = calculateToday()) => {
  return `${ASYNC_PRAYER_TOPIC_CHECK_PREFIX}${dateKey}`;
}

export const getPrayerTopicList = async (): Promise<PrayerTopicType[]> => {
  const data = await AsyncStorage.getItem(ASYNC_PRAYER_TOPIC_LIST);
  return parseJSON<PrayerTopicType[]>(data, []);
}

export const setPrayerTopicList = async (topics: PrayerTopicType[]) => {
  await AsyncStorage.setItem(ASYNC_PRAYER_TOPIC_LIST, JSON.stringify(topics));
}

export const createPrayerTopic = ({
  content,
  priority,
  category_id,
}: CreatePrayerTopicParams): Promise<PrayerTopicType> => {
  return runInOrder(async () => {
    const topics = await getPrayerTopicList();
    const nextTime = nowInSeconds();
    const newTopic: PrayerTopicType = {
      prayer_topic_id: createId('pt'),
      content,
      priority,
      created_date: nextTime,
      updated_date: nextTime,
      category_id,
    };

    await setPrayerTopicList([newTopic, ...topics]);
    return newTopic;
  });
}

export const updatePrayerTopic = ({
  prayer_topic_id,
  content,
  priority,
  category_id,
}: UpdatePrayerTopicParams): Promise<PrayerTopicType[]> => {
  return runInOrder(async () => {
    const topics = await getPrayerTopicList();
    const nextTime = nowInSeconds();
    const updatedTopics = topics.map((topic) => {
      if (topic.prayer_topic_id !== prayer_topic_id) {
        return topic;
      }

      // 카테고리만 옮겼을 때 목록 순서가 바뀌지 않도록 수정 시각을 그대로 둔다.
      const isEdited = topic.content !== content || topic.priority !== priority;

      return {
        ...topic,
        content,
        priority,
        category_id,
        updated_date: isEdited ? nextTime : topic.updated_date,
      };
    });

    await setPrayerTopicList(updatedTopics);
    return updatedTopics;
  });
}

export const deletePrayerTopic = (prayer_topic_id: string): Promise<PrayerTopicType[]> => {
  return runInOrder(async () => {
    const topics = await getPrayerTopicList();
    const updatedTopics = topics.filter((topic) => topic.prayer_topic_id !== prayer_topic_id);
    await setPrayerTopicList(updatedTopics);

    const todayCheckMap = await getPrayerTopicCheckMap();
    if (todayCheckMap[prayer_topic_id]) {
      delete todayCheckMap[prayer_topic_id];
      await setPrayerTopicCheckMap(todayCheckMap);
    }

    return updatedTopics;
  });
}

export const getPrayerTopicCheckMap = async (dateKey: string = calculateToday()): Promise<PrayerTopicDailyCheckType> => {
  const data = await AsyncStorage.getItem(getPrayerTopicCheckStorageKey(dateKey));
  return parseJSON<PrayerTopicDailyCheckType>(data, {});
}

export const setPrayerTopicCheckMap = async (
  checkMap: PrayerTopicDailyCheckType,
  dateKey: string = calculateToday()
) => {
  await AsyncStorage.setItem(getPrayerTopicCheckStorageKey(dateKey), JSON.stringify(checkMap));
}

export const togglePrayerTopicChecked = async ({
  prayer_topic_id,
  checked,
  dateKey = calculateToday(),
}: TogglePrayerTopicCheckedParams): Promise<PrayerTopicDailyCheckType> => {
  const checkMap = await getPrayerTopicCheckMap(dateKey);

  if (checked) {
    checkMap[prayer_topic_id] = true;
  } else {
    delete checkMap[prayer_topic_id];
  }

  await setPrayerTopicCheckMap(checkMap, dateKey);
  return checkMap;
}

export const restorePrayerTopic = ({
  topic,
  checked = false,
  dateKey = calculateToday(),
}: RestorePrayerTopicParams): Promise<PrayerTopicType[]> => {
  return runInOrder(async () => {
    const topics = await getPrayerTopicList();
    const exists = topics.some((item) => item.prayer_topic_id === topic.prayer_topic_id);
    const restoredTopics = exists ? topics : [topic, ...topics];

    await setPrayerTopicList(restoredTopics);

    if (checked) {
      const checkMap = await getPrayerTopicCheckMap(dateKey);
      checkMap[topic.prayer_topic_id] = true;
      await setPrayerTopicCheckMap(checkMap, dateKey);
    }

    return restoredTopics;
  });
}

export const sortPrayerTopics = (
  topics: PrayerTopicType[],
  _checkedMap: PrayerTopicDailyCheckType = {}
) => {
  return [...topics].sort((a, b) => {
    const priorityDiff = PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority];
    if (priorityDiff !== 0) {
      return priorityDiff;
    }

    return b.updated_date - a.updated_date;
  });
}

export const getPrayerTopicCategoryList = async (): Promise<PrayerTopicCategoryType[]> => {
  const data = await AsyncStorage.getItem(ASYNC_PRAYER_TOPIC_CATEGORY_LIST);
  return parseJSON<PrayerTopicCategoryType[]>(data, []);
}

export const normalizePrayerTopicCategoryName = (name: string) => {
  return name.normalize('NFC').replace(/\s+/g, ' ').trim();
}

// 이름을 쓸 수 없는 까닭을 돌려준다. 쓸 수 있거나 아직 비어 있으면 빈 문자열이다.
export const getPrayerTopicCategoryNameError = (
  name: string,
  categories: PrayerTopicCategoryType[],
  ownId?: string
) => {
  const normalized = normalizePrayerTopicCategoryName(name);

  if (Array.from(normalized).length > MAX_PRAYER_TOPIC_CATEGORY_NAME_LENGTH) {
    return `이름은 ${MAX_PRAYER_TOPIC_CATEGORY_NAME_LENGTH}자까지 쓸 수 있어요.`;
  }

  if (RESERVED_CATEGORY_NAMES.includes(normalized)) {
    return `'${normalized}'은 카테고리 이름으로 쓸 수 없어요.`;
  }

  const isDuplicated = categories.some((category) => (
    category.category_id !== ownId && category.name.toLowerCase() === normalized.toLowerCase()
  ));

  return isDuplicated ? '이미 있는 카테고리예요.' : '';
}

export const savePrayerTopicCategory = ({
  category_id,
  name,
  topicIds,
}: SavePrayerTopicCategoryParams): Promise<PrayerTopicCategoryType> => {
  return runInOrder(async () => {
    const [topics, categories] = await Promise.all([getPrayerTopicList(), getPrayerTopicCategoryList()]);
    const category: PrayerTopicCategoryType = {
      category_id: category_id ?? createId('pc'),
      name: normalizePrayerTopicCategoryName(name),
    };
    const exists = categories.some((item) => item.category_id === category.category_id);
    const nextCategories = exists
      ? categories.map((item) => (item.category_id === category.category_id ? { ...item, ...category } : item))
      : [...categories, category];

    const selectedIds = new Set(topicIds);
    const nextTopics = topics.map((topic) => {
      if (selectedIds.has(topic.prayer_topic_id)) {
        return { ...topic, category_id: category.category_id };
      }

      return topic.category_id === category.category_id ? { ...topic, category_id: null } : topic;
    });

    await AsyncStorage.multiSet([
      [ASYNC_PRAYER_TOPIC_CATEGORY_LIST, JSON.stringify(nextCategories)],
      [ASYNC_PRAYER_TOPIC_LIST, JSON.stringify(nextTopics)],
    ]);
    return category;
  });
}

export const deletePrayerTopicCategory = (category_id: string): Promise<void> => {
  return runInOrder(async () => {
    const [topics, categories, foldedIds] = await Promise.all([
      getPrayerTopicList(),
      getPrayerTopicCategoryList(),
      getFoldedPrayerTopicCategoryIds(),
    ]);

    await AsyncStorage.multiSet([
      [ASYNC_PRAYER_TOPIC_CATEGORY_LIST, JSON.stringify(categories.filter((item) => item.category_id !== category_id))],
      [ASYNC_PRAYER_TOPIC_LIST, JSON.stringify(
        topics.map((topic) => (topic.category_id === category_id ? { ...topic, category_id: null } : topic))
      )],
      [ASYNC_PRAYER_TOPIC_FOLDED_LIST, JSON.stringify(foldedIds.filter((id) => id !== category_id))],
    ]);
  });
}

export const getFoldedPrayerTopicCategoryIds = async (): Promise<string[]> => {
  const data = await AsyncStorage.getItem(ASYNC_PRAYER_TOPIC_FOLDED_LIST);
  return parseJSON<string[]>(data, []);
}

export const applyPrayerTopicCategoryFold = (foldedIds: string[], category_id: string, isFolded: boolean) => {
  const others = foldedIds.filter((id) => id !== category_id);
  return isFolded ? [...others, category_id] : others;
}

export const setPrayerTopicCategoryFolded = (category_id: string, isFolded: boolean): Promise<string[]> => {
  return runInOrder(async () => {
    const nextIds = applyPrayerTopicCategoryFold(await getFoldedPrayerTopicCategoryIds(), category_id, isFolded);
    await AsyncStorage.setItem(ASYNC_PRAYER_TOPIC_FOLDED_LIST, JSON.stringify(nextIds));
    return nextIds;
  });
}

// 카테고리 없는 기도 제목을 맨 위에 두고, 그 아래에 카테고리마다 제목줄과 기도 제목을 늘어놓는다.
export const buildPrayerTopicRows = ({
  topics,
  categories,
  foldedIds,
  checkedMap,
  hideEmpty = false,
}: BuildPrayerTopicRowsParams): PrayerTopicListRow[] => {
  const sortedTopics = sortPrayerTopics(topics);
  const knownIds = new Set(categories.map((category) => category.category_id));

  const toTopicRows = (groupTopics: PrayerTopicType[]): PrayerTopicListRow[] => {
    return groupTopics.map((topic, index) => ({
      type: 'topic',
      key: topic.prayer_topic_id,
      topic,
      isChecked: Boolean(checkedMap[topic.prayer_topic_id]),
      isFirst: index === 0,
      isLast: index === groupTopics.length - 1,
    }));
  };

  const rows = toTopicRows(sortedTopics.filter((topic) => !topic.category_id || !knownIds.has(topic.category_id)));

  categories.forEach(({ category_id, name }) => {
    const groupTopics = sortedTopics.filter((topic) => topic.category_id === category_id);
    if (hideEmpty && groupTopics.length === 0) {
      return;
    }

    const isFolded = foldedIds.includes(category_id);
    rows.push({
      type: 'group',
      key: `group-${category_id}`,
      category_id,
      name,
      totalCount: groupTopics.length,
      checkedCount: groupTopics.filter((topic) => Boolean(checkedMap[topic.prayer_topic_id])).length,
      isFolded,
    });

    if (!isFolded) {
      rows.push(...toTopicRows(groupTopics));
    }
  });

  return rows;
}

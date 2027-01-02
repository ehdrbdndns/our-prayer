import Feather from '@expo/vector-icons/Feather';

import ScreenLayout from '@/components/ScreenLayout';
import { PrayerTopicGroupHeader } from '@/components/prayer/PrayerTopicGroupHeader';
import { PrayerTopicRow } from '@/components/prayer/PrayerTopicRow';
import { PrayerTopicFormValue, PrayerTopicSheet } from '@/components/prayer/PrayerTopicSheet';
import { BoldText } from '@/components/text/BoldText';
import { MediumText } from '@/components/text/MediumText';
import { RegularText } from '@/components/text/RegularText';
import { useCreatePrayerTopicMutation, useDeletePrayerTopicMutation, useFoldPrayerTopicCategoryMutation, useRestorePrayerTopicMutation, useTogglePrayerTopicCheckMutation, useUpdatePrayerTopicMutation } from '@/utils/mutation';
import { PrayerTopicType } from '@/utils/dataType';
import { usePrayerTopicCategoryQuery, usePrayerTopicCheckQuery, usePrayerTopicFoldedQuery, usePrayerTopicQuery } from '@/utils/queries';
import { useTodayKey } from '@/utils/hooks/useTodayKey';
import { buildPrayerTopicRows, PrayerTopicListRow } from '@/utils/prayerTopicStorage';
import { moderateScale } from '@/utils/style';
import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Platform, StyleSheet, TouchableOpacity, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

const UNDO_DURATION_MS = 4000;
const SCROLL_DELAY_MS = 100;
// iOS에서는 insets.bottom에 탭 바 높이가 들어 있다.
const UNDO_BAR_TAB_OFFSET = Platform.OS === 'ios' ? 23 : 114;

type DeletedTopicState = {
  topic: PrayerTopicType;
  wasChecked: boolean;
}

type SheetState = {
  topic?: PrayerTopicType; // 있으면 수정, 없으면 추가
}

export default function PrayerTopicPage() {
  const todayKey = useTodayKey();
  const insets = useSafeAreaInsets();

  const [sheet, setSheet] = useState<SheetState | null>(null);
  const [deletedTopic, setDeletedTopic] = useState<DeletedTopicState | null>(null);
  const [scrollTargetId, setScrollTargetId] = useState<string | null>(null);
  const undoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const listRef = useRef<FlatList<PrayerTopicListRow>>(null);

  const { data: topics = [], isPlaceholderData: isTopicLoading } = usePrayerTopicQuery();
  const { data: checkedMap = {} } = usePrayerTopicCheckQuery(todayKey);
  const { data: categories = [], isPlaceholderData: isCategoryLoading } = usePrayerTopicCategoryQuery();
  const { data: foldedIds = [], isPlaceholderData: isFoldLoading } = usePrayerTopicFoldedQuery();
  const isLoading = isTopicLoading || isCategoryLoading || isFoldLoading;

  const { mutate: createPrayerTopic, isPending: isCreating } = useCreatePrayerTopicMutation();
  const { mutate: updatePrayerTopic, isPending: isUpdating } = useUpdatePrayerTopicMutation();
  const { mutate: deletePrayerTopic, isPending: isDeleting } = useDeletePrayerTopicMutation();
  const { mutate: restorePrayerTopic, isPending: isRestoring } = useRestorePrayerTopicMutation();
  const { mutate: togglePrayerTopicChecked } = useTogglePrayerTopicCheckMutation();
  const { mutate: foldCategory } = useFoldPrayerTopicCategoryMutation();

  const rows = useMemo(() => {
    return isLoading ? [] : buildPrayerTopicRows({ topics, categories, foldedIds, checkedMap });
  }, [isLoading, topics, categories, foldedIds, checkedMap]);

  const checkedCount = useMemo(() => {
    return topics.filter((topic) => Boolean(checkedMap[topic.prayer_topic_id])).length;
  }, [topics, checkedMap]);

  const clearUndoTimer = () => {
    if (undoTimerRef.current) {
      clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }
  }

  const scheduleUndoDismiss = () => {
    clearUndoTimer();
    undoTimerRef.current = setTimeout(() => {
      setDeletedTopic(null);
    }, UNDO_DURATION_MS);
  }

  useEffect(() => clearUndoTimer, []);

  // 새로 추가한 기도 제목이 목록에 나타나면 보이는 곳까지 스크롤한다.
  useEffect(() => {
    if (!scrollTargetId) {
      return;
    }

    const index = rows.findIndex((row) => row.key === scrollTargetId);
    if (index < 0) {
      return;
    }

    // 새 줄의 높이를 잰 뒤에 불러야 정확한 위치로 간다.
    const timer = setTimeout(() => {
      setScrollTargetId(null);
      listRef.current?.scrollToIndex({ index, viewPosition: 0.4, animated: true });
    }, SCROLL_DELAY_MS);

    return () => clearTimeout(timer);
  }, [rows, scrollTargetId]);

  const unfoldCategory = (category_id: string | null) => {
    if (category_id && foldedIds.includes(category_id)) {
      foldCategory({ category_id, isFolded: false });
    }
  }

  const handleSubmitSheet = (value: PrayerTopicFormValue) => {
    if (sheet?.topic) {
      updatePrayerTopic(
        { prayer_topic_id: sheet.topic.prayer_topic_id, ...value },
        {
          onSuccess: () => {
            unfoldCategory(value.category_id);
            setSheet(null);
          },
          onError: () => {
            Alert.alert('오류', '기도 제목을 수정하지 못했습니다.');
          },
        }
      );
      return;
    }

    createPrayerTopic(value, {
      onSuccess: (topic) => {
        unfoldCategory(value.category_id);
        setScrollTargetId(topic.prayer_topic_id);
        setSheet(null);
      },
      onError: () => {
        Alert.alert('오류', '기도 제목을 추가하지 못했습니다.');
      },
    });
  }

  const handleDelete = (topic: PrayerTopicType) => {
    const wasChecked = Boolean(checkedMap[topic.prayer_topic_id]);

    deletePrayerTopic(topic.prayer_topic_id, {
      onSuccess: () => {
        setSheet(null);
        setDeletedTopic({ topic, wasChecked });
        scheduleUndoDismiss();
      },
      onError: () => {
        Alert.alert('오류', '기도 제목을 삭제하지 못했습니다.');
      },
    });
  }

  const handlePressUndoDelete = () => {
    if (!deletedTopic) {
      return;
    }

    clearUndoTimer();
    restorePrayerTopic(
      {
        topic: deletedTopic.topic,
        checked: deletedTopic.wasChecked,
        dateKey: todayKey,
      },
      {
        onSuccess: () => {
          unfoldCategory(deletedTopic.topic.category_id ?? null);
          setDeletedTopic(null);
        },
        onError: () => {
          Alert.alert('오류', '삭제 취소에 실패했습니다.');
        },
      }
    );
  }

  const handlePressToggleCheck = (prayer_topic_id: string) => {
    togglePrayerTopicChecked({
      prayer_topic_id,
      checked: !Boolean(checkedMap[prayer_topic_id]),
      dateKey: todayKey,
    });
  }

  const renderRow = (row: PrayerTopicListRow) => {
    if (row.type === 'group') {
      return (
        <PrayerTopicGroupHeader
          group={row}
          onPress={() => foldCategory({ category_id: row.category_id, isFolded: !row.isFolded })}
        />
      );
    }

    return (
      <PrayerTopicRow
        row={row}
        onToggle={() => handlePressToggleCheck(row.topic.prayer_topic_id)}
        onPressEdit={() => setSheet({ topic: row.topic })}
        testID={`prayer-topic-check-${row.topic.prayer_topic_id}`}
      />
    );
  }

  return (
    <ScreenLayout>
      <SafeAreaView style={styles.container}>
        <FlatList
          ref={listRef}
          data={rows}
          keyExtractor={(row) => row.key}
          renderItem={({ item }) => renderRow(item)}
          onScrollToIndexFailed={({ index, averageItemLength }) => {
            // 아직 그려지지 않은 줄이면 가까운 곳까지 먼저 옮긴 뒤 다시 맞춘다.
            listRef.current?.scrollToOffset({ offset: index * averageItemLength, animated: false });
            setTimeout(() => {
              listRef.current?.scrollToIndex({ index, viewPosition: 0.4, animated: true });
            }, SCROLL_DELAY_MS);
          }}
          ListHeaderComponent={(
            <View style={styles.header}>
              <View style={styles.titleRow}>
                <BoldText fontSize={25} lineHeight={moderateScale(38)}>기도 제목</BoldText>
                <TouchableOpacity
                  style={styles.addButton}
                  onPress={() => setSheet({})}
                  disabled={isLoading}
                  hitSlop={{ top: 2, bottom: 2 }}
                  accessibilityRole="button"
                  accessibilityLabel="새 기도 제목 추가"
                  testID="prayer-topic-open-add-modal"
                >
                  <Feather name="plus" size={moderateScale(18)} color="#FFFFFF" />
                  <BoldText fontSize={15} lineHeight={moderateScale(22)}>추가</BoldText>
                </TouchableOpacity>
              </View>

              <View style={styles.countRow}>
                <RegularText style={styles.count} fontSize={14} lineHeight={moderateScale(20)} color="#B3B3B3">
                  {isLoading ? '' : topics.length === 0 ? '기도 제목 0개' : `오늘 ${topics.length}개 중 ${checkedCount}개 기도했어요`}
                </RegularText>
                {categories.length > 0 && (
                  <TouchableOpacity
                    onPress={() => router.push('/prayerCategoryList')}
                    hitSlop={12}
                    accessibilityRole="button"
                    testID="prayer-category-open-list"
                  >
                    <MediumText fontSize={14} lineHeight={moderateScale(20)} color="#959FFF">카테고리 편집</MediumText>
                  </TouchableOpacity>
                )}
              </View>

              {!isLoading && categories.length === 0 && (
                <TouchableOpacity
                  style={styles.createCategoryButton}
                  onPress={() => router.push('/prayerCategoryEdit')}
                  hitSlop={{ top: 4, bottom: 4 }}
                  accessibilityRole="button"
                  accessibilityLabel="카테고리 만들기"
                  testID="prayer-category-open-new"
                >
                  <Feather name="plus" size={moderateScale(14)} color="#959FFF" />
                  <MediumText fontSize={14} lineHeight={moderateScale(20)} color="#E4E4E4">카테고리 만들기</MediumText>
                </TouchableOpacity>
              )}
            </View>
          )}
          ListFooterComponent={!isLoading && topics.length === 0 ? (
            <RegularText style={styles.emptyText} fontSize={15} lineHeight={moderateScale(24)} color="#B3B3B3" textAlign="center">
              아직 기도 제목이 없어요.
            </RegularText>
          ) : undefined}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.listContent}
        />

        {sheet && (
          <PrayerTopicSheet
            topic={sheet.topic}
            categories={categories}
            isSaving={isCreating || isUpdating || isDeleting}
            onClose={() => setSheet(null)}
            onSubmit={handleSubmitSheet}
            onDelete={() => sheet.topic && handleDelete(sheet.topic)}
          />
        )}

        {deletedTopic && (
          <View style={[styles.undoBar, { bottom: insets.bottom + moderateScale(UNDO_BAR_TAB_OFFSET) }]}>
            <RegularText
              style={styles.undoMessage}
              fontSize={13}
              lineHeight={20}
              color="#FFFFFF"
              numberOfLines={1}
            >
              기도 제목을 삭제했습니다.
            </RegularText>
            <TouchableOpacity
              onPress={handlePressUndoDelete}
              disabled={isRestoring}
              style={styles.undoButton}
              accessibilityRole="button"
              accessibilityLabel="삭제 취소"
              accessibilityHint="두 번 탭하여 삭제한 기도 제목을 복구합니다."
              testID="prayer-topic-undo"
            >
              {isRestoring ? (
                <ActivityIndicator size="small" color="#959FFF" />
              ) : (
                <MediumText fontSize={13} lineHeight={20} color="#959FFF">
                  되돌리기
                </MediumText>
              )}
            </TouchableOpacity>
          </View>
        )}
      </SafeAreaView>
    </ScreenLayout>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  listContent: {
    paddingHorizontal: moderateScale(24),
    paddingBottom: moderateScale(120),
  },
  header: {
    paddingTop: moderateScale(20),
    paddingBottom: moderateScale(14),
    gap: moderateScale(14),
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: moderateScale(12),
  },
  addButton: {
    minHeight: moderateScale(40),
    paddingLeft: moderateScale(12),
    paddingRight: moderateScale(16),
    borderRadius: moderateScale(100),
    flexDirection: 'row',
    alignItems: 'center',
    gap: moderateScale(4),
    backgroundColor: '#4F5FFF',
  },
  countRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: moderateScale(12),
  },
  count: {
    flexShrink: 1,
  },
  createCategoryButton: {
    alignSelf: 'flex-start',
    minHeight: moderateScale(36),
    paddingHorizontal: moderateScale(14),
    borderRadius: moderateScale(100),
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: 'rgba(255, 255, 255, 0.3)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: moderateScale(6),
  },
  emptyText: {
    paddingVertical: moderateScale(28),
    paddingHorizontal: moderateScale(16),
  },
  undoBar: {
    position: 'absolute',
    left: moderateScale(24),
    right: moderateScale(24),
    borderRadius: moderateScale(12),
    paddingVertical: moderateScale(10),
    paddingHorizontal: moderateScale(12),
    backgroundColor: 'rgba(22, 27, 41, 0.96)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: moderateScale(10),
  },
  undoMessage: {
    flex: 1,
  },
  undoButton: {
    minWidth: moderateScale(70),
    paddingVertical: moderateScale(6),
    alignItems: 'flex-end',
  },
});

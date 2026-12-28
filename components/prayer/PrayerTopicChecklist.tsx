import { PrayerTopicGroupHeader } from '@/components/prayer/PrayerTopicGroupHeader';
import { PrayerTopicRow } from '@/components/prayer/PrayerTopicRow';
import { BoldText } from '@/components/text/BoldText';
import { RegularText } from '@/components/text/RegularText';
import { useTodayKey } from '@/utils/hooks/useTodayKey';
import { useFoldPrayerTopicCategoryMutation, useTogglePrayerTopicCheckMutation } from '@/utils/mutation';
import { usePrayerTopicCategoryQuery, usePrayerTopicCheckQuery, usePrayerTopicFoldedQuery, usePrayerTopicQuery } from '@/utils/queries';
import { buildPrayerTopicRows } from '@/utils/prayerTopicStorage';
import { moderateScale } from '@/utils/style';
import { useMemo } from 'react';
import { FlatList, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';

type PrayerTopicChecklistProps = {
  style?: StyleProp<ViewStyle>;
}

export default function PrayerTopicChecklist({ style }: PrayerTopicChecklistProps) {
  const todayKey = useTodayKey();

  const { data: topics = [], isPlaceholderData: isTopicLoading } = usePrayerTopicQuery();
  const { data: checkedMap = {} } = usePrayerTopicCheckQuery(todayKey);
  const { data: categories = [], isPlaceholderData: isCategoryLoading } = usePrayerTopicCategoryQuery();
  const { data: foldedIds = [], isPlaceholderData: isFoldLoading } = usePrayerTopicFoldedQuery();
  const isLoading = isTopicLoading || isCategoryLoading || isFoldLoading;
  const { mutate: togglePrayerTopicChecked } = useTogglePrayerTopicCheckMutation();
  const { mutate: foldCategory } = useFoldPrayerTopicCategoryMutation();

  const rows = useMemo(() => {
    return isLoading ? [] : buildPrayerTopicRows({ topics, categories, foldedIds, checkedMap, hideEmpty: true });
  }, [isLoading, topics, categories, foldedIds, checkedMap]);

  const checkedCount = useMemo(() => {
    return topics.filter((topic) => Boolean(checkedMap[topic.prayer_topic_id])).length;
  }, [topics, checkedMap]);

  const handlePressToggleCheck = (prayer_topic_id: string) => {
    togglePrayerTopicChecked({
      prayer_topic_id,
      checked: !Boolean(checkedMap[prayer_topic_id]),
      dateKey: todayKey,
    });
  }

  return (
    <View style={[styles.container, style]}>
      <FlatList
        data={rows}
        keyExtractor={(row) => row.key}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={(
          <View style={styles.header}>
            <View style={styles.headerRow}>
              <BoldText fontSize={17} lineHeight={moderateScale(26)}>
                오늘의 기도 제목
              </BoldText>
              <RegularText fontSize={14} lineHeight={moderateScale(20)} color="#B3B3B3">
                {`${checkedCount}/${topics.length}`}
              </RegularText>
            </View>
            <RegularText fontSize={13} lineHeight={moderateScale(20)} color="#A9B0CC">
              체크는 매일 00시에 초기화됩니다.
            </RegularText>
          </View>
        )}
        ListEmptyComponent={isLoading ? undefined : (
          <RegularText style={styles.emptyText} fontSize={15} lineHeight={moderateScale(24)} color="#B3B3B3" textAlign="center">
            아직 기도 제목이 없어요.
          </RegularText>
        )}
        renderItem={({ item: row }) => (row.type === 'group' ? (
          <PrayerTopicGroupHeader
            group={row}
            onPress={() => foldCategory({ category_id: row.category_id, isFolded: !row.isFolded })}
          />
        ) : (
          <PrayerTopicRow
            row={row}
            onToggle={() => handlePressToggleCheck(row.topic.prayer_topic_id)}
            testID={`prayer-topic-drawer-row-${row.topic.prayer_topic_id}`}
          />
        ))}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    width: '100%',
  },
  listContent: {
    paddingHorizontal: moderateScale(24),
    paddingBottom: moderateScale(40),
  },
  header: {
    marginBottom: moderateScale(12),
    gap: moderateScale(4),
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  emptyText: {
    paddingVertical: moderateScale(28),
    paddingHorizontal: moderateScale(16),
  },
});

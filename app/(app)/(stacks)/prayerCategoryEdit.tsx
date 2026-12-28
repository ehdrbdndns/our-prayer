import LeftArrow from '@/assets/images/icon/leftArrow.svg';
import Feather from '@expo/vector-icons/Feather';

import Header from '@/components/Header';
import { PrayerTopicChip } from '@/components/prayer/PrayerTopicChip';
import { BoldText } from '@/components/text/BoldText';
import { MediumText } from '@/components/text/MediumText';
import { RegularText } from '@/components/text/RegularText';
import { confirmDiscard } from '@/utils/confirmDiscard';
import { PrayerTopicCategoryType, PrayerTopicType } from '@/utils/dataType';
import { useDeletePrayerTopicCategoryMutation, useSavePrayerTopicCategoryMutation } from '@/utils/mutation';
import { getPrayerTopicCategoryNameError, normalizePrayerTopicCategoryName, sortPrayerTopics } from '@/utils/prayerTopicStorage';
import { usePrayerTopicCategoryQuery, usePrayerTopicQuery } from '@/utils/queries';
import { moderateScale, normalizeFontSize } from '@/utils/style';
import { useNavigation, usePreventRemove } from '@react-navigation/native';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const SUGGESTED_NAMES = ['나', '중보기도'];

export default function PrayerCategoryEditPage() {
  const { category_id } = useLocalSearchParams<{ category_id?: string }>();
  const categoryQuery = usePrayerTopicCategoryQuery();
  const topicQuery = usePrayerTopicQuery();

  // 다 읽기 전에 빈 값으로 저장하면 카테고리가 풀리므로, 저장된 값을 읽은 뒤에 입력값을 채운다.
  const isReady = [categoryQuery, topicQuery].every((query) => query.isSuccess && !query.isPlaceholderData);
  if (!isReady || !categoryQuery.data || !topicQuery.data) {
    return null;
  }

  return <PrayerCategoryForm categoryId={category_id} categories={categoryQuery.data} topics={topicQuery.data} />;
}

type PrayerCategoryFormProps = {
  categoryId?: string;
  categories: PrayerTopicCategoryType[];
  topics: PrayerTopicType[];
}

function PrayerCategoryForm({ categoryId, ...props }: PrayerCategoryFormProps) {
  const navigation = useNavigation();
  // 저장한 뒤 닫히는 동안 방금 만든 이름이 중복으로 보이지 않도록 처음 읽은 목록을 계속 쓴다.
  const [categories] = useState(props.categories);
  const [topics] = useState(props.topics);
  const [initialName] = useState(() => categories.find((item) => item.category_id === categoryId)?.name ?? '');
  const [initialIds] = useState(() => (
    topics.filter((topic) => categoryId && topic.category_id === categoryId).map((topic) => topic.prayer_topic_id)
  ));
  const [name, setName] = useState(initialName);
  const [selectedIds, setSelectedIds] = useState(initialIds);
  const [isDone, setDone] = useState(false);

  const { mutate: saveCategory, isPending: isSaving } = useSavePrayerTopicCategoryMutation();
  const { mutate: deleteCategory, isPending: isDeleting } = useDeletePrayerTopicCategoryMutation();

  const categoryNames = useMemo(() => (
    new Map(categories.map((item) => [item.category_id, item.name]))
  ), [categories]);

  // 이 카테고리에 있던 것, 카테고리 없는 것, 다른 카테고리에 있는 것 순서다. 체크해도 순서는 바뀌지 않는다.
  const sortedTopics = useMemo(() => {
    const getRank = (topic: PrayerTopicType) => {
      if (initialIds.includes(topic.prayer_topic_id)) {
        return 0;
      }
      return topic.category_id && categoryNames.has(topic.category_id) ? 2 : 1;
    };

    return sortPrayerTopics(topics).sort((a, b) => getRank(a) - getRank(b));
  }, [topics, initialIds, categoryNames]);

  const nameError = getPrayerTopicCategoryNameError(name, categories, categoryId);
  const isBusy = isSaving || isDeleting || isDone;
  const canSave = normalizePrayerTopicCategoryName(name).length > 0 && !nameError && !isBusy;
  const isDirty = name !== initialName
    || selectedIds.length !== initialIds.length
    || selectedIds.some((id) => !initialIds.includes(id));
  const suggestedNames = categoryId || name
    ? []
    : SUGGESTED_NAMES.filter((item) => !categories.some((category) => category.name === item));

  usePreventRemove(isDirty && !isDone, ({ data }) => {
    confirmDiscard(() => navigation.dispatch(data.action));
  });

  // 나가기 확인이 풀린 다음에 이전 화면으로 돌아간다.
  useEffect(() => {
    if (isDone) {
      router.back();
    }
  }, [isDone]);

  const handlePressSave = () => {
    if (!canSave) {
      return;
    }

    saveCategory(
      { category_id: categoryId, name, topicIds: selectedIds },
      {
        onSuccess: () => setDone(true),
        onError: () => {
          Alert.alert('오류', '카테고리를 저장하지 못했습니다.');
        },
      }
    );
  }

  const handlePressDelete = () => {
    if (!categoryId) {
      return;
    }

    Alert.alert(`'${initialName}' 카테고리를 삭제할까요?`, '기도 제목은 지워지지 않아요.', [
      { text: '취소', style: 'cancel' },
      {
        text: '삭제',
        style: 'destructive',
        onPress: () => {
          deleteCategory(categoryId, {
            onSuccess: () => setDone(true),
            onError: () => {
              Alert.alert('오류', '카테고리를 삭제하지 못했습니다.');
            },
          });
        },
      },
    ]);
  }

  const handleToggleTopic = (prayer_topic_id: string) => {
    setSelectedIds((prev) => (
      prev.includes(prayer_topic_id) ? prev.filter((id) => id !== prayer_topic_id) : [...prev, prayer_topic_id]
    ));
  }

  const getOtherLabel = (topic: PrayerTopicType, isSelected: boolean) => {
    if (!topic.category_id || topic.category_id === categoryId) {
      return '';
    }

    const otherName = categoryNames.get(topic.category_id);
    if (!otherName) {
      return '';
    }

    return isSelected ? `${otherName}에서 옮겨요` : otherName;
  }

  return (
    <SafeAreaView style={styles.container}>
      <Header
        prefix={(
          <View style={styles.headerSide}>
            <TouchableOpacity onPress={() => router.back()} hitSlop={12} accessibilityRole="button" accessibilityLabel="뒤로">
              <LeftArrow width={moderateScale(24)} height={moderateScale(24)} />
            </TouchableOpacity>
          </View>
        )}
        infix={<BoldText fontSize={17} lineHeight={moderateScale(26)}>{categoryId ? '카테고리 수정' : '새 카테고리'}</BoldText>}
        suffix={(
          <View style={[styles.headerSide, styles.headerSuffix]}>
            <TouchableOpacity
              onPress={handlePressSave}
              disabled={!canSave}
              hitSlop={12}
              accessibilityRole="button"
              accessibilityState={{ disabled: !canSave }}
              testID="prayer-category-save"
            >
              <BoldText fontSize={16} lineHeight={moderateScale(24)} color={canSave ? '#959FFF' : '#8A8F9E'}>저장</BoldText>
            </TouchableOpacity>
          </View>
        )}
      />

      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets
        showsVerticalScrollIndicator={false}
      >
        <MediumText fontSize={13} lineHeight={moderateScale(20)} color="#B3B3B3">이름</MediumText>
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder="예: 중보기도"
          placeholderTextColor="#8F96AD"
          style={styles.input}
          returnKeyType="done"
          accessibilityLabel="카테고리 이름"
          testID="prayer-category-name"
        />
        {nameError !== '' && (
          <RegularText style={styles.error} fontSize={13} lineHeight={moderateScale(20)} color="#FF9C9C" accessibilityRole="alert">
            {nameError}
          </RegularText>
        )}
        {suggestedNames.length > 0 && (
          <View style={styles.suggestionList}>
            {suggestedNames.map((item) => (
              <PrayerTopicChip key={item} label={item} onPress={() => setName(item)} />
            ))}
          </View>
        )}

        {sortedTopics.length > 0 && (
          <>
            <View style={styles.topicHeader}>
              <MediumText style={styles.topicHeaderLabel} fontSize={13} lineHeight={moderateScale(20)} color="#B3B3B3">
                이 카테고리에 넣을 기도 제목
              </MediumText>
              <MediumText fontSize={13} lineHeight={moderateScale(20)} color="#B3B3B3">{selectedIds.length}개</MediumText>
            </View>
            <View style={styles.topicList}>
              {sortedTopics.map((topic, index) => {
                const isSelected = selectedIds.includes(topic.prayer_topic_id);
                const otherLabel = getOtherLabel(topic, isSelected);

                return (
                  <Pressable
                    key={topic.prayer_topic_id}
                    onPress={() => handleToggleTopic(topic.prayer_topic_id)}
                    style={[styles.topicRow, index > 0 && styles.topicDivider]}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: isSelected }}
                    accessibilityLabel={otherLabel ? `${topic.content}, ${otherLabel}` : topic.content}
                    testID={`prayer-category-topic-${topic.prayer_topic_id}`}
                  >
                    <Feather
                      name={isSelected ? 'check-square' : 'square'}
                      size={moderateScale(22)}
                      color={isSelected ? '#8A95FF' : '#8F99BF'}
                    />
                    <RegularText style={styles.topicContent} fontSize={15} lineHeight={moderateScale(23)}>
                      {topic.content}
                    </RegularText>
                    {otherLabel !== '' && (
                      <RegularText style={styles.otherLabel} fontSize={13} lineHeight={moderateScale(20)} color="#B3B3B3">
                        {otherLabel}
                      </RegularText>
                    )}
                  </Pressable>
                );
              })}
            </View>
          </>
        )}

        {categoryId && (
          <TouchableOpacity
            onPress={handlePressDelete}
            disabled={isBusy}
            style={styles.deleteButton}
            accessibilityRole="button"
            testID="prayer-category-delete"
          >
            <MediumText fontSize={14} lineHeight={moderateScale(20)} color="#FF9C9C">카테고리 삭제</MediumText>
          </TouchableOpacity>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  headerSide: {
    flex: 1,
  },
  headerSuffix: {
    alignItems: 'flex-end',
  },
  content: {
    paddingTop: moderateScale(8),
    paddingHorizontal: moderateScale(24),
    paddingBottom: moderateScale(40),
  },
  input: {
    height: moderateScale(48),
    marginTop: moderateScale(6),
    paddingHorizontal: moderateScale(14),
    borderRadius: moderateScale(10),
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    backgroundColor: '#181A1C',
    fontFamily: 'NotoSansKR_400Regular',
    fontSize: normalizeFontSize(16),
    color: '#FFFFFF',
  },
  error: {
    marginTop: moderateScale(6),
  },
  suggestionList: {
    flexDirection: 'row',
    gap: moderateScale(8),
    marginTop: moderateScale(10),
  },
  topicHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: moderateScale(24),
    marginBottom: moderateScale(6),
  },
  topicHeaderLabel: {
    flexShrink: 1,
  },
  topicList: {
    borderRadius: moderateScale(12),
    paddingHorizontal: moderateScale(14),
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
  },
  topicRow: {
    minHeight: moderateScale(46),
    paddingVertical: moderateScale(12),
    flexDirection: 'row',
    alignItems: 'center',
    gap: moderateScale(12),
  },
  topicDivider: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.07)',
  },
  topicContent: {
    flex: 1,
  },
  otherLabel: {
    flexShrink: 0,
    maxWidth: '45%',
  },
  deleteButton: {
    marginTop: moderateScale(16),
    paddingVertical: moderateScale(14),
    alignItems: 'center',
  },
});

import Feather from '@expo/vector-icons/Feather';

import { PrayerTopicChip } from '@/components/prayer/PrayerTopicChip';
import { BoldText } from '@/components/text/BoldText';
import { MediumText } from '@/components/text/MediumText';
import { PrayerTopicCategoryType, PrayerTopicPriority, PrayerTopicType } from '@/utils/dataType';
import { confirmDiscard } from '@/utils/confirmDiscard';
import { PRAYER_TOPIC_PRIORITY_LABEL } from '@/utils/prayerTopicStorage';
import { moderateScale, normalizeFontSize } from '@/utils/style';
import { useEffect, useRef, useState } from 'react';
import { Alert, Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, type ScrollViewInstance, StyleSheet, TextInput, type TextInputInstance, TouchableOpacity, View } from 'react-native';
import { initialWindowMetrics, useSafeAreaInsets } from 'react-native-safe-area-context';

const MAX_PRAYER_TOPIC_LENGTH = 120;
const PRIORITY_OPTIONS: PrayerTopicPriority[] = ['high', 'medium', 'low'];

export type PrayerTopicFormValue = {
  content: string;
  priority: PrayerTopicPriority;
  category_id: string | null;
}

type PrayerTopicSheetProps = {
  topic?: PrayerTopicType; // 있으면 수정, 없으면 추가
  categories: PrayerTopicCategoryType[];
  isSaving: boolean;
  onClose: () => void;
  onSubmit: (value: PrayerTopicFormValue) => void;
  onDelete: () => void;
}

export function PrayerTopicSheet({ topic, categories, isSaving, onClose, onSubmit, onDelete }: PrayerTopicSheetProps) {
  const insets = useSafeAreaInsets();
  // 시트는 탭 바까지 덮으므로 iOS에서는 탭 바 높이가 빠진 창의 여백을 쓴다.
  const bottomInset = Platform.OS === 'ios' ? initialWindowMetrics?.insets.bottom ?? insets.bottom : insets.bottom;
  const inputRef = useRef<TextInputInstance>(null);
  const scrollRef = useRef<ScrollViewInstance>(null);
  const [isKeyboardVisible, setKeyboardVisible] = useState(false);
  const [openPicker, setOpenPicker] = useState<'category' | 'priority' | null>(null);

  const isEditing = Boolean(topic);
  const [initialValue] = useState<PrayerTopicFormValue>(() => ({
    content: topic?.content ?? '',
    priority: topic?.priority ?? 'medium',
    category_id: categories.find((item) => item.category_id === topic?.category_id)?.category_id ?? null,
  }));
  const [content, setContent] = useState(initialValue.content);
  const [priority, setPriority] = useState(initialValue.priority);
  const [categoryId, setCategoryId] = useState(initialValue.category_id);
  const isCategoryChanged = categoryId !== initialValue.category_id;

  const selectedCategory = categories.find((item) => item.category_id === categoryId);
  // 수정할 때는 지금 카테고리가 '없음' 바로 다음에 온다.
  const categoryOptions = [
    ...categories.filter((item) => item.category_id === initialValue.category_id),
    ...categories.filter((item) => item.category_id !== initialValue.category_id),
  ];
  const canSubmit = content.trim().length > 0 && !isSaving;
  const isDirty = content !== initialValue.content
    || priority !== initialValue.priority
    || isCategoryChanged;

  useEffect(() => {
    const showSubscription = Keyboard.addListener('keyboardDidShow', () => setKeyboardVisible(true));
    const hideSubscription = Keyboard.addListener('keyboardDidHide', () => setKeyboardVisible(false));

    return () => {
      showSubscription.remove();
      hideSubscription.remove();
    };
  }, []);

  const handleClose = () => {
    if (isSaving) {
      return;
    }

    if (isDirty) {
      confirmDiscard(onClose);
      return;
    }

    onClose();
  }

  const handlePressDelete = () => {
    Alert.alert('이 기도 제목을 삭제할까요?', undefined, [
      { text: '취소', style: 'cancel' },
      { text: '삭제', style: 'destructive', onPress: onDelete },
    ]);
  }

  const handlePressSubmit = () => {
    if (!canSubmit) {
      return;
    }

    onSubmit({
      // 예전에 저장한 내용에는 앞뒤 공백이 남아 있을 수 있다. 고치지 않았으면 그대로 돌려준다.
      content: content === initialValue.content ? content : content.replace(/\r\n/g, '\n').trim(),
      priority,
      // 카테고리를 바꾸지 않았으면 저장돼 있던 값을 그대로 돌려준다.
      category_id: isCategoryChanged ? categoryId : topic?.category_id ?? null,
    });
  }

  const handleSelectCategory = (nextCategoryId: string | null) => {
    setCategoryId(nextCategoryId);
    setOpenPicker(null);
  }

  const handleSelectPriority = (nextPriority: PrayerTopicPriority) => {
    setPriority(nextPriority);
    setOpenPicker(null);
  }

  return (
    <Modal
      transparent
      visible
      animationType="fade"
      onRequestClose={handleClose}
      onShow={() => inputRef.current?.focus()}
    >
      <Pressable
        style={[StyleSheet.absoluteFill, styles.backdrop]}
        onPress={handleClose}
        accessibilityRole="button"
        accessibilityLabel="닫기"
      />

      <KeyboardAvoidingView
        // Android에서는 키보드가 내려간 뒤에도 줄어든 높이가 남을 수 있어 키보드가 있을 때만 맞춘다.
        behavior={Platform.OS === 'ios' ? 'padding' : isKeyboardVisible ? 'height' : undefined}
        style={[styles.keyboardContainer, { paddingTop: insets.top }]}
        pointerEvents="box-none"
      >
        <View
          style={[
            styles.sheet,
            { paddingBottom: moderateScale(12) + (isKeyboardVisible ? 0 : bottomInset) },
          ]}
        >
          <View style={styles.header}>
            <TouchableOpacity
              onPress={handleClose}
              hitSlop={12}
              accessibilityRole="button"
              accessibilityLabel="닫기"
              testID="prayer-topic-close-add-modal"
            >
              <Feather name="x" size={moderateScale(20)} color="#B3B3B3" />
            </TouchableOpacity>
            <BoldText style={styles.title} fontSize={15} lineHeight={moderateScale(22)} color="#CFCFCF">
              {isEditing ? '기도 제목 수정' : '새 기도 제목'}
            </BoldText>
            {isEditing && (
              <TouchableOpacity
                onPress={handlePressDelete}
                hitSlop={12}
                disabled={isSaving}
                accessibilityRole="button"
                accessibilityLabel="기도 제목 삭제"
                testID="prayer-topic-remove"
              >
                <MediumText fontSize={14} lineHeight={moderateScale(20)} color="#FF9C9C">삭제</MediumText>
              </TouchableOpacity>
            )}
          </View>

          <ScrollView
            ref={scrollRef}
            style={styles.body}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            onContentSizeChange={() => {
              if (openPicker) {
                scrollRef.current?.scrollToEnd({ animated: false });
              }
            }}
          >
            <TextInput
              ref={inputRef}
              value={content}
              onChangeText={setContent}
              placeholder="새로운 기도 제목을 입력하세요."
              placeholderTextColor="#8F96AD"
              maxLength={MAX_PRAYER_TOPIC_LENGTH}
              style={styles.input}
              multiline
              scrollEnabled={false}
              textAlignVertical="top"
              accessibilityLabel="기도 제목"
              testID={isEditing ? 'prayer-topic-edit-input' : 'prayer-topic-create-input'}
            />

            {openPicker === 'category' && (
              <View>
                <MediumText fontSize={13} lineHeight={moderateScale(20)} color="#B3B3B3">카테고리 고르기</MediumText>
                <View style={styles.optionList}>
                  <PrayerTopicChip
                    label="없음"
                    selected={!selectedCategory}
                    onPress={() => handleSelectCategory(null)}
                    testID="prayer-topic-category-none"
                  />
                  {categoryOptions.map((item) => (
                    <PrayerTopicChip
                      key={item.category_id}
                      label={item.name}
                      selected={item.category_id === categoryId}
                      onPress={() => handleSelectCategory(item.category_id)}
                      testID={`prayer-topic-category-${item.category_id}`}
                    />
                  ))}
                </View>
              </View>
            )}

            {openPicker === 'priority' && (
              <View>
                <MediumText fontSize={13} lineHeight={moderateScale(20)} color="#B3B3B3">집중도 고르기</MediumText>
                <View style={styles.optionList}>
                  {PRIORITY_OPTIONS.map((item) => (
                    <PrayerTopicChip
                      key={item}
                      label={PRAYER_TOPIC_PRIORITY_LABEL[item]}
                      selected={item === priority}
                      onPress={() => handleSelectPriority(item)}
                      accessibilityLabel={`집중도 ${PRAYER_TOPIC_PRIORITY_LABEL[item]}`}
                      testID={`prayer-topic-priority-${item}`}
                    />
                  ))}
                </View>
              </View>
            )}
          </ScrollView>

          {!openPicker && (
            <View style={styles.footer}>
              <View style={styles.pickerList}>
                {categories.length > 0 && (
                  <PickerButton
                    label={selectedCategory?.name ?? '카테고리 없음'}
                    accessibilityLabel={`카테고리: ${selectedCategory?.name ?? '없음'}`}
                    onPress={() => setOpenPicker('category')}
                    canShrink
                    testID="prayer-topic-pick-category"
                  />
                )}
                <PickerButton
                  label={`집중도 ${PRAYER_TOPIC_PRIORITY_LABEL[priority]}`}
                  accessibilityLabel={`집중도: ${PRAYER_TOPIC_PRIORITY_LABEL[priority]}`}
                  onPress={() => setOpenPicker('priority')}
                  testID="prayer-topic-pick-priority"
                />
              </View>
              <TouchableOpacity
                onPress={handlePressSubmit}
                disabled={!canSubmit}
                style={[styles.submitButton, !canSubmit && styles.disabledSubmitButton]}
                accessibilityRole="button"
                accessibilityState={{ disabled: !canSubmit }}
                testID={isEditing ? 'prayer-topic-edit-save' : 'prayer-topic-add'}
              >
                <BoldText fontSize={15} lineHeight={moderateScale(22)} color={canSubmit ? '#FFFFFF' : '#B3B3B3'}>
                  {isEditing ? '저장' : '추가'}
                </BoldText>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

type PickerButtonProps = {
  label: string;
  accessibilityLabel: string;
  onPress: () => void;
  canShrink?: boolean; // 자리가 모자랄 때 글자를 줄여도 되는지
  testID: string;
}

function PickerButton({ label, accessibilityLabel, onPress, canShrink = false, testID }: PickerButtonProps) {
  return (
    <TouchableOpacity
      onPress={onPress}
      style={[styles.pickerButton, canShrink && styles.shrinkablePickerButton]}
      hitSlop={{ top: 4, bottom: 4 }}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint="두 번 탭하면 선택지가 열립니다."
      testID={testID}
    >
      <MediumText
        style={styles.pickerLabel}
        fontSize={14}
        lineHeight={moderateScale(20)}
        color="#E4E4E4"
        numberOfLines={1}
      >
        {label}
      </MediumText>
      <Feather name="chevron-down" size={moderateScale(14)} color="#B3B3B3" />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
  },
  keyboardContainer: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    flexShrink: 1,
    paddingTop: moderateScale(16),
    paddingHorizontal: moderateScale(20),
    borderTopLeftRadius: moderateScale(20),
    borderTopRightRadius: moderateScale(20),
    backgroundColor: '#232428',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: moderateScale(12),
  },
  title: {
    flex: 1,
  },
  body: {
    flexGrow: 0,
    flexShrink: 1,
    marginTop: moderateScale(10),
  },
  input: {
    minHeight: moderateScale(76),
    padding: 0,
    marginBottom: moderateScale(6),
    fontFamily: 'NotoSansKR_400Regular',
    fontSize: normalizeFontSize(18),
    lineHeight: normalizeFontSize(27),
    color: '#FFFFFF',
  },
  optionList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: moderateScale(8),
    paddingVertical: moderateScale(6),
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: moderateScale(8),
    paddingTop: moderateScale(4),
  },
  pickerList: {
    flex: 1,
    flexDirection: 'row',
    gap: moderateScale(8),
  },
  pickerButton: {
    minHeight: moderateScale(36),
    paddingLeft: moderateScale(12),
    paddingRight: moderateScale(10),
    borderRadius: moderateScale(100),
    flexDirection: 'row',
    alignItems: 'center',
    gap: moderateScale(4),
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  shrinkablePickerButton: {
    flexShrink: 1,
  },
  pickerLabel: {
    flexShrink: 1,
  },
  submitButton: {
    minWidth: moderateScale(72),
    minHeight: moderateScale(44),
    paddingHorizontal: moderateScale(16),
    borderRadius: moderateScale(100),
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#4F5FFF',
  },
  disabledSubmitButton: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
});

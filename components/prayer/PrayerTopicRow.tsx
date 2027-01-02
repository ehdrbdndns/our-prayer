import Feather from '@expo/vector-icons/Feather';

import { RegularText } from '@/components/text/RegularText';
import { PRAYER_TOPIC_PRIORITY_LABEL, PrayerTopicListRow } from '@/utils/prayerTopicStorage';
import { moderateScale } from '@/utils/style';
import { Pressable, StyleSheet, TouchableOpacity, View } from 'react-native';

type PrayerTopicRowProps = {
  row: Extract<PrayerTopicListRow, { type: 'topic' }>;
  onToggle: () => void;
  onPressEdit?: () => void; // 없으면 점 세 개를 보여 주지 않는다
  testID: string;
}

export function PrayerTopicRow({ row, onToggle, onPressEdit, testID }: PrayerTopicRowProps) {
  const { topic, isChecked, isFirst, isLast } = row;

  return (
    <View style={[styles.container, isFirst ? styles.first : styles.divider, isLast && styles.last]}>
      <Pressable
        onPress={onToggle}
        style={[styles.toggle, !onPressEdit && styles.toggleOnly]}
        accessible
        accessibilityRole="checkbox"
        accessibilityState={{ checked: isChecked }}
        accessibilityLabel={`기도 제목: ${topic.content}, 집중도 ${PRAYER_TOPIC_PRIORITY_LABEL[topic.priority]}`}
        accessibilityHint="두 번 탭하여 오늘 기도 여부를 변경합니다."
        testID={testID}
      >
        <View style={styles.checkbox}>
          <Feather
            name={isChecked ? 'check-square' : 'square'}
            size={moderateScale(22)}
            color={isChecked ? '#8A95FF' : '#8F99BF'}
          />
        </View>
        <View style={styles.content}>
          <RegularText fontSize={16} lineHeight={moderateScale(25)} color={isChecked ? '#A9B0CC' : '#FFFFFF'}>
            {topic.content}
          </RegularText>
          {topic.priority === 'high' && (
            <RegularText fontSize={13} lineHeight={moderateScale(20)} color="#FF9C9C">
              집중도 {PRAYER_TOPIC_PRIORITY_LABEL.high}
            </RegularText>
          )}
        </View>
      </Pressable>

      {onPressEdit && (
        <TouchableOpacity
          onPress={onPressEdit}
          style={styles.editButton}
          accessibilityRole="button"
          accessibilityLabel={`수정하기: ${topic.content}`}
          testID={`prayer-topic-edit-${topic.prayer_topic_id}`}
        >
          <Feather name="more-horizontal" size={moderateScale(20)} color="#8F96AD" />
        </TouchableOpacity>
      )}
    </View>
  );
}

const RADIUS = moderateScale(14);

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
  },
  first: {
    borderTopLeftRadius: RADIUS,
    borderTopRightRadius: RADIUS,
  },
  last: {
    borderBottomLeftRadius: RADIUS,
    borderBottomRightRadius: RADIUS,
  },
  divider: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.06)',
  },
  toggle: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: moderateScale(12),
    paddingVertical: moderateScale(13),
    paddingLeft: moderateScale(14),
  },
  toggleOnly: {
    paddingRight: moderateScale(14),
  },
  checkbox: {
    paddingTop: moderateScale(1),
  },
  content: {
    flex: 1,
  },
  editButton: {
    width: moderateScale(48),
    height: moderateScale(50),
    alignItems: 'center',
    justifyContent: 'center',
  },
});

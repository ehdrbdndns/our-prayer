import Feather from '@expo/vector-icons/Feather';

import { BoldText } from '@/components/text/BoldText';
import { RegularText } from '@/components/text/RegularText';
import { PrayerTopicListRow } from '@/utils/prayerTopicStorage';
import { moderateScale } from '@/utils/style';
import { StyleSheet, TouchableOpacity } from 'react-native';

type PrayerTopicGroupHeaderProps = {
  group: Extract<PrayerTopicListRow, { type: 'group' }>;
  onPress: () => void;
}

export function PrayerTopicGroupHeader({ group, onPress }: PrayerTopicGroupHeaderProps) {
  const { category_id, name, totalCount, checkedCount, isFolded } = group;
  const isEmpty = totalCount === 0;

  return (
    <TouchableOpacity
      onPress={onPress}
      style={styles.container}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityState={{ expanded: !isFolded }}
      accessibilityLabel={isEmpty ? `${name}, 비어 있음` : `${name}, ${totalCount}개 중 ${checkedCount}개 기도함`}
      testID={`prayer-topic-group-${category_id}`}
    >
      <BoldText style={styles.name} fontSize={17} lineHeight={moderateScale(26)}>
        {name}
      </BoldText>
      <RegularText style={styles.count} fontSize={14} lineHeight={moderateScale(20)} color="#B3B3B3">
        {isEmpty ? '비어 있음' : `${checkedCount}/${totalCount}`}
      </RegularText>
      <Feather name={isFolded ? 'chevron-down' : 'chevron-up'} size={moderateScale(18)} color="#B3B3B3" />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    minHeight: moderateScale(44),
    marginTop: moderateScale(8),
    paddingVertical: moderateScale(9),
    paddingLeft: moderateScale(4),
    paddingRight: moderateScale(14),
    flexDirection: 'row',
    alignItems: 'center',
    gap: moderateScale(8),
  },
  name: {
    flexShrink: 1,
  },
  count: {
    flex: 1,
    minWidth: moderateScale(56),
  },
});

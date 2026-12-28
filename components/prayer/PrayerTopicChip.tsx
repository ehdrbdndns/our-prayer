import { MediumText } from '@/components/text/MediumText';
import { moderateScale } from '@/utils/style';
import { StyleSheet, TouchableOpacity } from 'react-native';

type PrayerTopicChipProps = {
  label: string;
  selected?: boolean;
  onPress: () => void;
  accessibilityLabel?: string;
  testID?: string;
}

export function PrayerTopicChip({ label, selected = false, onPress, accessibilityLabel, testID }: PrayerTopicChipProps) {
  return (
    <TouchableOpacity
      onPress={onPress}
      style={[styles.chip, selected && styles.selectedChip]}
      hitSlop={{ top: 4, bottom: 4 }}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={accessibilityLabel ?? label}
      testID={testID}
    >
      <MediumText fontSize={14} lineHeight={moderateScale(20)} color={selected ? '#161B29' : '#CFCFCF'} numberOfLines={1}>
        {label}
      </MediumText>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  chip: {
    minWidth: moderateScale(48),
    minHeight: moderateScale(36),
    maxWidth: '100%',
    paddingHorizontal: moderateScale(13),
    borderRadius: moderateScale(100),
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.07)',
  },
  selectedChip: {
    backgroundColor: '#E4E6FC',
  },
});

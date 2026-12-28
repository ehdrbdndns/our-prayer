import LeftArrow from '@/assets/images/icon/leftArrow.svg';
import Feather from '@expo/vector-icons/Feather';

import Header from '@/components/Header';
import { BoldText } from '@/components/text/BoldText';
import { MediumText } from '@/components/text/MediumText';
import { RegularText } from '@/components/text/RegularText';
import { usePrayerTopicCategoryQuery, usePrayerTopicQuery } from '@/utils/queries';
import { moderateScale } from '@/utils/style';
import { router } from 'expo-router';
import { ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function PrayerCategoryListPage() {
  const { data: categories = [] } = usePrayerTopicCategoryQuery();
  const { data: topics = [] } = usePrayerTopicQuery();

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
        infix={<BoldText fontSize={17} lineHeight={moderateScale(26)}>카테고리</BoldText>}
        suffix={<View style={styles.headerSide} />}
      />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {categories.map(({ category_id, name }) => {
          const count = topics.filter((topic) => topic.category_id === category_id).length;

          return (
            <TouchableOpacity
              key={category_id}
              style={styles.row}
              onPress={() => router.push({ pathname: '/prayerCategoryEdit', params: { category_id } })}
              accessibilityRole="button"
              accessibilityLabel={`${name}, 기도 제목 ${count}개`}
              testID={`prayer-category-row-${category_id}`}
            >
              <MediumText style={styles.name} fontSize={16} lineHeight={moderateScale(24)}>{name}</MediumText>
              <RegularText fontSize={14} lineHeight={moderateScale(20)} color="#B3B3B3">{count}개</RegularText>
              <Feather name="chevron-right" size={moderateScale(18)} color="#B3B3B3" />
            </TouchableOpacity>
          );
        })}

        <TouchableOpacity
          style={[styles.row, styles.createRow]}
          onPress={() => router.push('/prayerCategoryEdit')}
          accessibilityRole="button"
          accessibilityLabel="새 카테고리"
          testID="prayer-category-open-new"
        >
          <Feather name="plus" size={moderateScale(16)} color="#959FFF" />
          <MediumText fontSize={15} lineHeight={moderateScale(22)} color="#E4E4E4">새 카테고리</MediumText>
        </TouchableOpacity>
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
  content: {
    paddingTop: moderateScale(8),
    paddingHorizontal: moderateScale(24),
    paddingBottom: moderateScale(40),
    gap: moderateScale(8),
  },
  row: {
    minHeight: moderateScale(56),
    paddingLeft: moderateScale(16),
    paddingRight: moderateScale(12),
    borderRadius: moderateScale(12),
    flexDirection: 'row',
    alignItems: 'center',
    gap: moderateScale(8),
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
  },
  name: {
    flex: 1,
  },
  createRow: {
    justifyContent: 'center',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: 'rgba(255, 255, 255, 0.3)',
    backgroundColor: 'transparent',
  },
});

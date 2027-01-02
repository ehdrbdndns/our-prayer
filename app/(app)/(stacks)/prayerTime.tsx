import CheckedCircle from '@/assets/images/icon/checkedCircle.svg';
import LeftArrow from '@/assets/images/icon/leftArrow.svg';
import UnCheckedCircle from '@/assets/images/icon/unCheckedCircle.svg';
import CustomButton from '@/components/button/CustomButton';
import Header from "@/components/Header";
import { BoldText } from '@/components/text/BoldText';
import { MediumText } from "@/components/text/MediumText";
import { RegularText } from '@/components/text/RegularText';
import { formatPrayerHour, getPersonalPrayerHours, replacePersonalPrayerNotifications } from '@/utils/notification';
import { moderateScale, scaleHeight } from "@/utils/style";
import { router } from "expo-router";
import { useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

// 밤 12시(0시)부터 오후 11시(23시)까지
const times = Array.from({ length: 24 }, (_, hour) => hour);

export default function PrayerTime() {
  const insets = useSafeAreaInsets();

  const [selectedTimes, setSelectedTimes] = useState<boolean[]>(times.map(() => false));
  const [isSaving, setIsSaving] = useState(false);

  // 기존에 설정된 시간 불러오기
  useEffect(() => {
    getPersonalPrayerHours()
      .then((hours) => setSelectedTimes(times.map((hour) => hours.includes(hour))))
      .catch((e) => console.error('Failed to fetch prayer hours', e));
  }, []);

  const onTimeSelect = (hour: number) => {
    setSelectedTimes((prev) => {
      const newTimes = [...prev];
      newTimes[hour] = !prev[hour];
      return newTimes;
    });
  }

  const onPressSave = async () => {
    if (isSaving) return;
    setIsSaving(true);

    try {
      await replacePersonalPrayerNotifications(times.filter((hour) => selectedTimes[hour]));
    } catch (e) {
      console.error('Failed to save prayer hours', e);
      Alert.alert('저장하지 못했습니다.', '잠시 후 다시 시도해주세요.');
      return;
    } finally {
      setIsSaving(false);
    }

    Alert.alert('저장되었습니다.', '기도 시간이 저장되었습니다.',
      [
        {
          text: '확인',
          onPress: () => router.back(),
        },
      ],
      { cancelable: false }
    );
  }

  const onPressBack = () => {
    const hasChanges = selectedTimes.some((selected, hour) => selected !== selectedTimes[hour]);

    if (!hasChanges) {
      router.back();
    } else {
      Alert.alert(
        '변경사항이 저장되지 않았습니다.',
        '정말 나가시겠습니까?',
        [
          {
            text: '취소',
            style: 'cancel',
          },
          {
            text: '나가기',
            onPress: () => router.back(),
          },
        ],
        { cancelable: false }
      );
    }
  }

  return (
    <View style={[{ paddingTop: insets.top }]}>
      {/* Header */}
      <Header
        style={styles.header}
        prefix={
          <View style={styles.headerPrefix}>
            <TouchableOpacity
              onPress={onPressBack}
            >
              <LeftArrow
                width={moderateScale(24)}
                height={moderateScale(24)}
              />
            </TouchableOpacity>
            <MediumText
              color="#FFF"
              fontSize={16}
            >
              마이페이지
            </MediumText>
          </View>
        }
        suffix={
          <TouchableOpacity
            onPress={() => onPressSave()}
            disabled={isSaving}
          >
            <MediumText
              fontSize={16}
              color="#959FFF"
            >
              저장하기
            </MediumText>
          </TouchableOpacity>
        }
      />

      <View style={styles.container}>
        <View style={{ gap: moderateScale(12) }}>
          <BoldText
            fontSize={24}
            lineHeight={36}
          >
            기도 시간을 설정합니다
          </BoldText>
          <RegularText
            fontSize={14}
            lineHeight={24}
            color='#B3B3B3'
          >
            편안하게 기도할 수 있는 시간을 선택하세요. 여러 시간대를
            설정해서 알람을 받을 수도 있습니다.
          </RegularText>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ gap: moderateScale(12) }}
        >
          {times.map((time: number) => (
            <CustomButton
              key={time}
              style={styles.button}
              onPress={() => onTimeSelect(time)}
            >
              <View style={styles.buttonContent}>
                {selectedTimes[time] ? <CheckedCircle /> : <UnCheckedCircle />}
                <BoldText fontSize={12} lineHeight={22}>
                  {formatPrayerHour(time)}
                </BoldText>
              </View>
            </CustomButton>
          ))}
          <View style={{ height: scaleHeight(500) }} />
        </ScrollView>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  header: {
    marginBottom: moderateScale(20),
  },
  headerPrefix: {
    gap: moderateScale(16),
    flexDirection: 'row',
  },
  container: {
    flexGrow: 1,
    paddingHorizontal: moderateScale(24),
    gap: moderateScale(44),
  },
  button: {
    paddingVertical: moderateScale(12),
    paddingHorizontal: moderateScale(24),
    borderRadius: moderateScale(12),
    backgroundColor: 'rgba(255, 255, 255, 0.05)'
  },
  buttonContent: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'flex-start',
    gap: moderateScale(12),
  },
});

import BackgroundWithImage from '@/components/BackgroundWithImage';
import NetworkErrorPage from '@/components/NetworkErrorPage';
import { useSession } from '@/contexts/AuthContext';
import { syncAlarmSession } from '@/utils/alarmSession';
import { useUserMutation } from '@/utils/mutation';
import { cancelPersonalPrayerNotifications, reconcilePersonalPrayerNotifications, registerForPushNotificationsAsync } from '@/utils/notification';
import { useAppInfoQuery, useUserQuery } from '@/utils/queries';
import NetInfo from '@react-native-community/netinfo';
import * as Application from 'expo-application';
import { Redirect, Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Linking, Platform } from 'react-native';

export default function AppLayout() {
  const { session, isLoading, setSession } = useSession();
  const [pushToken, setPushToken] = useState<string | null>(null);
  const [isTokenRefetched, setIsTokenRefetched] = useState(false);
  const [isVersionChecked, setIsVersionChecked] = useState(false);

  const [isAppReady, setAppReady] = useState(false);
  const [isNetworkErrorShown, setIsNetworkErrorShown] = useState(false);
  const { mutate: updateUserMutate } = useUserMutation();

  const { data: appInfo, isSuccess: isAppInfoSuccess } = useAppInfoQuery();
  const { data: user } = useUserQuery({ enabled: !!session });

  // 네트워크 상태 변경 시 알림 및 Stack 전환
  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener(state => {
      setIsNetworkErrorShown(!state.isConnected)
    });

    return () => unsubscribe();
  }, []);

  // expo token을 갱신
  useEffect(() => {
    async function registorExpoPushToken() {
      if (!!session && !isLoading) {
        try {
          setPushToken(await registerForPushNotificationsAsync());
        } catch (e) {
          // 네트워크 문제로 토큰을 받지 못한 것이므로 알림 설정은 그대로 둔다.
          console.error(e);
        }
        setIsTokenRefetched(true);
      }
    }

    registorExpoPushToken();
  }, [session, isLoading])

  // 갱신한 토큰과 알림 켜짐 값을 세션과 서버에 저장
  useEffect(() => {
    if (!session || pushToken === null) return;

    const update = syncAlarmSession(JSON.parse(session), pushToken, user && Boolean(user.alarm));
    if (!update) return;

    updateUserMutate(update.server);
    setSession(JSON.stringify(update.session));
  }, [session, pushToken, user, updateUserMutate, setSession]);

  // 저장된 기도 시간과 어긋난 알림을 바로잡는다.
  const { alarm: isAlarmEnabled, alarm_synced: isAlarmSynced } = session ? JSON.parse(session) : {};
  useEffect(() => {
    if (!isTokenRefetched || !isAlarmSynced) return;

    reconcilePersonalPrayerNotifications(Boolean(isAlarmEnabled)).catch((e) => console.error(e));
  }, [isTokenRefetched, isAlarmSynced, isAlarmEnabled]);

  // 예전 버전에서 탈퇴한 사람의 휴대폰에 남은 알림을 지운다.
  useEffect(() => {
    if (isLoading || session) return;

    cancelPersonalPrayerNotifications().catch((e) => console.error(e));
  }, [isLoading, session]);

  // 배포 버전이 아닌 경우 업데이트 알림
  useEffect(() => {

    // 앱 버전이 과거 버전인지 확인하는 함수
    const isPastVersion = (currentVersion: string, latestVersion: string): boolean => {
      const currentVersionParts = currentVersion.split('.').map(Number);
      const latestVersionParts = latestVersion.split('.').map(Number);

      try {
        for (let i = 0; i < currentVersionParts.length; i++) {
          if (Number(currentVersionParts[i]) < Number(latestVersionParts[i])) {
            return true;
          } else if (Number(currentVersionParts[i]) > Number(latestVersionParts[i])) {
            return false;
          }
        }

        return false;
      } catch (e) {
        console.error(e);
        return false;
      }
    }

    if (!isVersionChecked && isAppInfoSuccess) {
      const {
        ios_version,
        android_version,
        ios_app_link,
        android_app_link
      } = appInfo;

      const currentVersion = Application.nativeApplicationVersion;
      const latestVersion = Platform.OS === 'ios' ? ios_version : android_version;

      if (!!currentVersion && isPastVersion(currentVersion, latestVersion)) {

        Alert.alert(
          `새로운 버전이 출시되었습니다. (${latestVersion})`,
          `현재 버전(${currentVersion})을 사용 중입니다. 업데이트 하시겠습니까?`,
          [
            {
              text: "업데이트",
              onPress: () => {
                if (Platform.OS === 'ios') {
                  Linking.openURL(ios_app_link);
                } else {
                  Linking.openURL(android_app_link);
                }
              }
            },
            {
              text: "나중에",
              style: "cancel"
            }
          ]
        );
      }

      setIsVersionChecked(true);
    }
  }, [isAppInfoSuccess, appInfo, isVersionChecked])

  // 앱이 준비되었는지 확인
  useEffect(() => {
    setAppReady(isTokenRefetched && isVersionChecked);
  }, [isTokenRefetched, isVersionChecked])


  if (!isLoading && !session) {
    return <Redirect href="/login" />
  }

  if (!isAppReady) {
    return <BackgroundWithImage animation='fade' />;
  }

  return (
    <>
      <Stack>
        <Stack.Screen name="(tabs)" options={{ headerShown: false, animation: "fade", freezeOnBlur: true }} />
        <Stack.Screen name="(stacks)" options={{ headerShown: false, animation: "fade", freezeOnBlur: true }} />
        <Stack.Screen name="+not-found" />
      </Stack>
      <NetworkErrorPage isShow={isNetworkErrorShown} />
    </>
  );
}

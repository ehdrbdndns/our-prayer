export type AlarmSession = {
  alarm?: boolean;
  /** 가입할 때 받은 토큰. 이때 알림 권한을 거절했으면 빈 값이다. */
  expoPushToken?: string;
  /** 지금 쓰는 토큰 */
  expo_push_token?: string;
  /** 사용자가 아니라 권한이 없어서 꺼진 상태 */
  alarm_off_by_permission?: boolean;
  /** alarm 값을 믿을 수 있는지. 1.4.0까지의 세션에는 없다. */
  alarm_synced?: boolean;
};

export type AlarmSessionUpdate = {
  session: AlarmSession;
  server: { expoPushToken?: string; alarm?: boolean };
};

/**
 * 푸시 토큰에 맞춰 세션과 서버에 저장할 값을 정한다. 바꿀 것이 없으면 null이다.
 * 권한이 없으면(빈 토큰) 끄고, 권한 때문에 꺼졌던 알림만 권한이 생겼을 때 다시 켠다.
 * 사용자가 직접 끈 알림은 켜지 않는다.
 */
export function syncAlarmSession<T extends AlarmSession>(
  session: T,
  pushToken: string,
  serverAlarm?: boolean,
): (AlarmSessionUpdate & { session: T }) | null {
  const isTokenChanged = session.expo_push_token !== pushToken;
  if (session.alarm_synced && !isTokenChanged) return null;

  const isDeniedAtSignUp = session.expoPushToken === '';
  let isOffByPermission = Boolean(session.alarm_off_by_permission);

  if (!session.alarm_synced && !session.alarm && isDeniedAtSignUp) {
    if (!pushToken || session.expo_push_token === '') {
      isOffByPermission = true;
    } else if (serverAlarm === undefined) {
      // 예전 버전은 권한을 나중에 허용하면 서버만 켜고 세션은 꺼 두었다. 서버 값을 받은 뒤에 정한다.
      return isTokenChanged
        ? { session: { ...session, expo_push_token: pushToken }, server: { expoPushToken: pushToken } }
        : null;
    } else {
      isOffByPermission = serverAlarm;
    }
  }

  const isWanted = Boolean(session.alarm) || isOffByPermission;
  const alarm = pushToken !== '' && isWanted;

  return {
    session: {
      ...session,
      expo_push_token: pushToken,
      alarm,
      alarm_off_by_permission: !alarm && isWanted,
      alarm_synced: true,
    },
    server: { expoPushToken: pushToken, alarm },
  };
}

/**
 * 테스트 설계:
 * 1) 권한 때문에 꺼진 알림만 다시 켜고, 사용자가 직접 끈 알림은 어떤 경우에도 켜지 않는지 검증한다.
 * 2) 1.4.0까지의 세션을 한 번만 바로잡는지 검증한다.
 */
import { syncAlarmSession, type AlarmSession } from "@/utils/alarmSession";

const run = (session: AlarmSession, token: string, server?: boolean) => {
  const update = syncAlarmSession(session, token, server);
  if (!update) return null;
  // 한 번 저장하면 같은 토큰으로는 다시 바꾸지 않는다(서버 값을 기다리는 경우 제외).
  if (update.session.alarm_synced) expect(syncAlarmSession(update.session, token, !server)).toBeNull();
  return update;
};
const on = { alarm: true, alarm_synced: true };
const off = { alarm: false, alarm_synced: true };

describe("새 세션", () => {
  it("권한을 거절하고 가입했다가 나중에 허용하면 켠다", () => {
    const denied = run({ ...off, alarm_off_by_permission: true }, "")!.session;
    expect(denied).toMatchObject({ alarm: false, alarm_off_by_permission: true });
    const granted = run(denied, "t")!;
    expect(granted.session).toMatchObject({ alarm: true, alarm_off_by_permission: false });
    expect(granted.server).toEqual({ expoPushToken: "t", alarm: true });
  });

  it("권한을 껐다가 다시 허용하면 원래 값으로 돌아온다", () => {
    const revoke = (session: AlarmSession) => run({ ...session, expo_push_token: "t" }, "")!.session;
    expect(revoke(on)).toMatchObject({ alarm: false, alarm_off_by_permission: true });
    expect(run(revoke(on), "t")!.session.alarm).toBe(true);
    expect(run(revoke(off), "t")!.session.alarm).toBe(false);
  });

  it.each([undefined, "", "old"])("직접 끈 사람은 저장된 토큰이 %p여도 켜지 않는다", (expo_push_token) => {
    expect(run({ ...off, expo_push_token }, "t", true)!.server).toEqual({ expoPushToken: "t", alarm: false });
  });
});

describe("1.4.0까지의 세션", () => {
  it("가입 때 거절하고 나중에 허용해 서버만 켜진 사람은 켠다", () => {
    expect(run({ alarm: false, expoPushToken: "", expo_push_token: "t" }, "t", true)!.session.alarm).toBe(true);
  });

  it("서버 값을 받기 전에는 정하지 않고, 바뀐 토큰만 보낸다", () => {
    const session = { alarm: false, expoPushToken: "", expo_push_token: "old" };
    expect(run({ ...session, expo_push_token: "t" }, "t")).toBeNull();
    const pending = run(session, "t")!;
    expect(pending.server).toEqual({ expoPushToken: "t" });
    expect(run(pending.session, "t", true)!.session.alarm).toBe(true);
  });

  it("거절한 채 업데이트하고 나중에 허용해도 켠다", () => {
    const session = { alarm: false, expoPushToken: "", expo_push_token: "" };
    expect(run(session, "t", false)!.session.alarm).toBe(true);
    expect(run(run(session, "")!.session, "t")!.session.alarm).toBe(true);
  });

  it.each(["", "t", "old"])("권한을 허용하고 가입한 뒤 직접 끈 사람은 서버가 켜져 있어도 끈 채로 두고 서버를 맞춘다 (%p)", (expo_push_token) => {
    const update = run({ alarm: false, expoPushToken: "t0", expo_push_token }, "t", true)!;
    expect(update.session.alarm).toBe(false);
    expect(update.server.alarm).toBe(false);
  });

  it("거절하고 가입했더라도 나중에 직접 끈 사람은 켜지 않는다", () => {
    expect(run({ alarm: false, expoPushToken: "", expo_push_token: "t" }, "t", false)!.session.alarm).toBe(false);
  });

  it("권한이 없으면 세션이 켜져 있어도 꺼진 것으로 바로잡고, 다시 허용하면 켠다", () => {
    const session = run({ alarm: true, expoPushToken: "t0", expo_push_token: "" }, "", true)!.session;
    expect(session.alarm).toBe(false);
    expect(run(session, "t")!.session.alarm).toBe(true);
  });
});

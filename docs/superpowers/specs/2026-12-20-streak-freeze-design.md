# 끊김 방지권 기획 (v2)

- 작성일: 2026-12-20
- 고친 날: 2026-12-31. 처음부터 2장을 주는 규칙으로 바꿨다. 이유는 [첫 7일 기획](2026-12-31-first-week-retention-design.md)에 있다.
- 상태: 검토 대기. 아래 "결정이 필요한 것"은 추천안을 기준으로 썼다.
- 한 줄 설명: 연속 기록을 시작하면 방지권 2장이 생기고, 기도 기록이 없는 날에 저절로 쓰인다. 쓴 방지권은 연속 6일을 채울 때마다 1장씩 다시 채워진다.

- 화면 시안: [첫 7일 화면 콘티](https://claude.ai/artifact/XADe218nY1grzf9V5tgN21)가 새 규칙을 따른다. 캘린더 모양은 [이전 캔버스](https://claude.ai/artifact/A4L5y8KxfHSFiyqcFb7Yd8) 를 본다. 이전 캔버스의 장수와 문구는 옛 규칙이다. (둘 다 작성자만 볼 수 있음)
- 확정: 무료이며 저절로 쓰인다 (2026-12-20). 나중에 팔거나 선물하려면 서버에 지급 기록을 저장하는 작업이 따로 필요하다.

## 1. 왜 필요한가

지금은 하루만 기록이 없어도 연속 기도일 수가 0이 된다. 오래 이어 온 사람일수록 하루의 공백으로 잃는 것이 크다. 방지권은 하루 이틀의 공백을 덮어 준다. 기도 앱이므로 게임 아이템이나 죄책감이 아니라 여유로 느껴져야 한다.

## 2. 결정이 필요한 것

| 질문 | 추천 | 다른 선택 |
|---|---|---|
| 며칠마다 1장을 채울까 | 6일. 매주 하루가 비어도 이어진다 | 7일. 외우기 쉽지만, 매주 하루가 비는 사람은 쓰는 만큼 채우지 못해 결국 끊긴다 |
| 홈에 남은 장수를 늘 보여 줄까 | 보여 주지 않는다(시안 홈 A). 쓰인 날에만 알린다 | 늘 보여 준다(시안 홈 B). 있다는 걸 미리 알지만 홈에 숫자가 하나 는다 |
| 출시 전에 끊긴 기록도 되살릴까 | 되살리지 않는다 | 되살리면 3일이던 숫자가 설명 없이 43일이 되는 식의 변화가 생긴다 |

## 3. 규칙

1. 연속 기록의 첫날에 2장이 생긴다. 끊긴 뒤 다시 시작할 때도 같다. 쓴 방지권은 연속 기도일 수가 6의 배수(6, 12, 18…)가 될 때마다 1장씩 채워진다. 최대 2장이고, 넘치는 것은 쌓이지 않는다.
2. 기도 기록 없이 하루가 끝나면 1장이 저절로 쓰인다. 버튼도 결제도 없다.
3. 방지권을 쓴 날에는 숫자가 유지된다. 0이 되지도, 늘지도 않는다. 숫자는 언제나 "기도 기록이 있는 날"의 수다.
4. 방지권이 없으면 지금처럼 0이 된다. 다음에 기도하면 1일과 2장으로 다시 시작한다.
5. 오늘은 하루가 끝나기 전까지 방지권을 쓰지 않는다.
6. 출시일 이전의 빈 날은 지켜 주지 않는다. 다만 이어지고 있는 기록은 계산에 넣으므로, 출시 시점에 이어지고 있던 사람은 며칠째이든 2장으로 시작한다.
7. 방지권을 쓴 날의 표시는 나중에 기록이 끊겨도 지우지 않는다.

이름은 처음 나올 때 "끊김 방지권", 그다음부터 "방지권"이라고 쓴다. "기도 방지권"은 기도를 막는다는 뜻으로 읽힐 수 있어 쓰지 않는다. 문구에서 "쉬다", "놓치다", "기도하지 않은 날"도 쓰지 않는다. 앱은 기록이 없다는 것만 알기 때문이다.

## 4. 화면과 문구

### 홈 (`app/(app)/(tabs)/index.tsx`)

방지권이 쓰인 뒤 아직 기도하지 않았을 때만 두 타일 아래에 회색(`#B3B3B3`) 한 줄을 보여 준다. 오늘 기도하면 사라진다.

- 1일: `어제는 기도 기록이 없어서, 방지권 1장으로 연속 기록을 이어 두었어요.`
- 2일: `지난 이틀은 기도 기록이 없어서, 방지권 2장으로 연속 기록을 이어 두었어요.`

4주 기록 그리드는 바꾸지 않는다.

### 캘린더 (`app/(app)/(stacks)/calendar.tsx`)

타일 세 개와 달력 사이에 누를 수 있는 한 줄을 둔다.

| 상태 | 제목 | 설명 |
|---|---|---|
| 연속 0일 | 끊김 방지권 | 기도를 시작하면 2장이 생겨요. |
| 0장, 이어지는 중 | 끊김 방지권 0장 | 앞으로 N일 더 기도하면 1장이 생겨요. |
| 1장 | 끊김 방지권 1장 | 앞으로 N일 더 기도하면 1장이 더 생겨요. |
| 2장 | 끊김 방지권 2장 | 기록이 없는 날에 저절로 쓰여요. |

누르면 시스템 안내 창(`Alert.alert`)을 띄운다. 시안의 창 모양은 참고용이고, 실제 모양은 기기를 따른다. 제목은 `끊김 방지권`, 버튼은 `확인`, 본문은 다음과 같다.

```text
기도 기록이 없는 날에도 연속 기록을 이어 줘요.

· 2장으로 시작해요.
· 기록 없이 하루가 지나면 저절로 1장이 쓰여요.
· 연속 6일을 채울 때마다 1장씩, 최대 2장까지 다시 채워져요.
· 쓴 날은 연속 기도일 수에 더하지 않아요.
```

- 줄 왼쪽에 방패 아이콘(Feather `shield`)을 둔다. 연속 0일이거나 0장이면 회색(`#B3B3B3`), 1장 이상이면 `#959FFF`다.
- 방지권을 쓴 날은 날짜를 둘러싼 고리(`#CFCFCF`, 1.5px)로 표시한다. 기도한 날은 지금처럼 `#959FFF` 점이다. 색만 다른 작은 점은 구별하기 어렵다. `Calendar`에 `markingType="custom"`을 주고 그날의 표시에 `customStyles.container`로 테두리를 넣는다. 새 날짜 컴포넌트는 만들지 않는다.
- 방지권을 쓴 날이 하나라도 있으면 달력 아래에 범례 `기도한 날`, `방지권을 쓴 날`을 보여 준다.
- 방지권을 쓴 날을 고르면 `기도 기록이 없습니다.` 대신 `방지권을 쓴 날이에요.`를 보여 준다.

### 그 밖

- 마이페이지: 숫자의 계산 함수만 바뀐다.
- 알림: 문구와 보내는 날은 [첫 7일 기획](2026-12-31-first-week-retention-design.md)의 5절을 따른다. 지금 문구("초기화될 수 있어요")는 방지권이 있으면 사실이 아니므로 반드시 함께 바꾼다.
- 기록을 아직 불러오지 못했으면(`isPlaceholderData`) 방지권 줄과 홈 안내 줄을 숨긴다.
- 방지권이 쓰였다는 알림이나 기록이 끊겼다는 알림은 보내지 않는다.

## 5. 구현 방식

방지권을 저장하지 않는다. `GET /history`가 전체 기록을 주므로, 첫 기록부터 하루씩 다시 계산하면 얻은 것, 쓴 것, 남은 것이 모두 나온다. 앱을 다시 설치해도 서버 기록만 같으면 결과가 같고, 서버 배포도 필요 없다.

새 파일 `utils/streak.ts`:

```ts
import { HistoryType } from '@/utils/dataType';
import { formatDateToHyphenated } from '@/utils/date';

// 이 값을 바꾸면 이미 보여 준 과거 기록도 다시 계산된다. 바꿀 때는 적용 시작일을 따로 둔다.
const EARN_EVERY = 6;
const MAX_FREEZES = 2;
export const FREEZE_START_DAY = 'YYYY-MM-DD'; // 출시할 때 실제 출시일로 바꾼다

export type Streak = {
  days: number;
  freezes: number;
  daysToNextFreeze: number | null; // 2장이거나 연속 0일이면 null
  frozenDays: string[];            // 'YYYY-MM-DD'
  recentFrozen: number;            // 마지막 기도 뒤에 방지권을 쓴 날 수
};

const toDayNumber = (day: string): number => {
  const [y, m, d] = day.split('-').map(Number);
  return Date.UTC(y, m - 1, d) / 86_400_000;
};
const toDayKey = (n: number): string => new Date(n * 86_400_000).toISOString().slice(0, 10);

export const calculateStreak = (
  history: HistoryType[],
  now: Date = new Date(),
  startDay: string = FREEZE_START_DAY,
): Streak => {
  const today = toDayNumber(formatDateToHyphenated(now.getTime() / 1000));
  const start = toDayNumber(startDay);
  const prayed = new Set<number>();
  let first = today + 1;
  history.forEach(({ created_date }) => {
    const n = toDayNumber(formatDateToHyphenated(created_date));
    if (n > today) return; // 기기 시계가 틀린 경우
    prayed.add(n);
    first = Math.min(first, n);
  });

  let days = 0;
  let freezes = 0;
  let recentFrozen = 0;
  const frozenDays: string[] = [];
  for (let n = first; n <= today; n++) {
    if (prayed.has(n)) {
      if (days === 0) freezes = MAX_FREEZES; // 새로 시작하면 2장
      days += 1;
      recentFrozen = 0;
      if (days % EARN_EVERY === 0) freezes = Math.min(freezes + 1, MAX_FREEZES);
    } else if (n === today) {
      break; // 오늘은 아직 끝나지 않았다
    } else if (freezes > 0 && n >= start) {
      freezes -= 1;
      recentFrozen += 1;
      frozenDays.push(toDayKey(n));
    } else {
      days = 0;
      freezes = 0;
      recentFrozen = 0;
    }
  }

  return {
    days,
    freezes,
    daysToNextFreeze: days === 0 || freezes === MAX_FREEZES ? null : EARN_EVERY - (days % EARN_EVERY),
    frozenDays,
    recentFrozen,
  };
};
```

### 함께 고쳐지는 버그

지금의 `calculateContinuousPrayerDays`(`utils/date.ts`)는 `new Date('YYYY-MM-DD')`를 UTC로 읽는다. 그래서 뉴욕이나 LA 시간대에서는 5일을 연속으로 기도해도 1일로 나온다(직접 실행해 확인). 새 함수는 이 방식을 쓰지 않는다.

### 바뀌는 파일

| 파일 | 변경 |
|---|---|
| `utils/streak.ts` | 새 파일 |
| `__tests__/utils/streak.test.ts` | 새 파일 |
| `utils/date.ts` | `calculateContinuousPrayerDays` 삭제 |
| `app/(app)/(tabs)/index.tsx` | 계산 함수 교체, 안내 한 줄 |
| `app/(app)/(tabs)/mypage.tsx` | 계산 함수 교체 |
| `app/(app)/(stacks)/calendar.tsx` | 방지권 줄, 안내 창, 회색 고리, 범례, 문구 |
| `utils/notification.ts` | 첫 7일 기획 5절 |

캘린더에서 주의할 점:

- 방지권을 쓴 날을 `markedDates` 상태에 넣지 않는다. 이 상태의 모든 항목에서 `prayer_history_id_list`를 읽기 때문이다. `<Calendar>`의 `markedDates` prop에서만 합친다.
- `방지권을 쓴 날이에요.`는 렌더링할 때 정한다. `selectedNoteList`에 넣으면 새로고침할 때 덮어써진다.

## 6. 테스트

`P`는 기도한 날, `.`은 기록이 없는 날이고 마지막 글자가 오늘이다. 결과는 `연속 일수 / 방지권 / 다음까지 / 쓴 날 수 / 최근 쓴 날`이다.

| 입력 | 결과 |
|---|---|
| 기록 없음 | 0 / 0 / null / 0 / 0 |
| `P` | 1 / 2 / null / 0 / 0 |
| `P.` | 1 / 2 / null / 0 / 0 |
| `P..` | 1 / 1 / 5 / 1 / 1 |
| `P...` | 1 / 0 / 5 / 2 / 2 |
| `P....` | 0 / 0 / null / 2 / 0 |
| `PP.P` | 3 / 1 / 3 / 1 / 0 |
| `PP.PPPP` | 6 / 2 / null / 1 / 0 |
| `PP.PPPPP` | 7 / 2 / null / 1 / 0 |
| `PP..P` | 3 / 0 / 3 / 2 / 0 |
| `PP..P.P` | 1 / 2 / null / 2 / 0 |
| 6P + `..` | 6 / 1 / 6 / 1 / 1 |
| 12P + `...` | 12 / 0 / 6 / 2 / 2 |
| 12P + `....` | 0 / 0 / null / 2 / 0 |
| (6P + `.`) × 10 | 60 / 2 / null / 9 / 0 |
| 30P, 200일 공백, `P` | 1 / 2 / null / 2 / 0 |
| 시작일이 오늘, 12P + `..PPP` | 3 / 2 / null / 0 / 0 |
| 시작일이 오늘, 40P | 40 / 2 / null / 0 / 0 |
- 하루에 여러 번 기도, 뒤섞인 순서, 미래 날짜 기록, 기록 삭제도 테스트한다.
- `FREEZE_START_DAY`가 실제 날짜인지 테스트한다. `YYYY-MM-DD`를 바꾸지 않고 출시하면 오류 없이 방지권이 한 번도 쓰이지 않기 때문이다.
- `TZ=Asia/Seoul`과 `TZ=America/Los_Angeles`로 각각 돌린다.
- 위 표는 기획 단계에서 실행해 모두 확인했다. 임의의 기록 3,000개로 "오늘은 쓰이지 않는다", "기도하면 정확히 1 늘어난다", "표시한 날이 나중에 사라지지 않는다"도 확인했다. v2 규칙은 2026-12-31에 5절 코드를 서울과 LA 시간대로 다시 실행한 결과다.
- iOS와 Android 실제 기기에서 네 가지 상태의 줄, 회색 고리, 새로고침, 알림 문구를 확인한다.

## 7. 알고 받아들이는 한계

- 기도 기록을 삭제하거나 시간대를 옮기면 연속 일수, 방지권, 표시가 달라질 수 있다. 연속 일수는 지금도 그렇다.
- 출시일보다 늦게 업데이트한 사람은 끊겼던 기록이 이어져 보일 수 있다. 스토어 출시 노트에 적는다.
- 미주 사용자는 버그 수정으로 숫자가 달라진다.
- 이전 버전이 이미 예약한 알림은 옛 문구로 한 번 더 나갈 수 있다.

## 8. 이번에 하지 않는 것

판매와 선물, 수동 복구, 지난 기도 추가, 홈 그리드 표시, 앱 내 공지, 서버 저장.

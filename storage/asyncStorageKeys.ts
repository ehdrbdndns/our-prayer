// 상담 내역 임시 저장
export const ASYNC_TEMP_DRAFT = 'temp_draft';

// key는 lecture_id 혹은 lecture_audio_id입니다.
export const ASYNC_AUDIO_KEY = (key: string) => `audio-${key}`;

// Timer 상태 전환 키 입니다.
export const ASYNC_TIMER_KEY = 'timer';

// 마지막으로 리뷰를 남긴 앱 버전
export const ASYNC_LAST_REVIEWED_VERSION = 'last_reviewed_version';

// 스마트 리뷰 요청 횟수
export const ASYNC_REVIEW_REQUEST_COUNT = 'review_request_count';

// 마지막으로 리뷰를 요청한 시간
export const ASYNC_LAST_REVIEW_REQUEST_TIMESTAMP = 'last_review_request_timestamp';

// 기도 중인지 여부
export const ASYNC_IS_PRAYING = 'is_praying';

// 개인 기도 알림 시간 저장
export const ASYNC_PERSONAL_PRAYER_ALARM_TIME = 'notificationIds';

// 강의 수강 기록 저장
export const ASYNC_LECTURE_HISTORY = 'lecture-history';

// 연속 기도 리마인드 알림 ID (단일)
export const ASYNC_STREAK_REMINDER_NOTIFICATION_ID = 'streak_reminder_notification_id';

// 앱 공지 하루 숨김 키 prefix (appNotice:dismissed:YYYY-MM-DD)
export const ASYNC_APP_NOTICE_DISMISSED_PREFIX = 'appNotice:dismissed:';

// 기도 제목 목록 저장
export const ASYNC_PRAYER_TOPIC_LIST = 'prayer-topic:list';

// 기도 제목 체크 상태 저장 prefix (prayer-topic:checked:YYYY-MM-DD)
export const ASYNC_PRAYER_TOPIC_CHECK_PREFIX = 'prayer-topic:checked:';

// 기도 제목 카테고리 목록 저장
export const ASYNC_PRAYER_TOPIC_CATEGORY_LIST = 'prayer-topic:categories';

// 접어 둔 기도 제목 카테고리 ID 목록 저장
export const ASYNC_PRAYER_TOPIC_FOLDED_LIST = 'prayer-topic:folded';

export type AsyncPrayerEntryPath = '/lectureDetail/[lecture_id]' | '/freePrayer';

export type AsyncIsPrayingType = {
  plan_id: string,
  plan_title: string,
  lecture_id: string,
  lecture_title: string,
  repeatCount: number,
  endTime: number, // new Date().getTime() 형태로 저장
  entryPath?: AsyncPrayerEntryPath,
  prayer_minutes?: number,
  isPlaying?: boolean,
  remainingSeconds?: number,
}

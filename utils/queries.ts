import api from '@/utils/axios';
import { AppInfoType, AppNoticeType, BibleType, HistoryType, LectureResponseType, PlanDetailResponseType, PlanResponseType, PrayerTopicCategoryType, PrayerTopicDailyCheckType, PrayerTopicType, QuestionReplyType, QuestionType, UserType } from '@/utils/dataType';
import { calculateToday } from '@/utils/date';
import { getFoldedPrayerTopicCategoryIds, getPrayerTopicCategoryList, getPrayerTopicCheckMap, getPrayerTopicList } from '@/utils/prayerTopicStorage';
import { useNetInfo } from '@react-native-community/netinfo';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { useEffect } from 'react';
import { Alert } from 'react-native';


export const usePlanListQuery = () => {
  const { isConnected } = useNetInfo();

  return useQuery<PlanResponseType>({
    queryKey: ["plan"],
    queryFn: async () => {
      const accessToken = await SecureStore.getItemAsync("accessToken");
      const refreshToken = await SecureStore.getItemAsync("refreshToken");

      const res = await api.get<PlanResponseType>("/plan", {
        headers: {
          "Authorization": `Bearer ${accessToken}`,
          "RefreshToken": refreshToken
        }
      });

      return res.data;
    },
    select: (data) => {
      const { plans } = data;
      const normalizedPlans = plans.map((plan) => {
        return {
          ...plan,
          is_liked: Boolean(Number(plan.is_liked))
        }
      });
      return { ...data, plans: normalizedPlans };
    },
    placeholderData: {
      currentPlan: null,
      plans: []
    },
    staleTime: 2 * 60 * 60 * 1000, // 2시간
    gcTime: 2 * 60 * 60 * 1000, // 2시간
    enabled: !!isConnected
  });
};

export const usePlanQuery = ({ plan_id }: { plan_id: string }) => {
  const { isConnected } = useNetInfo();

  return useQuery<PlanDetailResponseType>({
    queryKey: ["plan", plan_id],
    queryFn: async () => {
      const accessToken = await SecureStore.getItemAsync("accessToken");
      const refreshToken = await SecureStore.getItemAsync("refreshToken");

      const res = await api.get<PlanDetailResponseType>(`/plan?plan_id=${plan_id}`, {
        headers: {
          "Authorization": `Bearer ${accessToken}`,
          "RefreshToken": refreshToken
        }
      });

      return {
        ...res.data,
        plan: {
          ...res.data.plan,
          is_liked: Boolean(Number(res.data.plan.is_liked))
        }
      };
    },
    staleTime: 2 * 60 * 60 * 1000, // 2시간
    gcTime: 2 * 60 * 60 * 1000, // 2시간
    enabled: !!isConnected
  });
};

export const useLectureQuery = ({ lecture_id }: { lecture_id: string }) => {
  const result = useQuery<LectureResponseType | null>({
    queryKey: ["lecture", lecture_id],
    queryFn: async () => {
      const accessToken = await SecureStore.getItemAsync("accessToken");
      const refreshToken = await SecureStore.getItemAsync("refreshToken");

      const res = await api<LectureResponseType>({
        method: "POST",
        url: "/lecture",
        data: {
          lecture_id
        },
        headers: {
          "Authorization": `Bearer ${accessToken}`,
          "RefreshToken": refreshToken
        },
      });

      const data = {
        ...res.data,
        lecture: {
          ...res.data.lecture,
          time: Number(res.data.lecture.time)
        },
        lectureAudios: res.data.lectureAudios.map((row) => ({
          ...row,
          start_time: Number(row.start_time)
        }))
      }

      return data;
    },
    // enabled: !!isConnected, 다시 네트워크가 연결될 시 다시 요청되는 행위를 막기 위해 주석 처리
  });

  useEffect(() => {
    if (result.isError) {
      Alert.alert('오류', '현재 서버가 응답하지 않습니다. 다시 시도해주세요.');
      router.dismissTo('/plan');
    }
  }, [result.isError]);

  return result;
};

export const useHistoryQuery = (historyRange?: number) => {
  const { isConnected } = useNetInfo();
  return useQuery<HistoryType[]>({
    queryKey: ["history"],
    queryFn: async () => {
      const accessToken = await SecureStore.getItemAsync("accessToken");
      const refreshToken = await SecureStore.getItemAsync("refreshToken");

      const res = await api.get<HistoryType[]>(`/history${historyRange !== undefined ? `?historyRange=${historyRange}` : ''}`, {
        headers: {
          "Authorization": `Bearer ${accessToken}`,
          "RefreshToken": refreshToken
        }
      });

      return res.data;
    },
    placeholderData: [],
    staleTime: 2 * 60 * 60 * 1000, // 2시간
    gcTime: 2 * 60 * 60 * 1000, // 2시간
    enabled: !!isConnected
  });
}

export const useHistoryDetailQuery = (history_id: string) => {
  const { isConnected } = useNetInfo();
  return useQuery<HistoryType>({
    queryKey: ["historyDetail", history_id],
    queryFn: async () => {
      const accessToken = await SecureStore.getItemAsync("accessToken");
      const refreshToken = await SecureStore.getItemAsync("refreshToken");

      const res = await api.get<HistoryType>(
        `/history/detail?prayer_history_id=${history_id}`,
        {
          headers: {
            "Authorization": `Bearer ${accessToken}`,
            "RefreshToken": refreshToken
          }
        });

      return res.data;
    },
    enabled: !!isConnected
  })
}

export const useQuestionDetailQuery = (question_id: string) => {
  return useQuery<QuestionType>({
    queryKey: ["question", question_id],
    queryFn: async () => {
      const accessToken = await SecureStore.getItemAsync("accessToken");
      const refreshToken = await SecureStore.getItemAsync("refreshToken");

      const res = await api.get<QuestionType>(`/question?question_id=${question_id}`, {
        headers: {
          "Authorization": `Bearer ${accessToken}`,
          "RefreshToken": refreshToken
        }
      });
      return res.data;
    },
    staleTime: 2 * 60 * 60 * 1000, // 2시간
    gcTime: 2 * 60 * 60 * 1000, // 2시간
    enabled: !!question_id
  });
}

export const useQuestionQuery = () => {
  return useQuery<QuestionType[]>({
    queryKey: ["question"],
    queryFn: async () => {
      const accessToken = await SecureStore.getItemAsync("accessToken");
      const refreshToken = await SecureStore.getItemAsync("refreshToken");

      const res = await api.get<QuestionType[]>(`/question`, {
        headers: {
          "Authorization": `Bearer ${accessToken}`,
          "RefreshToken": refreshToken
        }
      });
      return res.data;
    },
    placeholderData: [],
    staleTime: 2 * 60 * 60 * 1000, // 2시간
    gcTime: 2 * 60 * 60 * 1000, // 2시간
  });
}

export const usePrayerTopicQuery = () => {
  return useQuery<PrayerTopicType[]>({
    queryKey: ['prayerTopic'],
    queryFn: async () => {
      return await getPrayerTopicList();
    },
    placeholderData: [],
    staleTime: 2 * 60 * 1000, // 2분
    gcTime: 2 * 60 * 1000, // 2분
  });
}

export const usePrayerTopicCategoryQuery = () => {
  return useQuery<PrayerTopicCategoryType[]>({
    queryKey: ['prayerTopicCategory'],
    queryFn: async () => {
      return await getPrayerTopicCategoryList();
    },
    placeholderData: [],
    staleTime: 2 * 60 * 1000, // 2분
    gcTime: 2 * 60 * 1000, // 2분
  });
}

export const usePrayerTopicFoldedQuery = () => {
  return useQuery<string[]>({
    queryKey: ['prayerTopicFolded'],
    queryFn: async () => {
      return await getFoldedPrayerTopicCategoryIds();
    },
    placeholderData: [],
    staleTime: 2 * 60 * 1000, // 2분
    gcTime: 2 * 60 * 1000, // 2분
  });
}

export const usePrayerTopicCheckQuery = (dateKey: string = calculateToday()) => {
  return useQuery<PrayerTopicDailyCheckType>({
    queryKey: ['prayerTopicCheck', dateKey],
    queryFn: async () => {
      return await getPrayerTopicCheckMap(dateKey);
    },
    placeholderData: {},
    staleTime: 30 * 1000, // 30초
    gcTime: 30 * 1000, // 30초
  });
}

export const useBibleQuery = () => {
  const { isConnected } = useNetInfo();
  return useQuery<BibleType>({
    queryKey: ["bible"],
    queryFn: async () => {
      const accessToken = await SecureStore.getItemAsync("accessToken");
      const refreshToken = await SecureStore.getItemAsync("refreshToken");

      const res = await api.get<BibleType>("/bible", {
        headers: {
          "Authorization": `Bearer ${accessToken}`,
          "RefreshToken": refreshToken
        }
      });

      return res.data;
    },
    placeholderData: {
      title: "마가복음 11:24",
      content: "그러므로 내가 너희에게 말하노니 무엇이든지 기도하고 구하는 것은 받은 줄로 믿으라 그리하면 너희에게 그대로 되리라"
    },
    staleTime: 2 * 60 * 60 * 1000, // 2시간
    gcTime: 2 * 60 * 60 * 1000, // 2시간,
    enabled: !!isConnected
  });
}

export const useUserQuery = ({
  onSuccess
}: {
  onSuccess: (isAlarm: boolean) => void
}) => {
  const { isConnected } = useNetInfo();
  return useQuery<UserType>({
    queryKey: ["user"],
    queryFn: async () => {
      const accessToken = await SecureStore.getItemAsync("accessToken");
      const refreshToken = await SecureStore.getItemAsync("refreshToken");

      const res = await api.get<UserType>(`/user`, {
        headers: {
          "Authorization": `Bearer ${accessToken}`,
          "RefreshToken": refreshToken
        }
      });

      onSuccess(Boolean(res.data.alarm));

      return res.data;
    },
    staleTime: 2 * 60 * 60 * 1000, // 2시간
    gcTime: 2 * 60 * 60 * 1000, // 2시간,
    enabled: !!isConnected
  });
}

export const useReplyQuery = (question_id: string) => {
  return useQuery<QuestionReplyType[]>({
    queryKey: ["reply", question_id],
    queryFn: async () => {
      const accessToken = await SecureStore.getItemAsync("accessToken");
      const refreshToken = await SecureStore.getItemAsync("refreshToken");

      const res = await api.get<QuestionReplyType[]>(`/question/reply?question_id=${question_id}`, {
        headers: {
          "Authorization": `Bearer ${accessToken}`,
          "RefreshToken": refreshToken
        }
      });
      return res.data;
    },
    placeholderData: [],
    staleTime: 60 * 60 * 1000, // 1시간
    gcTime: 60 * 60 * 1000, // 1시간
    enabled: !!question_id
  });
}

export const useAppInfoQuery = () => {
  return useQuery<AppInfoType>({
    queryKey: ["appInfo"],
    queryFn: async () => {
      const accessToken = await SecureStore.getItemAsync("accessToken");
      const refreshToken = await SecureStore.getItemAsync("refreshToken");

      const res = await api.get<AppInfoType>(`/appInfo`, {
        headers: {
          "Authorization": `Bearer ${accessToken}`,
          "RefreshToken": refreshToken
        }
      });
      return res.data;
    },
    staleTime: 24 * 60 * 60 * 1000, // 24시간
    gcTime: 24 * 60 * 60 * 1000, // 24시간
  });
}

export const useAppNoticeQuery = () => {
  return useQuery<AppNoticeType[]>({
    queryKey: ["appNotice"],
    queryFn: async () => {
      const res = await api.get<AppNoticeType[]>(`/appNotice`);
      return res.data;
    },
    retry: false,
    refetchOnMount: false,
    refetchOnReconnect: false,
    refetchOnWindowFocus: false,
    staleTime: 3 * 60 * 1000, // 3분
    gcTime: 3 * 60 * 1000, // 3분
  });
}

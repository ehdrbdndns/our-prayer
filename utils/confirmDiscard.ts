import { Alert } from 'react-native';

// 저장하지 않은 내용이 있을 때 정말 나갈지 묻는다.
export const confirmDiscard = (onDiscard: () => void) => {
  Alert.alert('저장하지 않고 나갈까요?', '바꾼 내용이 사라져요.', [
    { text: '계속 쓰기', style: 'cancel' },
    { text: '나가기', style: 'destructive', onPress: onDiscard },
  ]);
}

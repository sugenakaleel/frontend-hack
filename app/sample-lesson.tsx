import { Redirect } from 'expo-router';
import { Platform } from 'react-native';
import { FreeLesson } from '@/features/learning/StandaloneLearning';

export default function SampleLesson() {
  return Platform.OS === 'web' ? <FreeLesson /> : <Redirect href="/" />;
}

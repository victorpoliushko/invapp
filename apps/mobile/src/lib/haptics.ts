import { Platform } from "react-native";
import * as Haptics from "expo-haptics";

// Fire-and-forget; haptics are a nicety and must never break an action.
const native = Platform.OS === "ios" || Platform.OS === "android";

export const haptics = {
  select: () => native && Haptics.selectionAsync().catch(() => {}),
  success: () => native && Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}),
  error: () => native && Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {}),
  warning: () => native && Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {}),
};

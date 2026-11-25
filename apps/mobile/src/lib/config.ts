import Constants from "expo-constants";
import { Platform } from "react-native";

function devHost(): string {
  if (Platform.OS === "web" && typeof window !== "undefined") return window.location.hostname;
  return Constants.expoConfig?.hostUri?.split(":")[0] ?? "localhost";
}

export const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL ?? `http://${devHost()}:3000/api`;
export const WEB_URL = process.env.EXPO_PUBLIC_WEB_URL ?? `http://${devHost()}:5173`;

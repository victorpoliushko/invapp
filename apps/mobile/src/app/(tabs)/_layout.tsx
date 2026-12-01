import { NativeTabs } from "expo-router/native-tabs";
import { colors } from "../../theme";

// System tab bar (UITabBar on iOS, Material bottom navigation on Android).
export default function TabsLayout() {
  return (
    <NativeTabs
      tintColor={colors.primary}
      iconColor={{ default: colors.textSecondary, selected: colors.primary }}
      backgroundColor={colors.subtle}
      labelStyle={{ default: { color: colors.textSecondary }, selected: { color: colors.primary } }}
      indicatorColor={colors.elevated}
    >
      <NativeTabs.Trigger name="index" contentStyle={{ backgroundColor: colors.screen }}>
        <NativeTabs.Trigger.Label>Main</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: "house", selected: "house.fill" }} md="home" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="portfolios" contentStyle={{ backgroundColor: colors.screen }}>
        <NativeTabs.Trigger.Label>Portfolios</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: "briefcase", selected: "briefcase.fill" }} md="work" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="settings" contentStyle={{ backgroundColor: colors.screen }}>
        <NativeTabs.Trigger.Label>Settings</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: "gearshape", selected: "gearshape.fill" }} md="settings" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}

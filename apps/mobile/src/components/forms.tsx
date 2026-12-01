import { ReactNode, useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import DateTimePicker, { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Button, ErrorText, Field, Label } from "./ui";
import { fromDay, shortDate, toDay } from "../lib/format";
import { haptics } from "../lib/haptics";
import { colors, font, radius, space, weight } from "../theme";

type IconName = keyof typeof Ionicons.glyphMap;

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.backdrop} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + space.md }]}>
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle} numberOfLines={1}>{title}</Text>
            <IconButton icon="close" label="Close" onPress={onClose} />
          </View>
          <ScrollView contentContainerStyle={styles.sheetBody} keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export function IconButton({
  icon,
  label,
  onPress,
  color = colors.textSecondary,
  size = 20,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  color?: string;
  size?: number;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
    >
      <Ionicons name={icon} size={size} color={color} />
    </Pressable>
  );
}

export function NumberField(props: {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  hint?: string;
  placeholder?: string;
  integer?: boolean;
}) {
  const { integer, ...rest } = props;
  return <Field keyboardType={integer ? "number-pad" : "decimal-pad"} placeholder={props.placeholder ?? "e.g. 10"} {...rest} />;
}

export function OptionPicker<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T | "";
  onChange: (v: T) => void;
}) {
  return (
    <View style={styles.field}>
      <Label>{label}</Label>
      <View style={styles.options}>
        {options.map((o) => {
          const on = o.value === value;
          return (
            <Pressable
              key={o.value}
              onPress={() => {
              if (!on) haptics.select();
              onChange(o.value);
            }}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              style={[styles.option, on && styles.optionOn]}
            >
              <Text style={[styles.optionText, on && styles.optionTextOn]}>{o.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function DateField({
  label,
  value,
  onChange,
  minimumDate,
}: {
  label: string;
  value: string;
  onChange: (day: string) => void;
  minimumDate?: Date;
}) {
  const [open, setOpen] = useState(false);
  const date = value ? fromDay(value) : new Date();

  const show = () => {
    if (Platform.OS === "android") {
      DateTimePickerAndroid.open({
        value: date,
        mode: "date",
        minimumDate,
        onValueChange: (_e, picked) => onChange(toDay(picked)),
      });
    } else {
      setOpen((o) => !o);
    }
  };

  return (
    <View style={styles.field}>
      <Label>{label}</Label>
      <Pressable onPress={show} style={styles.dateInput} accessibilityRole="button" accessibilityLabel={label}>
        <Text style={value ? styles.dateText : styles.datePlaceholder}>{value ? shortDate(fromDay(value)) : "Select date"}</Text>
        <Ionicons name="calendar-outline" size={18} color={colors.textSecondary} />
      </Pressable>
      {open && Platform.OS === "ios" ? (
        <DateTimePicker
          value={date}
          mode="date"
          display="inline"
          themeVariant="dark"
          minimumDate={minimumDate}
          onValueChange={(_e, picked) => {
            onChange(toDay(picked));
            setOpen(false);
          }}
        />
      ) : null}
    </View>
  );
}

export function FormActions({
  submitTitle = "Save",
  onSubmit,
  canSubmit,
  submitting,
  error,
  extra,
}: {
  submitTitle?: string;
  onSubmit: () => void;
  canSubmit: boolean;
  submitting: boolean;
  error: string | null;
  extra?: ReactNode;
}) {
  return (
    <View style={styles.actions}>
      {error ? <ErrorText>{error}</ErrorText> : null}
      <Button title={submitTitle} onPress={onSubmit} disabled={!canSubmit} loading={submitting} />
      {extra}
    </View>
  );
}

export function useSubmit(onDone: () => void, failure = "Couldn't save. Please try again.") {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = async (action: () => Promise<unknown>) => {
    setSubmitting(true);
    setError(null);
    try {
      await action();
      haptics.success();
      onDone();
    } catch (err) {
      haptics.error();
      const message = err instanceof Error && err.message && !err.message.includes(" failed") ? err.message : failure;
      setError(message);
      setSubmitting(false);
    }
  };
  return { submitting, error, run };
}

export function confirm(title: string, message: string, action: string, destructive = true): Promise<boolean> {
  if (Platform.OS === "web") return Promise.resolve(globalThis.confirm?.(`${title}\n\n${message}`) ?? false);
  if (destructive) haptics.warning();
  return new Promise((resolve) =>
    Alert.alert(title, message, [
      { text: "Cancel", style: "cancel", onPress: () => resolve(false) },
      { text: action, style: destructive ? "destructive" : "default", onPress: () => resolve(true) },
    ]),
  );
}

export function showError(message: string) {
  if (Platform.OS === "web") globalThis.alert?.(message);
  else {
    haptics.error();
    Alert.alert("Something went wrong", message);
  }
}

export function Chips<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => {
              if (!on) haptics.select();
              onChange(o.value);
            }}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            style={[styles.chip, on && styles.chipOn]}
          >
            <Text style={[styles.chipText, on && styles.chipTextOn]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <View style={styles.segmented}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => {
              if (!on) haptics.select();
              onChange(o.value);
            }}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            style={[styles.segment, on && styles.segmentOn]}
          >
            <Text style={[styles.segmentText, on && styles.segmentTextOn]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export const formStyles = StyleSheet.create({
  text: { color: colors.textSecondary, fontSize: font.body, lineHeight: 20 },
  warning: { color: colors.danger, fontSize: font.body, lineHeight: 20 },
});

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.6)" },
  sheet: {
    maxHeight: "90%",
    backgroundColor: colors.subtle,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    borderColor: colors.border,
    borderWidth: 1,
  },
  sheetHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: space.md,
    paddingTop: space.md,
    gap: space.sm,
  },
  sheetTitle: { flex: 1, color: colors.text, fontSize: font.headingSmall, fontWeight: weight.bold },
  sheetBody: { padding: space.md, gap: space.md },
  iconButton: { padding: 4 },
  pressed: { opacity: 0.6 },
  field: { gap: 6 },
  options: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  option: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.screen,
  },
  optionOn: { borderColor: colors.primary, backgroundColor: colors.elevated },
  optionText: { color: colors.textSecondary, fontSize: font.body },
  optionTextOn: { color: colors.text, fontWeight: weight.semiBold },
  dateInput: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: colors.screen,
    borderColor: colors.borderStrong,
    borderWidth: 1,
    borderRadius: radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  dateText: { color: colors.text, fontSize: font.title },
  datePlaceholder: { color: colors.textTertiary, fontSize: font.title },
  actions: { gap: space.sm, marginTop: space.sm },
  chips: { gap: space.sm, paddingVertical: 2 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.subtle,
  },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { color: colors.textSecondary, fontSize: font.body, fontWeight: weight.medium },
  chipTextOn: { color: colors.text, fontWeight: weight.semiBold },
  segmented: { flexDirection: "row", gap: 4 },
  segment: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.border },
  segmentOn: { backgroundColor: colors.elevated, borderColor: colors.borderStrong },
  segmentText: { color: colors.textSecondary, fontSize: font.label, fontWeight: weight.semiBold },
  segmentTextOn: { color: colors.text },
});

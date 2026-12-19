import { useState } from 'react';
import { Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';

import { Button } from '@/components/button';
import { formatLongDate, parseDateKey, toDateKey } from '@/lib/date';
import { useTheme } from '@/theme';

interface ScheduleDateFieldProps {
  value: string | null;
  onChange: (value: string | null) => void;
  disabled?: boolean;
}

export function ScheduleDateField({ value, onChange, disabled = false }: ScheduleDateFieldProps) {
  const theme = useTheme();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pendingDate, setPendingDate] = useState<Date>(() => parseDateKey(value ?? '') ?? new Date());

  const selectedDate = parseDateKey(value ?? '');
  const pickerValue = selectedDate ?? new Date();

  const openPicker = () => {
    setPendingDate(pickerValue);
    setPickerOpen(true);
  };

  const closePicker = () => setPickerOpen(false);

  const commitDate = (date: Date) => {
    onChange(toDateKey(date));
    closePicker();
  };

  const handleAndroidChange = (event: DateTimePickerEvent, date?: Date) => {
    if (event.type === 'set' && date) {
      commitDate(date);
      return;
    }
    if (event.type === 'dismissed') {
      closePicker();
    }
  };

  return (
    <View style={styles.field}>
      <Text style={[theme.typography.label, { color: theme.colors.text }]}>Schedule date</Text>
      <Pressable
        accessibilityLabel={selectedDate ? `Schedule date ${formatLongDate(selectedDate)}` : 'Choose schedule date'}
        accessibilityRole="button"
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={openPicker}
        testID="schedule-date-button"
        style={({ pressed }) => [
          styles.dateButton,
          {
            backgroundColor: theme.colors.surface,
            borderColor: theme.colors.border,
            borderRadius: theme.radius.md,
            borderCurve: 'continuous',
            opacity: pressed || disabled ? 0.6 : 1,
            paddingHorizontal: theme.spacing.md,
          },
        ]}>
        <Text style={[theme.typography.body, { color: selectedDate ? theme.colors.text : theme.colors.textSecondary }]}>
          {selectedDate ? formatLongDate(selectedDate) : 'Not scheduled'}
        </Text>
      </Pressable>
      <Text style={[theme.typography.caption, { color: theme.colors.textSecondary }]}>
        Optional · plans this task for one local day.
      </Text>

      {value ? (
        <Button
          accessibilityLabel="Clear schedule date"
          disabled={disabled}
          onPress={() => onChange(null)}
          testID="clear-schedule-date-button"
          title="Clear schedule date"
          variant="secondary"
        />
      ) : null}

      {pickerOpen && Platform.OS === 'android' ? (
        <DateTimePicker
          display="default"
          mode="date"
          onChange={handleAndroidChange}
          testID="schedule-date-picker"
          value={pickerValue}
        />
      ) : null}

      {pickerOpen && Platform.OS === 'ios' ? (
        <Modal animationType="slide" onRequestClose={closePicker} visible>
          <View
            style={[
              styles.iosPickerContainer,
              { backgroundColor: theme.colors.background, padding: theme.spacing.lg },
            ]}>
            <Text style={[theme.typography.heading, { color: theme.colors.text }]}>
              Schedule date
            </Text>
            <DateTimePicker
              display="spinner"
              mode="date"
              onValueChange={(_event, date) => setPendingDate(date)}
              testID="schedule-date-picker"
              value={pendingDate}
            />
            <View style={styles.iosPickerActions}>
              <Button
                accessibilityLabel="Cancel schedule date"
                onPress={closePicker}
                testID="cancel-schedule-date-button"
                title="Cancel"
                variant="secondary"
              />
              <Button
                accessibilityLabel="Done schedule date"
                onPress={() => commitDate(pendingDate)}
                testID="done-schedule-date-button"
                title="Done"
              />
            </View>
          </View>
        </Modal>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    gap: 8,
  },
  dateButton: {
    alignItems: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    justifyContent: 'center',
    minHeight: 48,
  },
  iosPickerContainer: {
    flex: 1,
    gap: 16,
    justifyContent: 'center',
  },
  iosPickerActions: {
    flexDirection: 'row',
    gap: 12,
    justifyContent: 'flex-end',
  },
});

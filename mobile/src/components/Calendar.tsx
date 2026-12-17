import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';
import type { DayMarker } from '@/lib/cycle';
import { monthGrid, monthTitle, parts, todayKey } from '@/lib/dates';
import { colors, fonts, radius, space } from '@/lib/theme';
import { AppText, haptic, IconButton } from './ui';

const WEEK_HEADER = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

type MonthCalendarProps = {
  markers?: Map<string, DayMarker>;
  selectedStart?: string | null;
  selectedEnd?: string | null;
  onSelect?: (dateKey: string) => void;
  maxDate?: string;
  initialMonth?: string;
};

export function MonthCalendar({ markers, selectedStart, selectedEnd, onSelect, maxDate, initialMonth }: MonthCalendarProps) {
  const today = todayKey();
  const start = parts(initialMonth ?? selectedStart ?? today);
  const [view, setView] = useState({ year: start.year, month: start.month });

  const shift = (delta: number) =>
    setView(({ year, month }) => {
      const next = new Date(Date.UTC(year, month + delta, 1));
      return { year: next.getUTCFullYear(), month: next.getUTCMonth() };
    });

  const isSelected = (key: string) => Boolean(selectedStart && (key === selectedStart || (selectedEnd && key >= selectedStart && key <= selectedEnd)));
  const [monthName, year] = monthTitle(view.year, view.month).split(' ');

  return (
    <View>
      <View style={styles.monthHeader}>
        <AppText variant="title" italic>{monthName} <AppText variant="title" color={colors.muted}>{year}</AppText></AppText>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <IconButton icon="chevron-back" label="Previous month" onPress={() => shift(-1)} size={34} />
          <IconButton icon="chevron-forward" label="Next month" onPress={() => shift(1)} size={34} />
        </View>
      </View>
      <Animated.View key={`${view.year}-${view.month}`} entering={FadeIn.duration(260)} style={styles.grid}>
        {WEEK_HEADER.map((label, index) => (
          <Text key={index} style={styles.weekLabel}>{label}</Text>
        ))}
        {monthGrid(view.year, view.month).map((key, index) => {
          if (!key) return <View key={`pad-${index}`} style={styles.cell} />;
          const marker = markers?.get(key);
          const selected = isSelected(key);
          const disabled = Boolean(onSelect && maxDate && key > maxDate);
          const isToday = key === today;
          return (
            <Pressable
              key={key}
              disabled={disabled || !onSelect}
              onPress={() => {
                haptic();
                onSelect?.(key);
              }}
              accessibilityLabel={key}
              style={styles.cell}
            >
              <View
                style={[
                  styles.day,
                  marker === 'period' && { backgroundColor: colors.primarySoft },
                  marker === 'predicted' && styles.predicted,
                  marker === 'fertile' && { backgroundColor: colors.mintSoft },
                  isToday && styles.today,
                ]}
              >
                {selected ? <Animated.View entering={ZoomIn.duration(200)} style={[StyleSheet.absoluteFill, styles.selected]} /> : null}
                <Text
                  style={[
                    styles.dayText,
                    marker === 'period' && { color: colors.primaryDeep, fontFamily: fonts.bold },
                    marker === 'fertile' && { color: colors.mint },
                    selected && { color: colors.background },
                    disabled && { color: 'rgba(43,34,48,0.18)' },
                  ]}
                >
                  {parts(key).day}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </Animated.View>
      {markers ? (
        <View style={styles.legend}>
          <Legend style={{ backgroundColor: colors.primarySoft }} label="Period" />
          <Legend style={styles.predicted} label="Predicted" />
          <Legend style={{ backgroundColor: colors.mintSoft }} label="Fertile" />
        </View>
      ) : null}
    </View>
  );
}

function Legend({ style, label }: { style: object; label: string }) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.legendDot, style]} />
      <AppText variant="caption">{label}</AppText>
    </View>
  );
}

const CELL = `${100 / 7}%` as const;

const styles = StyleSheet.create({
  monthHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: space.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  weekLabel: { width: CELL, textAlign: 'center', fontFamily: fonts.semi, fontSize: 11, color: colors.muted, paddingVertical: 6, letterSpacing: 1 },
  cell: { width: CELL, aspectRatio: 1, padding: 3 },
  day: { flex: 1, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  predicted: { borderWidth: 1, borderStyle: 'dashed', borderColor: colors.primary },
  today: { borderWidth: 1, borderColor: colors.ink },
  selected: { backgroundColor: colors.ink, borderRadius: radius.pill },
  dayText: { fontFamily: fonts.medium, fontSize: 14.5, color: colors.ink },
  legend: { flexDirection: 'row', justifyContent: 'center', gap: space.xl, marginTop: space.md },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendDot: { width: 12, height: 12, borderRadius: 6 },
});

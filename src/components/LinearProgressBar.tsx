import { StyleSheet, Text, View } from 'react-native';

import { colors } from '../theme/colors';

type LinearProgressBarProps = {
  used: number;
  total: number;
  label: string;
  valueSuffix?: string;
};

const formatValue = (value: number): string =>
  new Intl.NumberFormat('en-US').format(value);

export function LinearProgressBar({
  used,
  total,
  label,
  valueSuffix,
}: LinearProgressBarProps) {
  const safeUsed = Number.isFinite(used) ? Math.max(0, used) : 0;
  const safeTotal = Number.isFinite(total) && total > 0 ? total : 0;
  const progress = safeTotal > 0 ? Math.min(safeUsed / safeTotal, 1) : 0;
  const suffix = valueSuffix ? ` ${valueSuffix}` : '';

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.label}>{label}</Text>
        <Text style={styles.value}>
          {formatValue(safeUsed)} / {formatValue(safeTotal)}
          {suffix}
        </Text>
      </View>
      <View
        style={styles.track}
        accessible
        accessibilityLabel={`${label}: ${formatValue(safeUsed)} of ${formatValue(safeTotal)}${suffix}`}
      >
        <View style={[styles.fill, { width: `${progress * 100}%` }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 6,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  label: {
    fontSize: 12,
    fontWeight: '500',
    color: colors.textSecondary,
  },
  value: {
    fontSize: 12,
    fontFamily: 'monospace',
    fontWeight: '600',
    color: colors.textPrimary,
  },
  track: {
    width: '100%',
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.border,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 4,
    backgroundColor: colors.purple,
  },
});

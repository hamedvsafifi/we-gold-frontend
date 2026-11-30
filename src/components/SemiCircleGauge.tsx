import { StyleSheet, Text, View } from 'react-native';
import { Path, Svg } from 'react-native-svg';

import { colors } from '../theme/colors';

const VIEW_WIDTH = 144;
const VIEW_HEIGHT = 82;
const ARC_PATH = 'M 14 70 A 58 58 0 0 1 130 70';
const ARC_LENGTH = Math.PI * 58;
const STROKE_WIDTH = 12;

type SemiCircleGaugeProps = {
  used: number;
  total: number;
  label: string;
  unit?: string;
  width?: number;
  valueFormatter?: (value: number) => string;
};

const defaultFormatter = (value: number): string =>
  new Intl.NumberFormat('en-US').format(value);

export function SemiCircleGauge({
  used,
  total,
  label,
  unit,
  width = 150,
  valueFormatter = defaultFormatter,
}: SemiCircleGaugeProps) {
  const safeUsed = Number.isFinite(used) ? Math.max(0, used) : 0;
  const safeTotal = Number.isFinite(total) && total > 0 ? total : 0;
  const progress = safeTotal > 0 ? Math.min(safeUsed / safeTotal, 1) : 0;
  const height = (width * VIEW_HEIGHT) / VIEW_WIDTH;
  const suffix = unit ? ` ${unit}` : '';
  const displayValue = `${valueFormatter(safeUsed)} / ${valueFormatter(safeTotal)}${suffix}`;
  const upperLabel = label.toUpperCase();

  return (
    <View
      style={styles.container}
      accessible
      accessibilityLabel={`${upperLabel}: ${displayValue}`}
    >
      <View style={[styles.arcContainer, { width, height }]}>
        <Svg
          width={width}
          height={height}
          viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}
          style={styles.svg}
        >
          <Path
            d={ARC_PATH}
            fill="none"
            stroke={colors.border}
            strokeWidth={STROKE_WIDTH}
            strokeLinecap="round"
          />
          <Path
            d={ARC_PATH}
            fill="none"
            stroke={colors.purple}
            strokeWidth={STROKE_WIDTH}
            strokeLinecap="round"
            strokeDasharray={ARC_LENGTH}
            strokeDashoffset={ARC_LENGTH * (1 - progress)}
          />
        </Svg>
        <View style={styles.valueOverlay}>
          <Text style={styles.value} numberOfLines={1}>
            {displayValue}
          </Text>
        </View>
      </View>
      <Text style={styles.label}>{upperLabel}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    flexShrink: 1,
  },
  arcContainer: {
    position: 'relative',
  },
  svg: {
    overflow: 'visible',
  },
  valueOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 4,
    alignItems: 'center',
    paddingHorizontal: 6,
  },
  value: {
    fontSize: 12,
    fontFamily: 'monospace',
    fontWeight: '700',
    letterSpacing: -0.3,
    color: colors.textPrimary,
  },
  label: {
    marginTop: 6,
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    color: colors.textSecondary,
  },
});

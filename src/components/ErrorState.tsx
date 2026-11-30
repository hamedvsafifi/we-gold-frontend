import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { ApiError } from '../services/api';
import { colors } from '../theme/colors';

interface ErrorStateProps {
  error: unknown;
  onRetry?: () => void;
  title?: string;
}

export function ErrorState({
  error,
  onRetry,
  title = 'Something went wrong',
}: ErrorStateProps) {
  const [showDebug, setShowDebug] = useState(false);

  const message =
    error instanceof Error
      ? error.message
      : typeof error === 'string' && error.trim()
        ? error
        : 'An unexpected error occurred.';

  const isApiError = error instanceof ApiError;
  const hasDebugInfo =
    __DEV__ &&
    (isApiError || (error instanceof Error && Boolean(error.stack)));

  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.message}>{message}</Text>

        <View style={styles.actions}>
          {onRetry ? (
            <Pressable style={styles.retryButton} onPress={onRetry}>
              <Text style={styles.retryButtonText}>Retry</Text>
            </Pressable>
          ) : null}

          {hasDebugInfo ? (
            <Pressable
              style={styles.debugToggle}
              onPress={() => setShowDebug((prev) => !prev)}
            >
              <Text style={styles.debugToggleText}>
                {showDebug ? 'Hide Debug Details' : 'Show Debug Details'}
              </Text>
            </Pressable>
          ) : null}
        </View>

        {__DEV__ && showDebug ? (
          <ScrollView style={styles.debugBox} nestedScrollEnabled>
            {isApiError ? (
              <>
                <Text style={styles.debugLabel}>Endpoint URL</Text>
                <Text style={styles.debugValue} selectable>
                  {error.url || 'N/A'}
                </Text>

                <Text style={styles.debugLabel}>HTTP Status</Text>
                <Text style={styles.debugValue} selectable>
                  {String(error.status)}
                </Text>

                <Text style={styles.debugLabel}>Raw Response</Text>
                <Text style={styles.debugValue} selectable>
                  {error.rawBody || '(empty)'}
                </Text>
              </>
            ) : error instanceof Error && error.stack ? (
              <>
                <Text style={styles.debugLabel}>Stack Trace</Text>
                <Text style={styles.debugValue} selectable>
                  {error.stack}
                </Text>
              </>
            ) : null}
          </ScrollView>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    backgroundColor: colors.bg,
  },
  card: {
    width: '100%',
    maxWidth: 460,
    backgroundColor: '#171520',
    borderWidth: 1,
    borderColor: '#262335',
    borderRadius: 16,
    padding: 20,
    gap: 12,
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  message: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.textSecondary,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 4,
  },
  retryButton: {
    backgroundColor: '#8B5CF6',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
  },
  retryButtonText: {
    color: '#F5F3FF',
    fontSize: 14,
    fontWeight: '600',
  },
  debugToggle: {
    backgroundColor: '#1E1B2B',
    borderWidth: 1,
    borderColor: '#262335',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
  },
  debugToggleText: {
    color: colors.textSecondary,
    fontSize: 13,
    fontWeight: '500',
  },
  debugBox: {
    maxHeight: 220,
    backgroundColor: '#0E0D13',
    borderWidth: 1,
    borderColor: '#262335',
    borderRadius: 10,
    padding: 12,
    marginTop: 4,
  },
  debugLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.purpleLight,
    textTransform: 'uppercase',
    marginTop: 6,
    marginBottom: 2,
  },
  debugValue: {
    fontSize: 12,
    color: colors.textSecondary,
    fontFamily: 'monospace',
  },
});

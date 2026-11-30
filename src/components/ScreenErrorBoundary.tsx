import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { colors } from '../theme/colors';

interface ScreenErrorBoundaryProps {
  children: React.ReactNode;
}

interface ScreenErrorBoundaryState {
  error: Error | null;
}

export class ScreenErrorBoundary extends React.Component<
  ScreenErrorBoundaryProps,
  ScreenErrorBoundaryState
> {
  constructor(props: ScreenErrorBoundaryProps) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error: Error): ScreenErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo): void {
    if (__DEV__) {
      console.error('[ScreenErrorBoundary]', error, errorInfo.componentStack);
    }
  }

  private handleReload = () => {
    this.setState({ error: null });
  };

  render() {
    const { error } = this.state;
    if (!error) {
      return this.props.children;
    }

    return (
      <View style={styles.container}>
        <View style={styles.card}>
          <Text style={styles.title}>Screen Crashed</Text>
          <Text style={styles.message}>{error.message || 'Unknown render error'}</Text>

          {__DEV__ && error.stack ? (
            <ScrollView style={styles.stackBox} nestedScrollEnabled>
              <Text style={styles.stackText} selectable>
                {error.stack}
              </Text>
            </ScrollView>
          ) : null}

          <Pressable style={styles.reloadButton} onPress={this.handleReload}>
            <Text style={styles.reloadButtonText}>Reload Screen</Text>
          </Pressable>
        </View>
      </View>
    );
  }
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
    fontSize: 18,
    fontWeight: '700',
    color: '#F5F3FF',
  },
  message: {
    fontSize: 14,
    lineHeight: 20,
    color: '#9E98B3',
  },
  stackBox: {
    maxHeight: 200,
    backgroundColor: '#0E0D13',
    borderWidth: 1,
    borderColor: '#262335',
    borderRadius: 10,
    padding: 12,
  },
  stackText: {
    fontSize: 11,
    color: '#9E98B3',
    fontFamily: 'monospace',
  },
  reloadButton: {
    alignSelf: 'flex-start',
    backgroundColor: '#8B5CF6',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    marginTop: 4,
  },
  reloadButtonText: {
    color: '#F5F3FF',
    fontSize: 14,
    fontWeight: '600',
  },
});

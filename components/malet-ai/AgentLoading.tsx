import TextMalet from '@/components/TextMalet/TextMalet';
import { memo, useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';

const DOT_DELAY = 140;
const DOT_DURATION = 320;

/** Tres puntos animados tipo ChatGPT para el estado "pensando". */
export const ThinkingDots = memo(function ThinkingDots({
  label,
}: {
  label: string;
}) {
  const values = useRef(
    [0, 1, 2].map(() => new Animated.Value(0.3))
  ).current;

  useEffect(() => {
    const loops = values.map((value, index) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(index * DOT_DELAY),
          Animated.timing(value, {
            toValue: 1,
            duration: DOT_DURATION,
            easing: Easing.out(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(value, {
            toValue: 0.3,
            duration: DOT_DURATION,
            easing: Easing.in(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.delay((values.length - 1 - index) * DOT_DELAY),
        ])
      )
    );

    loops.forEach((loop) => loop.start());
    return () => loops.forEach((loop) => loop.stop());
  }, [values]);

  return (
    <View
      style={styles.thinkingRow}
      accessibilityRole="text"
      accessibilityLabel={label}
    >
      <View style={styles.dots}>
        {values.map((value, index) => (
          <Animated.View
            key={index}
            style={[
              styles.dot,
              {
                opacity: value,
                transform: [
                  {
                    scale: value.interpolate({
                      inputRange: [0.3, 1],
                      outputRange: [0.8, 1],
                    }),
                  },
                ],
              },
            ]}
          />
        ))}
      </View>
      <TextMalet style={styles.thinkingLabel}>{label}</TextMalet>
    </View>
  );
});

/** Cursor parpadeante al final del texto que llega por streaming. */
export const StreamingCaret = memo(function StreamingCaret() {
  const opacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 0,
          duration: 480,
          easing: Easing.linear,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 1,
          duration: 480,
          easing: Easing.linear,
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);

  return <Animated.View style={[styles.caret, { opacity }]} />;
});

const styles = StyleSheet.create({
  thinkingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
  },
  dots: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 14,
  },
  dot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: '#8b5cf6',
  },
  thinkingLabel: {
    color: '#71717a',
    fontSize: 12,
    fontWeight: '500',
  },
  caret: {
    width: 7,
    height: 15,
    marginTop: 2,
    borderRadius: 2,
    backgroundColor: '#8b5cf6',
  },
});

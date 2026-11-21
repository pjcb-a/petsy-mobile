import type { PropsWithChildren } from "react";
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from "react-native";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from "react-native-reanimated";

type MotionPressableProps = PropsWithChildren<Omit<PressableProps, "style"> & {
  style?: StyleProp<ViewStyle>;
  pressedScale?: number;
}>;

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export function MotionPressable({ children, disabled, onPressIn, onPressOut, pressedScale = 0.97, style, ...props }: MotionPressableProps) {
  const scale = useSharedValue(1);
  const reduceMotion = useReducedMotion();
  const animatedStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));

  return <AnimatedPressable
    {...props}
    disabled={disabled}
    onPressIn={(event) => {
      if (!disabled) scale.set(reduceMotion ? 1 : withTiming(pressedScale, { duration: 100 }));
      onPressIn?.(event);
    }}
    onPressOut={(event) => {
      scale.set(reduceMotion ? 1 : withSpring(1, { damping: 18, stiffness: 300 }));
      onPressOut?.(event);
    }}
    style={[style, animatedStyle]}
  >{children}</AnimatedPressable>;
}

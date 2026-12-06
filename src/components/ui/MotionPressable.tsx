import type { PropsWithChildren } from "react";
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from "react-native";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from "react-native-reanimated";

type MotionPressableProps = PropsWithChildren<Omit<PressableProps, "style"> & {
  style?: StyleProp<ViewStyle>;
  pressedScale?: number;
  hoverScale?: number;
}>;

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export function MotionPressable({ children, disabled, onPressIn, onPressOut, onHoverIn, onHoverOut, pressedScale = 0.97, hoverScale = 1, style, ...props }: MotionPressableProps) {
  const scale = useSharedValue(1);
  const hovered = useSharedValue(false);
  const pressing = useSharedValue(false);
  const reduceMotion = useReducedMotion();
  const animatedStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));

  return <AnimatedPressable
    {...props}
    disabled={disabled}
    onPressIn={(event) => {
      pressing.set(true);
      if (!disabled) scale.set(reduceMotion ? 1 : withTiming(pressedScale, { duration: 100 }));
      onPressIn?.(event);
    }}
    onPressOut={(event) => {
      pressing.set(false);
      scale.set(reduceMotion ? 1 : withSpring(hovered.get() ? hoverScale : 1, { damping: 18, stiffness: 300 }));
      onPressOut?.(event);
    }}
    onHoverIn={(event) => {
      hovered.set(true);
      if (!disabled && !pressing.get() && hoverScale !== 1) scale.set(reduceMotion ? 1 : withTiming(hoverScale, { duration: 180 }));
      onHoverIn?.(event);
    }}
    onHoverOut={(event) => {
      hovered.set(false);
      if (!pressing.get() && hoverScale !== 1) scale.set(reduceMotion ? 1 : withTiming(1, { duration: 180 }));
      onHoverOut?.(event);
    }}
    style={[style, animatedStyle]}
  >{children}</AnimatedPressable>;
}

import type { PropsWithChildren } from "react";
import type { StyleProp, ViewStyle } from "react-native";
import Animated, { FadeInDown, ReduceMotion } from "react-native-reanimated";

export function MotionReveal({ children, delay = 0, style }: PropsWithChildren<{ delay?: number; style?: StyleProp<ViewStyle> }>) {
  return <Animated.View entering={FadeInDown.duration(320).delay(delay).reduceMotion(ReduceMotion.System)} style={style}>
    {children}
  </Animated.View>;
}

import { useEffect, useRef, useState, type PropsWithChildren } from "react";
import { Platform, View, type StyleProp, type ViewStyle } from "react-native";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from "react-native-reanimated";

type RevealVariant = "fade" | "up" | "left" | "right" | "scale";

export function LandingViewportReveal({ children, nativeVisible, delay = 0, variant = "up", style }:
  PropsWithChildren<{ nativeVisible: boolean; delay?: number; variant?: RevealVariant; style?: StyleProp<ViewStyle> }>) {
  const container = useRef<View>(null);
  const [webVisible, setWebVisible] = useState(false);
  const [webWatching, setWebWatching] = useState(false);
  const reduceMotion = useReducedMotion();
  // Keep server-rendered content visible until an observer confirms it is below the fold.
  const visible = reduceMotion || (Platform.OS === "web" ? !webWatching || webVisible : nativeVisible);
  const progress = useSharedValue(visible ? 1 : 0);

  useEffect(() => {
    if (Platform.OS !== "web" || reduceMotion || webVisible) return;
    const element = container.current as unknown as Element | null;
    if (typeof IntersectionObserver === "undefined" || !element || typeof element.getBoundingClientRect !== "function") return;
    const observer = new IntersectionObserver((entries) => {
      if (entries[0]?.isIntersecting) {
        setWebVisible(true);
        observer.disconnect();
      } else setWebWatching(true);
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    observer.observe(element);
    return () => observer.disconnect();
  }, [reduceMotion, webVisible]);

  useEffect(() => {
    progress.set(!visible ? 0 : reduceMotion ? 1 : withDelay(delay, withTiming(1, { duration: 420 })));
  }, [delay, progress, reduceMotion, visible]);

  const animatedStyle = useAnimatedStyle(() => {
    const hidden = 1 - progress.get();
    return {
      opacity: progress.get(),
      transform: [
        { translateX: variant === "left" ? -22 * hidden : variant === "right" ? 22 * hidden : 0 },
        { translateY: variant === "up" ? 18 * hidden : 0 },
        { scale: variant === "scale" ? 1 - 0.035 * hidden : 1 },
      ],
    };
  });

  return <View ref={container} style={style}><Animated.View style={[{ width: "100%", flexGrow: 1 }, animatedStyle]}>{children}</Animated.View></View>;
}

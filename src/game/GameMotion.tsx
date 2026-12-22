import React, {useEffect, useRef, useState} from 'react';
import {AccessibilityInfo, Animated, AppState, Easing, Pressable, StyleSheet, Text, View, type PressableProps, type StyleProp, type ViewStyle} from 'react-native';
import {useFitnessTheme, typography} from '../themes';

/** Motion is opt-in after reading the OS setting, and sleeps with the app. */
function useGameMotion() {
  const [reduced, setReduced] = useState(true);
  const [active, setActive] = useState(AppState.currentState !== 'background' && AppState.currentState !== 'inactive');
  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled().then(value => {if (mounted) setReduced(value);}).catch(() => {});
    const preference = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    const visibility = AppState.addEventListener('change', state => setActive(state === 'active'));
    return () => {mounted = false; preference.remove(); visibility.remove();};
  }, []);
  return active && !reduced;
}

type EntranceProps = {children: React.ReactNode; sceneKey: string | number; style?: StyleProp<ViewStyle>};
/** Changing sceneKey replays the entrance without remounting the screen/forms. */
export function GameEntrance({children, sceneKey, style}: EntranceProps) {
  const enabled = useGameMotion();
  const progress = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    progress.stopAnimation();
    if (!enabled) {progress.setValue(1); return;}
    progress.setValue(0);
    const animation = Animated.timing(progress, {toValue: 1, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: true});
    animation.start();
    return () => animation.stop();
  }, [enabled, sceneKey, progress]);
  return <Animated.View style={[style, {opacity: progress, transform: [{translateY: progress.interpolate({inputRange: [0, 1], outputRange: [12, 0]})}]}]}>{children}</Animated.View>;
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
/** Drop-in Pressable: preserves accessibility, disabled, style and children callbacks. */
export function GamePressable({children, style, onPressIn, onPressOut, disabled, ...props}: PressableProps) {
  const enabled = useGameMotion();
  const scale = useRef(new Animated.Value(1)).current;
  const [pressed, setPressed] = useState(false);
  useEffect(() => {
    if (!enabled || disabled) {scale.stopAnimation(); scale.setValue(1); setPressed(false);}
    return () => scale.stopAnimation();
  }, [enabled, disabled, scale]);
  const resolvedStyle = typeof style === 'function' ? style({pressed}) : style;
  const originalTransform = StyleSheet.flatten(resolvedStyle)?.transform;
  const transforms = Array.isArray(originalTransform) ? originalTransform : [];
  function animate(toValue: number) {
    scale.stopAnimation();
    if (!enabled) {scale.setValue(1); return;}
    Animated.timing(scale, {toValue, duration: toValue < 1 ? 85 : 160, easing: Easing.out(Easing.cubic), useNativeDriver: true}).start();
  }
  return <AnimatedPressable {...props} disabled={disabled} style={[resolvedStyle, {transform: [...transforms, {scale}]}]} onPressIn={event => {setPressed(true); animate(.965); onPressIn?.(event);}} onPressOut={event => {setPressed(false); animate(1); onPressOut?.(event);}}>{typeof children === 'function' ? children({pressed}) : children}</AnimatedPressable>;
}

/** Use only after an operation succeeds; the message describes the real result. */
export function GameSuccess({message}: {message: string}) {
  const {theme: c} = useFitnessTheme();
  if (!message) return null;
  return <GameEntrance sceneKey={message} style={{marginVertical: 8}}>
    <View accessibilityRole="alert" accessibilityLiveRegion="polite" style={{backgroundColor: c.accentWash, borderColor: c.accent, borderWidth: 1, borderRadius: 18, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12}}>
      <View style={{width: 32, height: 32, borderRadius: 16, backgroundColor: c.accent, alignItems: 'center', justifyContent: 'center'}}><Text style={{color: c.ink, fontSize: 20}}>✓</Text></View>
      <Text style={{flex: 1, color: c.text, fontFamily: typography.label, fontSize: 13, lineHeight: 19}}>{message}</Text>
    </View>
  </GameEntrance>;
}

export function GameTabIcon({active, children}: {active: boolean; children: React.ReactNode}) {
  const enabled = useGameMotion();
  const scale = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    scale.stopAnimation(); scale.setValue(1);
    if (!active || !enabled) return;
    const animation = Animated.sequence([
      Animated.timing(scale, {toValue: 1.13, duration: 120, easing: Easing.out(Easing.cubic), useNativeDriver: true}),
      Animated.timing(scale, {toValue: 1, duration: 180, easing: Easing.out(Easing.cubic), useNativeDriver: true}),
    ]);
    animation.start();
    return () => animation.stop();
  }, [active, enabled, scale]);
  return <Animated.View style={{transform: [{scale}], alignItems: 'center', justifyContent: 'center'}}>{children}</Animated.View>;
}

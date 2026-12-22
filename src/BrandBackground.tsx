import React from 'react';
import {StyleSheet,View} from 'react-native';
import Svg,{Path} from 'react-native-svg';
/** Brand watermark stays above opaque screen canvases and never intercepts input. */
export default function BrandBackground(){return <View pointerEvents="none" importantForAccessibility="no-hide-descendants" style={[StyleSheet.absoluteFill,{overflow:'hidden',opacity:.055}]}><Svg width="100%" height="100%" viewBox="0 0 400 850" preserveAspectRatio="xMidYMid slice"><Path d="M -80 690 C 140 550 310 335 334 250 C 419 278 399 355 361 419 C 355 361 202 423 -80 690 Z" fill="#00F5D4"/><Path d="M -110 330 C 65 215 184 120 205 35 C 280 63 265 125 238 175 C 215 136 90 200 -110 330 Z" fill="#00F5D4"/></Svg></View>}

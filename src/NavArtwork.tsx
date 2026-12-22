import React from 'react';
import {Image} from 'react-native';
const images = {
  Today: require('../assets/nav-3d/today.png'),
  Train: require('../assets/nav-3d/train.png'),
  Book: require('../assets/nav-3d/book.png'),
  Fuel: require('../assets/nav-3d/fuel.png'),
  Progress: require('../assets/nav-3d/progress.png'),
};
export type NavArtName = keyof typeof images;
export default function NavArtwork({name,size=30}:{name:NavArtName;size?:number}) {
  return <Image source={images[name]} resizeMode="contain" style={{width:size,height:size}} accessibilityLabel={`${name} illustration`}/>;
}

import React from 'react';
import {Image} from 'react-native';
const art = {
  member: require('../assets/role-icons/member.png'),
  trainer: require('../assets/role-icons/trainer.png'),
  owner: require('../assets/role-icons/owner.png'),
};
export default function RoleArtwork({role,size=56}:{role:string;size?:number}) {
  return <Image source={art[role as keyof typeof art] || art.owner} resizeMode="contain" style={{width:size,height:size}} accessibilityLabel={`${role === 'owner' ? 'Gym owner' : role} illustration`}/>;
}

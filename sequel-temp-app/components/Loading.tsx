import { View } from 'react-native';
import React from 'react';
import LottieView from 'lottie-react-native';


import { images } from '../constants';

type LoadingProps = {
    size: number;
};

const Loading = ({ size = 50 }: LoadingProps) => {
  return (
    <View style={{height: size, aspectRatio: 1}}>
      <LottieView 
        style={{flex:1}}
        source={images.loading}
        autoPlay
        loop
    />
    </View>
  )
}

export default Loading;
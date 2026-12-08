import * as React from 'react';
import { memo } from 'react';
import Svg, {
  Defs,
  LinearGradient,
  Path,
  Stop,
  SvgProps,
} from 'react-native-svg';

/**
 * Insignia de verificación business de X, portada a React Native.
 * Fuente: símbolo `icon-verified-business-color`.
 */
const IconVerifiedBusinessColorMemo = ({
  width = 24,
  height = 24,
  ...props
}: SvgProps) => (
  <Svg
    fill="none"
    viewBox="0 0 24 24"
    width={width}
    height={height}
    {...props}
  >
    <Path
      fill="url(#verifiedBusinessA)"
      fillRule="evenodd"
      clipRule="evenodd"
      d="M14.54 4.2 12 1.75 9.47 4.2l-3.5-.5-.6 3.48-3.12 1.65L3.8 12l-1.55 3.17 3.11 1.65.61 3.48 3.5-.5L12 22.25l2.54-2.45 3.49.5.6-3.48 3.12-1.65L20.2 12l1.55-3.17-3.11-1.65-.61-3.48zM6.8 12.46l3.74 3.74 6.2-6.77-1.47-1.36-4.8 5.23-2.26-2.26z"
    />
    <Path
      fill="url(#verifiedBusinessB)"
      fillRule="evenodd"
      clipRule="evenodd"
      d="M14.3 4.95 12 2.73 9.7 4.95 6.56 4.5 6 7.64l-2.82 1.5L4.58 12l-1.4 2.87L6 16.37l.55 3.13 3.16-.44L12 21.27l2.3-2.21 3.15.44.55-3.14 2.82-1.5-1.4-2.86 1.4-2.87L18 7.64l-.55-3.14zm-7.5 7.51 3.74 3.74 6.2-6.77-1.47-1.36-4.8 5.23-2.26-2.26z"
    />
    <Path
      fill="#d18800"
      fillRule="evenodd"
      clipRule="evenodd"
      d="m6.8 12.46 3.74 3.74 6.2-6.77v1.53l-6.2 6.77-3.74-3.74z"
    />

    <Defs>
      <LinearGradient
        id="verifiedBusinessA"
        x1={4.81}
        x2={19.73}
        y1={2.72}
        y2={23.46}
        gradientUnits="userSpaceOnUse"
      >
        <Stop stopColor="#f4e72a" />
        <Stop offset={0.54} stopColor="#cd8105" />
        <Stop offset={0.68} stopColor="#cb7b00" />
        <Stop offset={1} stopColor="#f4e72a" />
      </LinearGradient>
      <LinearGradient
        id="verifiedBusinessB"
        x1={5.84}
        x2={17.85}
        y1={3.7}
        y2={20.87}
        gradientUnits="userSpaceOnUse"
      >
        <Stop stopColor="#f9e87f" />
        <Stop offset={0.41} stopColor="#e2b719" />
        <Stop offset={0.99} stopColor="#e2b719" />
      </LinearGradient>
    </Defs>
  </Svg>
);

const IconVerifiedBusinessColor = memo(IconVerifiedBusinessColorMemo);

export default IconVerifiedBusinessColor;

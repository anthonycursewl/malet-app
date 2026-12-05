import * as React from 'react';
import { memo } from 'react';
import Svg, { Circle, SvgProps } from 'react-native-svg';

/**
 * Marca de Breadriuss construida con puntos (matriz 4×5).
 * Sustituye al icono genérico de suscripciones en el dashboard.
 */
const DOTS: [number, number][] = [
  [0, 0],
  [1, 0],
  [2, 0],
  [3, 0],
  [0, 1],
  [3, 1],
  [0, 2],
  [1, 2],
  [2, 2],
  [0, 3],
  [3, 3],
  [0, 4],
  [1, 4],
  [2, 4],
  [3, 4],
];

const X = [3.5, 8.5, 13.5, 18.5];
const Y = [3.5, 7.75, 12, 16.25, 20.5];

function IconBrandDotsMemo({ color = '#3f3f46', ...props }: SvgProps) {
  return (
    <Svg viewBox="0 0 24 24" width={18} height={18} {...props}>
      {DOTS.map(([column, row]) => (
        <Circle
          key={`${column}-${row}`}
          cx={X[column]}
          cy={Y[row]}
          r={1.45}
          fill={color}
        />
      ))}
    </Svg>
  );
}

const IconBrandDots = memo(IconBrandDotsMemo);

export default IconBrandDots;

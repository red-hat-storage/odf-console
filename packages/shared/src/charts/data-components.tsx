import * as React from 'react';
import { Area, Bar, Curve, Slice } from 'victory';

export type ChartDataComponentProps = {
  baseClassName: string;
  getModifier?: (datum: any, index: number) => string | number | undefined;
  datum?: any;
  index?: number | string;
};

const getChartDataClassName = ({
  baseClassName,
  getModifier,
  datum,
  index,
}: ChartDataComponentProps): string => {
  const modifier = getModifier
    ? getModifier(datum, index as number)
    : index === 'all'
      ? undefined
      : index;
  return modifier === undefined || modifier === null
    ? baseClassName
    : `${baseClassName} ${baseClassName}--${modifier}`;
};

const createChartDataComponent = (
  Primitive: React.ComponentType<any>,
  displayName: string
): React.FC<ChartDataComponentProps> => {
  const Component: React.FC<ChartDataComponentProps> = (props) => {
    const { baseClassName, getModifier, ...victoryProps } = props;
    return (
      <Primitive
        {...victoryProps}
        className={getChartDataClassName({
          ...victoryProps,
          baseClassName,
          getModifier,
        })}
      />
    );
  };
  Component.displayName = displayName;
  return Component;
};

export const ClassNamedSlice = createChartDataComponent(
  Slice,
  'ClassNamedSlice'
);

export const ClassNamedBar = createChartDataComponent(Bar, 'ClassNamedBar');

export const ClassNamedCurve = createChartDataComponent(
  Curve,
  'ClassNamedCurve'
);

export const ClassNamedArea = createChartDataComponent(Area, 'ClassNamedArea');

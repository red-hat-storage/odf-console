import * as React from 'react';
import { Area, Bar, Curve, Slice } from 'victory';

/**
 * Victory drops every inline style when `disableInlineStyles` is set, which
 * also drops the colours that come from the theme, the `colorScale` prop and
 * the `style` prop. These wrappers give each rendered mark a stable class name
 * so the colours can be declared in SCSS instead.
 *
 * `baseClassName` is always applied. A modifier class
 * (`<baseClassName>--<modifier>`) is appended as well, defaulting to the datum
 * index. Victory reports `index` as `'all'` for single-path marks (line, area),
 * so those only get `baseClassName` and need one class per series.
 */
export type ChartDataComponentProps = {
  /** Class applied to every mark rendered by this data component. */
  baseClassName: string;
  /**
   * Builds the modifier suffix. Defaults to the datum index; return
   * `undefined` to apply `baseClassName` on its own.
   */
  getModifier?: (datum: any, index: number) => string | number | undefined;
  /** Injected by Victory. */
  datum?: any;
  /** Injected by Victory. `'all'` for marks drawn as a single path. */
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
    // Keep our own props off the rendered SVG element.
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

/** `dataComponent` for ChartPie / ChartDonut. One class per slice. */
export const ClassNamedSlice = createChartDataComponent(
  Slice,
  'ClassNamedSlice'
);

/** `dataComponent` for ChartBar. One class per bar. */
export const ClassNamedBar = createChartDataComponent(Bar, 'ClassNamedBar');

/** `dataComponent` for ChartLine. One class per line (index is `'all'`). */
export const ClassNamedCurve = createChartDataComponent(
  Curve,
  'ClassNamedCurve'
);

/** `dataComponent` for ChartArea. One class per area (index is `'all'`). */
export const ClassNamedArea = createChartDataComponent(Area, 'ClassNamedArea');

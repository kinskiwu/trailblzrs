export interface FitPadding {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export const fitPaddingFor = (
  padding: FitPadding,
  maxVerticalShare: number,
  containerHeight: number,
): FitPadding => {
  const vertical = padding.top + padding.bottom;
  if (vertical === 0) return padding;
  const scale = Math.min(1, (containerHeight * maxVerticalShare) / vertical);
  return {
    ...padding,
    top: padding.top * scale,
    bottom: padding.bottom * scale,
  };
};

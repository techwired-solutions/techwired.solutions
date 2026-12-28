const unitsPerInch = { in: 1, cm: 2.54, mm: 25.4 };

export function toPixels(value, unit, dpi, rounding = Math.floor) {
  return rounding(unit === 'px' ? value : (value / unitsPerInch[unit]) * dpi);
}

import { Svg, Path, Defs, LinearGradient, Stop } from '@react-pdf/renderer'

/**
 * A filled outline from the shop's artwork, flattened by docs/brand/tools/extract_shapes.py: plain paths,
 * origin at the top-left, units in points. One path may carry a gradient (the logo's big "T"), with its end
 * points as fractions of that path's bounding box.
 */
export type PdfShape = {
  width: number
  height: number
  paths: {
    d: string
    fill: string | null
    evenOdd: boolean
    gradient?: { x1: number; y1: number; x2: number; y2: number; stops: { offset: number; color: string }[] }
  }[]
}

let gradientIds = 0

/**
 * Draws a shape at the given width, keeping its proportions. `recolor` repaints paths: a colour repaints every
 * path, gradient included (a pale wrench behind the text); a function maps each path's own colour, so the logo
 * can turn white on the gradient background while its dark ribbon stays dark. A gradient path is passed its
 * first stop's colour. `opacity` is applied per path: React-PDF ignores it on the Svg element.
 */
export function ShapeView({ shape, width, recolor, opacity = 1 }: {
  shape: PdfShape
  width: number
  recolor?: string | ((fill: string) => string)
  opacity?: number
}) {
  const height = (width * shape.height) / shape.width
  const paint = (fill: string) => (recolor === undefined ? fill : typeof recolor === 'string' ? recolor : recolor(fill))
  const ids = shape.paths.map((path) => (path.gradient && recolor === undefined ? `g${++gradientIds}` : null))
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${shape.width} ${shape.height}`}>
      {ids.some(Boolean) && (
        <Defs>
          {shape.paths.map((path, i) =>
            ids[i] && path.gradient ? (
              <LinearGradient key={i} id={ids[i]} x1={path.gradient.x1} y1={path.gradient.y1} x2={path.gradient.x2} y2={path.gradient.y2}>
                {path.gradient.stops.map((stop, j) => <Stop key={j} offset={stop.offset} stopColor={stop.color} />)}
              </LinearGradient>
            ) : null,
          )}
        </Defs>
      )}
      {shape.paths.map((path, i) => (
        <Path
          key={i}
          d={path.d}
          fill={ids[i] ? `url(#${ids[i]})` : path.fill === null ? 'none' : paint(path.fill)}
          fillRule={path.evenOdd ? 'evenodd' : 'nonzero'}
          fillOpacity={opacity}
        />
      ))}
    </Svg>
  )
}

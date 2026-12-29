import type { CSSProperties } from 'react';

const RAYS_PATH =
  'M293.008,575.76c-23.217,0-46.367-2.793-68.81-8.301l67.293-274.207c0.449,0.109,0.944,0.163,1.516,0.163h0.131l-0.255,0.001l1.498,282.341L293.008,575.76z M372.771,564.54L294.715,293.2c0.382-0.11,0.75-0.271,1.125-0.488l142.083,243.989C417.438,548.631,395.518,557.996,372.771,564.54z M150.205,537.919c-20.462-11.686-39.478-25.885-56.518-42.205l195.293-203.91c0.386,0.371,0.803,0.684,1.24,0.934L150.205,537.919z M500.295,487.783L297.229,291.611c0.366-0.378,0.678-0.789,0.926-1.22l244.596,141.038C530.976,451.85,516.691,470.81,500.295,487.783z M44.495,433.539c-12.01-20.426-21.468-42.299-28.109-65.014l270.997-79.242c0.115,0.392,0.279,0.767,0.501,1.146L44.495,433.539z M572.599,357.575l-273.918-68.467c0.114-0.453,0.169-0.956,0.169-1.536l282.303-4.933c0.028,1.642,0.042,3.286,0.042,4.933C581.194,311.204,578.303,334.757,572.599,357.575z M4.832,289.944c-0.006-0.728-0.009-1.456-0.01-2.184v-0.188c0-22.805,2.696-45.556,8.012-67.622l274.491,66.13c-0.101,0.419-0.152,0.881-0.157,1.41l0,0.207L4.832,289.944z M298.62,285.817c-0.115-0.384-0.286-0.768-0.509-1.138l242.161-145.177c12.184,20.324,21.827,42.117,28.662,64.773L298.62,285.817z M287.832,284.806L42.058,145.833c11.598-20.512,25.718-39.589,41.968-56.699l204.732,194.431C288.39,283.952,288.079,284.369,287.832,284.806z M296.992,283.302c-0.386-0.364-0.803-0.672-1.237-0.916L433.681,36.022c20.564,11.513,39.702,25.554,56.883,41.734L296.992,283.302z M290.135,282.458L145.986,39.684c20.375-12.098,42.209-21.649,64.895-28.388l80.396,270.657C290.891,282.067,290.507,282.237,290.135,282.458z M294.483,281.884c-0.436-0.103-0.918-0.153-1.475-0.153l-0.12,0L289.386-0.591 c23.547-0.299,47.193,2.301,70.049,7.704L294.483,281.884z';

export interface SunburstProps {
  className?: string;
  style?: CSSProperties;
  /** Diameter relative to the parent container. */
  size?: string;
  /** Speed in seconds per full rotation. */
  duration?: number;
  opacity?: number;
}

/**
 * Rotating red/black sunburst matching the static starburst art.
 * Pure SVG + CSS (no external assets), used behind the celebration screen.
 */
export function Sunburst({
  className,
  style,
  size = '170%',
  duration = 22,
  opacity = 0.95,
}: SunburstProps) {
  return (
    <div
      aria-hidden="true"
      className={className}
      style={{
        position: 'absolute',
        left: '50%',
        top: '50%',
        width: size,
        aspectRatio: '1 / 1',
        transform: 'translate(-50%, -50%)',
        pointerEvents: 'none',
        opacity,
        ...style,
      }}
    >
      <svg
        viewBox="0 0 586 575"
        width="100%"
        height="100%"
        style={{
          display: 'block',
          animation: `pc-rotate ${duration}s linear infinite`,
          transformOrigin: '50% 50%',
        }}
      >
        <defs>
          <radialGradient id="pc-sunburst-rays" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#ff5a1f" />
            <stop offset="28%" stopColor="#c01c1c" />
            <stop offset="65%" stopColor="#7a0d0d" />
            <stop offset="100%" stopColor="#1c0202" />
          </radialGradient>
          <radialGradient id="pc-sunburst-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FFC857" stopOpacity="0.5" />
            <stop offset="40%" stopColor="#ff4500" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#ff4500" stopOpacity="0" />
          </radialGradient>
        </defs>
        <path d={RAYS_PATH} fill="url(#pc-sunburst-rays)" />
        <circle cx="293" cy="287" r="270" fill="url(#pc-sunburst-glow)" />
      </svg>
    </div>
  );
}

// Icon.js
// Small stroke icon set drawn with react-native-svg (already a dependency),
// so the app needs no extra icon package.
import React from 'react';
import Svg, { Path, Circle, Rect, Line, Polyline } from 'react-native-svg';

const shapes = {
  home: (
    <>
      <Path d="M3 10.5 12 3l9 7.5" />
      <Path d="M5 9.5V21h14V9.5" />
      <Path d="M10 21v-6h4v6" />
    </>
  ),
  book: (
    <>
      <Path d="M4 4.5A1.5 1.5 0 0 1 5.5 3H20v15H5.5A1.5 1.5 0 0 0 4 19.5z" />
      <Path d="M4 19.5A1.5 1.5 0 0 0 5.5 21H20v-3" />
      <Line x1="8" y1="7.5" x2="16" y2="7.5" />
    </>
  ),
  people: (
    <>
      <Circle cx="9" cy="8" r="3.5" />
      <Path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5" />
      <Path d="M16 4.8a3.3 3.3 0 0 1 0 6.4" />
      <Path d="M18 14.8c2 .7 3.2 2.4 3.5 5.2" />
    </>
  ),
  calendar: (
    <>
      <Rect x="3" y="4.5" width="18" height="16.5" rx="2" />
      <Line x1="3" y1="9.5" x2="21" y2="9.5" />
      <Line x1="8" y1="2.5" x2="8" y2="6.5" />
      <Line x1="16" y1="2.5" x2="16" y2="6.5" />
      <Rect x="7" y="13" width="3" height="3" />
    </>
  ),
  chart: (
    <>
      <Line x1="3" y1="21" x2="21" y2="21" />
      <Rect x="5" y="12" width="3" height="7" />
      <Rect x="10.5" y="7" width="3" height="12" />
      <Rect x="16" y="3.5" width="3" height="15.5" />
    </>
  ),
  plus: (
    <>
      <Line x1="12" y1="5" x2="12" y2="19" />
      <Line x1="5" y1="12" x2="19" y2="12" />
    </>
  ),
  edit: (
    <>
      <Path d="M4 20h4L19 9l-4-4L4 16z" />
      <Line x1="13.5" y1="6.5" x2="17.5" y2="10.5" />
    </>
  ),
  close: (
    <>
      <Line x1="6" y1="6" x2="18" y2="18" />
      <Line x1="18" y1="6" x2="6" y2="18" />
    </>
  ),
  check: <Polyline points="5 12.5 10 17.5 19 7" />,
  alert: (
    <>
      <Path d="M12 3.5 2.5 20h19z" />
      <Line x1="12" y1="10" x2="12" y2="14" />
      <Circle cx="12" cy="17" r="0.6" />
    </>
  ),
  megaphone: (
    <>
      <Path d="M3 10v4h3l8 4.5v-13L6 10z" />
      <Path d="M17.5 9a4 4 0 0 1 0 6" />
      <Path d="M7 14.5 8.5 20h2.5L10 15.5" />
    </>
  ),
  history: (
    <>
      <Path d="M3.5 12a8.5 8.5 0 1 0 2.5-6" />
      <Polyline points="3 3.5 3.5 7.5 7.5 7" />
      <Polyline points="12 7.5 12 12 15 14" />
    </>
  ),
  sliders: (
    <>
      <Line x1="4" y1="6" x2="20" y2="6" />
      <Line x1="4" y1="12" x2="20" y2="12" />
      <Line x1="4" y1="18" x2="20" y2="18" />
      <Circle cx="9" cy="6" r="2" />
      <Circle cx="15" cy="12" r="2" />
      <Circle cx="7" cy="18" r="2" />
    </>
  ),
  chevron: <Polyline points="9 5 16 12 9 19" />,
  search: (
    <>
      <Circle cx="11" cy="11" r="6.5" />
      <Line x1="16" y1="16" x2="20.5" y2="20.5" />
    </>
  ),
  share: (
    <>
      <Path d="M12 3v12" />
      <Polyline points="7.5 7.5 12 3 16.5 7.5" />
      <Path d="M5 12v8h14v-8" />
    </>
  ),
  logout: (
    <>
      <Path d="M10 4H5v16h5" />
      <Line x1="10" y1="12" x2="20" y2="12" />
      <Polyline points="16 8 20 12 16 16" />
    </>
  ),
  trash: (
    <>
      <Line x1="4" y1="7" x2="20" y2="7" />
      <Path d="M6.5 7 7.5 20h9l1-13" />
      <Path d="M9.5 7V4h5v3" />
    </>
  ),
  phone: (
    <Path d="M5 4h3.5l1.5 4-2.2 1.4a11 11 0 0 0 6.8 6.8L16 14l4 1.5V19a1.5 1.5 0 0 1-1.6 1.5C10.6 20 4 13.4 3.5 5.6A1.5 1.5 0 0 1 5 4z" />
  ),
  mail: (
    <>
      <Rect x="3" y="5" width="18" height="14" rx="2" />
      <Polyline points="3.5,6.5 12,13 20.5,6.5" />
    </>
  ),
  message: (
    <>
      <Path d="M4 5h16v11H9l-5 4z" />
      <Line x1="8" y1="9.5" x2="16" y2="9.5" />
      <Line x1="8" y1="12.5" x2="13" y2="12.5" />
    </>
  ),
  inbox: (
    <>
      <Path d="M3 13l3-8h12l3 8v6H3z" />
      <Path d="M3 13h5l1.5 2.5h5L16 13h5" />
    </>
  ),
  send: (
    <>
      <Path d="M21 3 3 10.5l7 2.5 2.5 7z" />
      <Line x1="21" y1="3" x2="10" y2="13" />
    </>
  ),
  pin: (
    <>
      <Path d="M9 3h6l-1 6 3.5 3.5h-11L10 9z" />
      <Line x1="12" y1="12.5" x2="12" y2="21" />
    </>
  ),
  badge: (
    <>
      <Circle cx="12" cy="9" r="5.5" />
      <Polyline points="8.5 13.5 7 21 12 18.5 17 21 15.5 13.5" />
    </>
  ),
};

export default function Icon({ name, size = 22, color = '#14213D', strokeWidth = 1.8 }) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {shapes[name] || null}
    </Svg>
  );
}

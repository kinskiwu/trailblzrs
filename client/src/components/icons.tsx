import type { ReactNode, SVGProps } from 'react';

type IconProps = SVGProps<SVGSVGElement>;

const createIcon = (displayName: string, shapes: ReactNode) => {
  const Icon = (props: IconProps) => (
    <svg
      viewBox='0 0 24 24'
      width={20}
      height={20}
      fill='none'
      stroke='currentColor'
      strokeWidth={1.8}
      strokeLinecap='round'
      strokeLinejoin='round'
      aria-hidden='true'
      {...props}
    >
      {shapes}
    </svg>
  );
  Icon.displayName = displayName;
  return Icon;
};

export const IconSearch = createIcon(
  'IconSearch',
  <>
    <circle
      cx='11'
      cy='11'
      r='7'
    />
    <path d='m20 20-3.5-3.5' />
  </>,
);

export const IconSliders = createIcon(
  'IconSliders',
  <>
    <path d='M4 7h10M18 7h2M4 17h4M12 17h8' />
    <circle
      cx='16'
      cy='7'
      r='2'
    />
    <circle
      cx='10'
      cy='17'
      r='2'
    />
  </>,
);

export const IconPlus = createIcon('IconPlus', <path d='M12 5v14M5 12h14' />);

export const IconCheck = createIcon('IconCheck', <path d='m5 12 5 5 9-10' />);

export const IconPin = createIcon(
  'IconPin',
  <>
    <path d='M12 21s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12z' />
    <circle
      cx='12'
      cy='9'
      r='2.5'
    />
  </>,
);

export const IconCalendar = createIcon(
  'IconCalendar',
  <>
    <rect
      x='4'
      y='5'
      width='16'
      height='15'
      rx='2'
    />
    <path d='M4 10h16M9 3v4M15 3v4' />
  </>,
);

export const IconSun = createIcon(
  'IconSun',
  <>
    <circle
      cx='12'
      cy='12'
      r='4'
    />
    <path d='M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4' />
  </>,
);

export const IconDrop = createIcon(
  'IconDrop',
  <path d='M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z' />,
);

export const IconWind = createIcon(
  'IconWind',
  <path d='M3 8h11a3 3 0 1 0-3-3M3 16h15a3 3 0 1 1-3 3M3 12h8' />,
);

export const IconRain = createIcon(
  'IconRain',
  <>
    <path d='M7 15a5 5 0 1 1 9.6-2.4A3.5 3.5 0 1 1 17 19H8' />
    <path d='M9 21l1-2M13 21l1-2' />
  </>,
);

export const IconAlert = createIcon(
  'IconAlert',
  <>
    <path d='M12 3 2 20h20L12 3z' />
    <path d='M12 10v4M12 17h.01' />
  </>,
);

export const IconShare = createIcon(
  'IconShare',
  <>
    <path d='M12 3v12M7 8l5-5 5 5' />
    <path d='M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6' />
  </>,
);

export const IconEdit = createIcon(
  'IconEdit',
  <path d='M4 20h4L19 9l-4-4L4 16v4z' />,
);

export const IconNavigate = createIcon(
  'IconNavigate',
  <path d='M3 11 21 3l-8 18-2-8z' />,
);

export const IconHome = createIcon(
  'IconHome',
  <path d='M3 11 12 4l9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z' />,
);

export const IconMap = createIcon(
  'IconMap',
  <>
    <path d='M9 4 3 6v14l6-2 6 2 6-2V4l-6 2z' />
    <path d='M9 4v14M15 6v14' />
  </>,
);

export const IconRoute = createIcon(
  'IconRoute',
  <>
    <circle
      cx='6'
      cy='19'
      r='2'
    />
    <circle
      cx='18'
      cy='5'
      r='2'
    />
    <path d='M8 19h7a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h7' />
  </>,
);

export const IconBag = createIcon(
  'IconBag',
  <>
    <rect
      x='3'
      y='7'
      width='18'
      height='13'
      rx='2'
    />
    <path d='M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2' />
  </>,
);

export const IconHeart = createIcon(
  'IconHeart',
  <path d='M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z' />,
);

export const IconBack = createIcon('IconBack', <path d='m15 18-6-6 6-6' />);

export const IconCloudOff = createIcon(
  'IconCloudOff',
  <path d='M3 3l18 18M8 8a5 5 0 0 0-1 9.9h10M17.5 17.9A3.5 3.5 0 0 0 16.6 11 5 5 0 0 0 11 7.3' />,
);

export const IconCar = createIcon(
  'IconCar',
  <>
    <path d='M3 16v-3l2-5a2 2 0 0 1 2-1h10a2 2 0 0 1 2 1l2 5v3' />
    <path d='M3 13h18' />
    <circle
      cx='7'
      cy='17'
      r='2'
    />
    <circle
      cx='17'
      cy='17'
      r='2'
    />
  </>,
);

export const IconUsers = createIcon(
  'IconUsers',
  <>
    <circle
      cx='9'
      cy='8'
      r='3.5'
    />
    <path d='M2 20c0-3.5 3-6 7-6s7 2.5 7 6' />
    <path d='M16 4.5a3.5 3.5 0 0 1 0 7M18 14c2.4.6 4 2.9 4 6' />
  </>,
);

export const IconFuel = createIcon(
  'IconFuel',
  <>
    <path d='M4 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16M3 21h12M14 9h2a2 2 0 0 1 2 2v5a1.5 1.5 0 0 0 3 0V8l-3-3' />
    <path d='M6 8h6' />
  </>,
);

export const IconClock = createIcon(
  'IconClock',
  <>
    <circle
      cx='12'
      cy='12'
      r='9'
    />
    <path d='M12 7v5l3 2' />
  </>,
);

export const IconSwap = createIcon(
  'IconSwap',
  <path d='M7 7h11l-3-3M17 17H6l3 3' />,
);

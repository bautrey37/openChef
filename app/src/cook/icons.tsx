type Props = { size?: number; strokeWidth?: number }

function icon(paths: React.ReactNode) {
  return function Icon({ size = 20, strokeWidth = 2 }: Props) {
    return (
      <svg
        aria-hidden="true"
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {paths}
      </svg>
    )
  }
}

export const PotIcon = icon(
  <>
    <path d="M5 11h14v3a6 6 0 0 1-6 6h-2a6 6 0 0 1-6-6z" />
    <path d="M3 11h18" />
    <path d="M10 7.5c0-1.2 1-1.6 1-2.8M14 7.5c0-1.2 1-1.6 1-2.8" />
  </>,
)
export const SendIcon = icon(<path d="M12 19V5M5 12l7-7 7 7" />)
export const MicIcon = icon(
  <>
    <rect x="9" y="3" width="6" height="11" rx="3" />
    <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
  </>,
)
export const BackIcon = icon(<path d="M15 18l-6-6 6-6" />)
export const ArrowLeftIcon = icon(<path d="M19 12H5M11 6l-6 6 6 6" />)
export const CloseIcon = icon(<path d="M6 6l12 12M18 6L6 18" />)
export const MinusIcon = icon(<path d="M5 12h14" />)
export const PlusIcon = icon(<path d="M12 5v14M5 12h14" />)
export const ClockIcon = icon(
  <>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </>,
)
export const TimerIcon = icon(
  <>
    <circle cx="12" cy="13" r="8" />
    <path d="M12 9v4l2.5 1.5M10 2h4" />
  </>,
)
export const PencilIcon = icon(<path d="M4 20h4L19 9l-4-4L4 16z" />)
export const CheckIcon = icon(<path d="M5 12.5l4.5 4.5L19 7.5" />)
export const ChatIcon = icon(<path d="M5 4h14a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9l-5 4V5a1 1 0 0 1 1-1z" />)
export const RecipeIcon = icon(
  <>
    <path d="M7 3h10a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z" />
    <path d="M9 8h6M9 12h6M9 16h4" />
  </>,
)
export const ChevronIcon = icon(<path d="M9 18l6-6-6-6" />)
export const OpenIcon = icon(<path d="M7 17L17 7M8 7h9v9" />)

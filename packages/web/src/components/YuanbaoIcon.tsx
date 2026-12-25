/** 中国传统船形金元宝矢量图标（替代西式钻石图标，小尺寸下依然清晰辨识） */
export function YuanbaoIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      {/* 元宝顶部饱满金锭包 */}
      <ellipse cx="12" cy="9.2" rx="5.2" ry="3.6" fill="#FDE047" stroke="#B45309" strokeWidth="1.4" />
      <path
        d="M9.4 8.3C10.2 7.2 12.1 6.9 13.7 7.4"
        stroke="#FEF9C3"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
      {/* 船形翘耳元宝托身 */}
      <path
        d="M2.2 11.2C2.2 9.9 3.6 9.1 5 9.6C6.9 10.3 9.3 11.2 12 11.2C14.7 11.2 17.1 10.3 19 9.6C20.4 9.1 21.8 9.9 21.8 11.2C21.8 14.9 18.2 18.8 12 18.8C5.8 18.8 2.2 14.9 2.2 11.2Z"
        fill="#F59E0B"
        stroke="#92400E"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      {/* 元宝腹面暖金高光 */}
      <path
        d="M6.3 13.6C8.1 15.2 10.1 15.9 12 15.9C13.9 15.9 15.9 15.2 17.7 13.6"
        stroke="#FEF08A"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

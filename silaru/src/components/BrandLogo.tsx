import { useState } from 'react';
import { LOGO_IMAGE_URL } from '../data/constants';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
}

export function BrandLogo({ size = 'md' }: BrandLogoProps) {
  const [imgFailed, setImgFailed] = useState(false);

  const dim =
    size === 'sm'
      ? 'w-10 h-10'
      : size === 'lg'
        ? 'w-20 h-20'
        : 'w-12 h-12';

  return (
    <div
      className={`${dim} shrink-0 flex items-center justify-center drop-shadow-[0_2px_6px_rgba(0,0,0,0.32)]`}
    >
      {!imgFailed ? (
        <img
          src={LOGO_IMAGE_URL}
          alt="Logo Kementerian Agama Republik Indonesia — Ikhlas Beramal"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-contain select-none [clip-path:polygon(50%_1.9%,98.6%_33.8%,80.2%_92.4%,19.8%_92.4%,1.4%_33.8%)]"
        />
      ) : (
        <svg
          viewBox="0 0 100 100"
          className="w-full h-full"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-label="Logo Kementerian Agama Republik Indonesia"
        >
          <path
            d="M50 4L95 35.5L78 89H22L5 35.5L50 4Z"
            fill="#006633"
            stroke="#E5C143"
            strokeWidth="4"
            strokeLinejoin="round"
          />
          <path
            d="M50 18L53.5 27H63L55.2 32.5L58.2 41.5L50 36L41.8 41.5L44.8 32.5L37 27H46.5L50 18Z"
            fill="#FFE052"
          />
          <text
            x="50"
            y="77"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="7"
            fontWeight="700"
            fontFamily="Poppins, Arial, sans-serif"
          >
            IKHLAS BERAMAL
          </text>
        </svg>
      )}
    </div>
  );
}

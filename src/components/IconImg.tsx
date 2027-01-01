import React, { useState } from 'react';

interface IconImgProps {
  src?: string;
  alt: string;
  className?: string;
  rounded?: string;
  title?: string;
  fallbackText?: string;
}

export const IconImg: React.FC<IconImgProps> = ({
  src,
  alt,
  className = 'w-10 h-10',
  rounded = 'rounded-lg',
  title,
  fallbackText,
}) => {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    const label = (fallbackText || alt || '?').slice(0, 4).toUpperCase();
    return (
      <div
        title={title || alt}
        className={`${className} ${rounded} bg-obsidian-700 border border-obsidian-500/60 flex items-center justify-center ${
          label.length >= 4 ? 'text-[9px]' : 'text-[10px]'
        } font-bold text-slate-300 shrink-0 tracking-tight`}
      >
        {label}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      title={title || alt}
      onError={() => setFailed(true)}
      draggable={false}
      className={`${className} ${rounded} object-cover bg-obsidian-800 shrink-0`}
    />
  );
};

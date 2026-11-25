import React, { useState } from 'react';

interface UserAvatarProps {
  name: string;
  avatar?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

export const UserAvatar: React.FC<UserAvatarProps> = ({
  name,
  avatar,
  size = 'md',
  className = '',
}) => {
  const safeName = String(name || 'S').trim() || 'S';
  const normalized = safeName.toLowerCase();
  const photoUrl = avatar?.startsWith('/api/media/') ? avatar : null;
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const initial = Array.from(!photoUrl && avatar ? avatar : safeName)[0].toUpperCase();

  // Color schemes for the 4 users adhering to SJSU Blue & Gold palette
  let bgClass = 'bg-[#0055a2] text-white border-blue-300';
  if (normalized.startsWith('s')) {
    // Skye: SJSU Royal Blue
    bgClass = 'bg-[#0055a2] text-white border-[#bfdbfe]';
  } else if (normalized.startsWith('h')) {
    // Hoang: SJSU Spartan Gold
    bgClass = 'bg-[#e5a823] text-slate-900 font-black border-[#fde68a]';
  } else if (normalized.startsWith('j')) {
    // Jingfu: Deep Navy / Cobalt
    bgClass = 'bg-[#003b73] text-white border-[#93c5fd]';
  } else if (normalized.startsWith('m')) {
    // Meron: Warm Amber Gold
    bgClass = 'bg-[#d97706] text-white border-[#fcd34d]';
  }

  const sizeClasses = {
    xs: 'w-5 h-5 text-[10px]',
    sm: 'w-6 h-6 text-xs',
    md: 'w-7 h-7 text-xs',
    lg: 'w-9 h-9 text-sm',
    xl: 'w-16 h-16 text-2xl font-bold',
  };

  return (
    <div
      className={`rounded-full flex items-center justify-center overflow-hidden font-bold font-sans shadow-2xs border shrink-0 select-none ${sizeClasses[size]} ${bgClass} ${className}`}
      title={name}
      aria-label={`${name}'s avatar`}
    >
      {photoUrl && failedUrl !== photoUrl
        ? <img src={photoUrl} alt={name + ' profile photo'} onError={() => setFailedUrl(photoUrl)} className="h-full w-full object-cover" />
        : <span>{initial}</span>}
    </div>
  );
};

'use client';

import { MountainSnow } from 'lucide-react';
import Image from 'next/image';
import { useState } from 'react';

export function TravelCover({
  url,
  onFailure,
}: {
  url?: string;
  onFailure?: (url: string) => void;
}) {
  const [failed, setFailed] = useState(false);
  return (
    <>
      {url && !failed ? (
        <Image
          src={url}
          alt=""
          fill
          unoptimized
          className="object-cover transition-transform duration-500 motion-safe:group-hover:scale-105"
          onError={() => {
            setFailed(true);
            onFailure?.(url);
          }}
        />
      ) : (
        <div className="absolute inset-0 bg-linear-to-br from-primary via-[#497866] to-[#a5bba0]">
          <MountainSnow
            aria-hidden="true"
            className="absolute -right-7 -bottom-16 size-64 text-white/20"
            strokeWidth={0.65}
          />
        </div>
      )}
      <div className="absolute inset-0 bg-linear-to-t from-[#081d16]/95 via-[#081d16]/35 to-transparent" />
    </>
  );
}

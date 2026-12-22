'use client';

import Image from 'next/image';
import { useState } from 'react';

export function CityCover({
  url,
  onFailure,
}: {
  url?: string;
  onFailure?: (url: string) => void;
}) {
  const [failed, setFailed] = useState(false);
  return url && !failed ? (
    <Image
      src={url}
      alt=""
      fill
      unoptimized
      className="-z-20 object-cover transition-transform duration-500 motion-safe:group-hover:scale-105"
      onError={() => {
        setFailed(true);
        onFailure?.(url);
      }}
    />
  ) : (
    <div
      aria-hidden="true"
      className="absolute inset-0 -z-20 bg-[radial-gradient(ellipse_at_top_right,#d49b65,#729382_45%,#315c4c_85%)]"
    />
  );
}

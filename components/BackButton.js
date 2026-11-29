'use client';

import { useRouter } from 'next/navigation';

export default function BackButton({ fallbackHref = '/' }) {
  const router = useRouter();

  function handleClick() {
    if (window.history.length > 1) {
      router.back();
    } else {
      router.push(fallbackHref);
    }
  }

  return (
    <button type="button" className="button button--ghost back-button" onClick={handleClick}>
      ← 戻る
    </button>
  );
}
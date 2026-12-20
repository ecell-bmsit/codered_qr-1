import React, { useEffect, useRef } from 'react';

const JOY_RADIUS = 50;
export const VirtualJoystick: React.FC<{ onMove: (x: number, y: number) => void }> = ({ onMove }) => {
  const baseRef = useRef<HTMLDivElement>(null);
  const knobRef = useRef<HTMLDivElement>(null);
  const touchId = useRef<number | null>(null);
  const origin = useRef({ x: 0, y: 0 });
  const onMoveRef = useRef(onMove);
  onMoveRef.current = onMove;

  const setVisual = (active: boolean, x?: number, y?: number) => {
    const base = baseRef.current;
    const knob = knobRef.current;
    if (!base || !knob) return;
    if (active && x !== undefined && y !== undefined) {
      base.style.left = `${x - 64}px`;
      base.style.top = `${y - 64}px`;
    } else {
      base.style.left = 'calc(50% - 64px)';
      base.style.top = 'calc(100% - 180px)';
    }
    base.style.opacity = active ? '1' : '0.5';
    base.style.transform = active ? 'scale(1)' : 'scale(0.85)';
    knob.style.opacity = active ? '1' : '0.3';
    knob.style.transform = 'translate(0px, 0px)';
  };

  useEffect(() => {
    const find = (list: TouchList) => {
      for (let i = 0; i < list.length; i++) if (list[i].identifier === touchId.current) return list[i];
      return null;
    };
    const end = () => {
      if (touchId.current === null) return;
      touchId.current = null;
      setVisual(false);
      onMoveRef.current(0, 0);
    };
    const onTouchMove = (e: TouchEvent) => {
      const t = touchId.current === null ? null : find(e.changedTouches);
      if (!t) return;
      if (e.cancelable) e.preventDefault();
      let dx = t.clientX - origin.current.x;
      let dy = t.clientY - origin.current.y;
      const d = Math.hypot(dx, dy);
      if (d > JOY_RADIUS) {
        dx = (dx / d) * JOY_RADIUS;
        dy = (dy / d) * JOY_RADIUS;
      }
      if (knobRef.current) knobRef.current.style.transform = `translate(${dx}px, ${dy}px)`;
      onMoveRef.current(dx / JOY_RADIUS, dy / JOY_RADIUS);
    };
    const onTouchEnd = (e: TouchEvent) => {
      if (find(e.changedTouches)) end();
    };
    window.addEventListener('touchmove', onTouchMove, { passive: false });
    window.addEventListener('touchend', onTouchEnd);
    // Bildirim, arama vb. dokunuşu iptal ederse karakter yürümeye devam etmesin
    window.addEventListener('touchcancel', onTouchEnd);
    window.addEventListener('blur', end);
    document.addEventListener('visibilitychange', end);
    return () => {
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('touchcancel', onTouchEnd);
      window.removeEventListener('blur', end);
      document.removeEventListener('visibilitychange', end);
      onMoveRef.current(0, 0);
    };
  }, []);

  const onTouchStart = (e: React.TouchEvent) => {
    if (touchId.current !== null) return;
    const t = e.changedTouches[0];
    touchId.current = t.identifier;
    origin.current = { x: t.clientX, y: t.clientY };
    setVisual(true, t.clientX, t.clientY);
    onMoveRef.current(0, 0);
  };

  return (
    <>
      {/* Ekranın alt yarısı: dokunuşu yakalar, sayfanın kaymasını engeller */}
      <div className="fixed bottom-0 left-0 right-0 z-40 h-1/2" style={{ touchAction: 'none' }} onTouchStart={onTouchStart} />
      <div
        ref={baseRef}
        aria-hidden="true"
        className="pointer-events-none fixed z-50 h-32 w-32 rounded-full border border-white/25 bg-white/15 shadow-2xl transition-[opacity,transform] duration-200 ease-out"
        style={{ left: 'calc(50% - 64px)', top: 'calc(100% - 180px)', opacity: 0.5, transform: 'scale(0.85)' }}
      >
        <div
          ref={knobRef}
          className="absolute left-1/2 top-1/2 z-10 -ml-6 -mt-6 h-12 w-12 rounded-full border-2 border-white/50 bg-white shadow-lg will-change-transform"
          style={{ opacity: 0.3 }}
        />
        <div className="absolute inset-8 rounded-full border border-white/5" />
      </div>
    </>
  );
};

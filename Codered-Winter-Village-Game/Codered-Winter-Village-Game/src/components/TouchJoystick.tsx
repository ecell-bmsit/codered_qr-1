import React, { useEffect, useRef } from 'react';

const MAX_DIST = 50;

export const TouchJoystick: React.FC<{ onMove: (x: number, y: number) => void }> = ({ onMove }) => {
  const outerRef = useRef<HTMLDivElement>(null);
  const knobRef = useRef<HTMLDivElement>(null);
  const touchIdRef = useRef<number | null>(null);
  const originRef = useRef({ x: 0, y: 0 });
  const onMoveRef = useRef(onMove);
  onMoveRef.current = onMove;

  const setVisual = (active: boolean, cx?: number, cy?: number) => {
    const outer = outerRef.current;
    const knob = knobRef.current;
    if (!outer || !knob) return;
    if (active && cx !== undefined && cy !== undefined) {
      outer.style.left = `${cx - 64}px`;
      outer.style.top = `${cy - 64}px`;
    } else {
      outer.style.left = 'calc(50% - 64px)';
      outer.style.top = 'calc(100% - 180px)';
    }
    outer.style.opacity = active ? '1' : '0.5';
    outer.style.transform = active ? 'scale(1)' : 'scale(0.85)';
    knob.style.opacity = active ? '1' : '0.3';
    knob.style.transform = 'translate(0px, 0px)';
  };

  useEffect(() => {
    const findTouch = (list: TouchList) => {
      for (let i = 0; i < list.length; i++) {
        if (list[i].identifier === touchIdRef.current) return list[i];
      }
      return null;
    };

    const reset = () => {
      if (touchIdRef.current !== null) {
        touchIdRef.current = null;
        setVisual(false);
        onMoveRef.current(0, 0);
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      const t = touchIdRef.current === null ? null : findTouch(e.changedTouches);
      if (!t) return;
      if (e.cancelable) e.preventDefault();
      let dx = t.clientX - originRef.current.x;
      let dy = t.clientY - originRef.current.y;
      const dist = Math.hypot(dx, dy);
      if (dist > MAX_DIST) {
        dx = (dx / dist) * MAX_DIST;
        dy = (dy / dist) * MAX_DIST;
      }
      if (knobRef.current) {
        knobRef.current.style.transform = `translate(${dx}px, ${dy}px)`;
      }
      onMoveRef.current(dx / MAX_DIST, dy / MAX_DIST);
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (findTouch(e.changedTouches)) reset();
    };

    window.addEventListener('touchmove', onTouchMove, { passive: false });
    window.addEventListener('touchend', onTouchEnd);
    window.addEventListener('touchcancel', onTouchEnd);
    window.addEventListener('blur', reset);
    document.addEventListener('visibilitychange', reset);
    return () => {
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('touchcancel', onTouchEnd);
      window.removeEventListener('blur', reset);
      document.removeEventListener('visibilitychange', reset);
      onMoveRef.current(0, 0);
    };
  }, []);

  const handleTouchStart = (e: React.TouchEvent) => {
    if (touchIdRef.current !== null) return;
    const t = e.changedTouches[0];
    touchIdRef.current = t.identifier;
    originRef.current = { x: t.clientX, y: t.clientY };
    setVisual(true, t.clientX, t.clientY);
    onMoveRef.current(0, 0);
  };

  return (
    <>
      <div
        className="fixed bottom-0 left-0 right-0 z-40 h-1/2"
        style={{ touchAction: 'none' }}
        onTouchStart={handleTouchStart}
      />
      <div
        ref={outerRef}
        aria-hidden="true"
        className="pointer-events-none fixed z-50 h-32 w-32 rounded-full border border-white/25 bg-white/15 shadow-2xl transition-[opacity,transform] duration-200 ease-out"
        style={{
          left: 'calc(50% - 64px)',
          top: 'calc(100% - 180px)',
          opacity: 0.5,
          transform: 'scale(0.85)',
        }}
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

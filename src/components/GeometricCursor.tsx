"use client";

import { useEffect, useState, useRef } from "react";

export default function GeometricCursor() {
  const [isHovering, setIsHovering] = useState(false);
  const [isVisible, setIsVisible] = useState(false);
  const [isMobile, setIsMobile] = useState(true);

  const innerRef = useRef<HTMLDivElement | null>(null);
  const outerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    // Check if device is mobile/touch
    const mediaQuery = window.matchMedia("(pointer: coarse)");
    setIsMobile(mediaQuery.matches);

    const handleMediaChange = (e: MediaQueryListEvent) => {
      setIsMobile(e.matches);
    };

    mediaQuery.addEventListener("change", handleMediaChange);

    return () => {
      mediaQuery.removeEventListener("change", handleMediaChange);
    };
  }, []);

  useEffect(() => {
    if (isMobile) return;

    const handleMouseMove = (e: MouseEvent) => {
      if (!isVisible) setIsVisible(true);
      const x = e.clientX;
      const y = e.clientY;

      if (innerRef.current) {
        innerRef.current.style.setProperty("--cursor-x", `${x}px`);
        innerRef.current.style.setProperty("--cursor-y", `${y}px`);
      }
      if (outerRef.current) {
        outerRef.current.style.setProperty("--cursor-x", `${x}px`);
        outerRef.current.style.setProperty("--cursor-y", `${y}px`);
      }
    };

    const handleMouseLeave = () => {
      setIsVisible(false);
    };

    window.addEventListener("mousemove", handleMouseMove, { passive: true });
    document.addEventListener("mouseleave", handleMouseLeave);

    // Hover listeners
    const addHoverListeners = () => {
      const targets = document.querySelectorAll('a, button, [role="button"], .interactive-card, input, select');
      targets.forEach((target) => {
        const hoverIn = () => setIsHovering(true);
        const hoverOut = () => setIsHovering(false);
        target.addEventListener("mouseenter", hoverIn);
        target.addEventListener("mouseleave", hoverOut);
      });
    };

    addHoverListeners();

    const observer = new MutationObserver(() => {
      addHoverListeners();
    });

    observer.observe(document.body, { childList: true, subtree: true });

    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseleave", handleMouseLeave);
      observer.disconnect();
    };
  }, [isMobile, isVisible]);

  if (isMobile || !isVisible) return null;

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: `
        *, *:hover, a, button, input, select, textarea, [role="button"] {
          cursor: none !important;
        }
      `}} />
      
      {/* Central Sharp Inner Tracking Diamond */}
      <div
        ref={innerRef}
        className="fixed pointer-events-none z-[9999] w-2 h-2 bg-cyan-400 shadow-[0_0_8px_#22d3ee]"
        style={{
          left: 0,
          top: 0,
          transform: "translate3d(var(--cursor-x, -100px), var(--cursor-y, -100px), 0) translate(-50%, -50%) rotate(45deg)",
          willChange: "transform",
        }}
      />

      {/* Trailing Outer Geometric Square Ring */}
      <div
        ref={outerRef}
        className={`fixed pointer-events-none z-[9998] w-8 h-8 border transition-all ${
          isHovering
            ? "border-cyan-400 shadow-[0_0_12px_rgba(34,211,238,0.5)] bg-[#22d3ee]/5"
            : "border-cyan-500/40 bg-transparent"
        }`}
        style={{
          left: 0,
          top: 0,
          transform: `translate3d(var(--cursor-x, -100px), var(--cursor-y, -100px), 0) translate(-50%, -50%) ${
            isHovering ? "scale(1.5) rotate(90deg)" : "scale(1) rotate(0deg)"
          }`,
          willChange: "transform",
          transition: "transform 0.08s cubic-bezier(0.25, 1, 0.5, 1), border-color 0.2s, box-shadow 0.2s, background-color 0.2s",
        }}
      />
    </>
  );
}

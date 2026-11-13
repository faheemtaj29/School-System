"use client";

import { useEffect, useState } from "react";

export type HomeSlide = { imageUrl: string; title: string; subtitle?: string; credit?: string };

export default function HomeSlider({ slides }: { slides: HomeSlide[] }) {
  const [active, setActive] = useState(0);
  useEffect(() => {
    if (slides.length < 2) return;
    const timer = window.setInterval(() => setActive((index) => (index + 1) % slides.length), 6500);
    return () => window.clearInterval(timer);
  }, [slides.length]);
  if (!slides.length) return null;
  return <div className="site-photo-slider" aria-label="School photo gallery">
    {slides.map((slide, index) => <div className={`site-photo-slide${index === active ? " active" : ""}`} key={`${slide.imageUrl}-${index}`} aria-hidden={index !== active}>
      {/* Admins can use their own photo URLs, so remote hosts are not known at build time. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={slide.imageUrl} alt={slide.title} loading={index === 0 ? "eager" : "lazy"} />
      <div className="site-photo-caption"><strong>{slide.title}</strong>{slide.subtitle ? <span>{slide.subtitle}</span> : null}</div>
      {slide.credit ? <small className="site-photo-credit">{slide.credit}</small> : null}
    </div>)}
    {slides.length > 1 ? <div className="site-slide-controls">
      <button type="button" onClick={() => setActive((active - 1 + slides.length) % slides.length)} aria-label="Previous photo">‹</button>
      <span>{active + 1} / {slides.length}</span>
      <button type="button" onClick={() => setActive((active + 1) % slides.length)} aria-label="Next photo">›</button>
    </div> : null}
  </div>;
}

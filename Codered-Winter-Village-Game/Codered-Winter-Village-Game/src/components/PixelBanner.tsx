import React from 'react';

export const PixelBanner: React.FC<{ className?: string }> = ({ className }) => (
  <div className={`pixel-banner${className ? ` ${className}` : ''}`} aria-hidden="true">
    <i className="pixel-banner-hills" />
    <i className="pixel-banner-clouds" />
    <i className="pixel-banner-ground" />
    <div className="pixel-banner-walker" />
    <div className="pixel-banner-cow" />
    <div className="pixel-banner-walker-back" />
    <div className="pixel-banner-chicken" />
  </div>
);

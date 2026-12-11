import React from 'react';

export const InteractiveBackground: React.FC = () => {
  return (
    <div className="fixed inset-0 pointer-events-none -z-50 overflow-hidden select-none bg-[#f8fafc]">
      {/* Architectural top radial wash */}
      <div
        className="absolute inset-x-0 top-0 h-[620px]"
        style={{
          background:
            'radial-gradient(ellipse 75% 55% at 50% -10%, rgba(79, 70, 229, 0.09), rgba(14, 165, 233, 0.04) 55%, transparent 100%)',
        }}
      />

      {/* Precision grid with radial mask */}
      <div className="absolute inset-0 bg-grid-pattern" />

      {/* Subtle bottom horizon fade */}
      <div
        className="absolute inset-x-0 bottom-0 h-48"
        style={{
          background: 'linear-gradient(to top, rgba(248, 250, 252, 0.9), transparent)',
        }}
      />
    </div>
  );
};

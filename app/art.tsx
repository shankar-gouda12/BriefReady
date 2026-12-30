import { memo } from "react";
export function Brand() {
  return (
    <svg viewBox="0 0 40 40" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="fold" x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#e6dbff" />
          <stop offset=".52" stopColor="#a888ff" />
          <stop offset="1" stopColor="#6c36ff" />
        </linearGradient>
      </defs>
      <path d="M2 27 20 17l18 10-18 10z" fill="#6c45ec" />
      <path
        d="M2 20 20 10l18 10-18 10z"
        fill="#ae8bff"
        stroke="#0c0c16"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M2 13 20 3l18 10-18 10z"
        fill="url(#fold)"
        stroke="#0c0c16"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="m13 13 5 3 9-6"
        stroke="#241742"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

// A deterministic, server-rendered field of illuminated contour lines.
export const Aurora = memo(function Aurora() {
  return (
    <div className="aurora" aria-hidden="true">
      <svg viewBox="0 0 1440 520" preserveAspectRatio="none">
        <defs>
          <linearGradient id="ribbon">
            <stop stopColor="#7954ff" />
            <stop offset=".11" stopColor="#bd9fff" />
            <stop offset=".24" stopColor="#7744ff" />
            <stop offset=".45" stopColor="#673af7" stopOpacity="0" />
            <stop offset=".56" stopColor="#673af7" stopOpacity="0" />
            <stop offset=".74" stopColor="#6441ff" />
            <stop offset=".89" stopColor="#ae87ff" />
            <stop offset="1" stopColor="#745eff" />
          </linearGradient>
          <g id="waves" fill="none" stroke="url(#ribbon)">
            {Array.from({ length: 64 }, (_, i) => {
              const t = i / 63;
              return (
                <path
                  key={i}
                  opacity={0.14 + 0.47 * (1 - t) ** 4}
                  strokeWidth={i % 12 === 0 ? 1.5 : 0.85}
                  d={`M-5 ${87 + t * 221} C 154 ${63 + t * 144} 205 ${327 - t * 354} 475 ${259 + t * 124} S 785 282 966 ${276 + t * 47} C 1190 ${243 - t * 287} 1262 ${101 + t * 166} 1445 ${74 + t * 142}`}
                />
              );
            })}
            {Array.from({ length: 30 }, (_, i) => (
              <path
                key={i}
                strokeWidth=".8"
                opacity={0.065 + i * 0.006}
                d={`M-5 ${148 + i * 3} Q 85 ${87 + i * 6} 257 ${185 - i * 1.7} T 605 322 H 840 Q 1020 142 1150 ${187 - i * 1.9} T 1445 ${52 + i * 8}`}
              />
            ))}
          </g>
        </defs>
        <use href="#waves" className="bloom" />
        <use href="#waves" />
        {Array.from({ length: 240 }, (_, i) => {
          const x = (i * 337.42) % 1440,
            y = (i * i * 27.37 + 83 * i) % 420;
          if (x > 400 && x < 1040 && y < 190) return null;
          return (
            <circle
              key={i}
              cx={x.toFixed(1)}
              cy={y.toFixed(1)}
              r={i % 10 === 0 ? 1.5 : 0.75}
              fill="#dad2ff"
              opacity={((i % 7) + 1) / 10}
            />
          );
        })}
      </svg>
    </div>
  );
});

/** Exact office map SVG from https://www.exlathena.com/contact */
export function ContactMap() {
  return (
    <div className="contact-map" aria-label="Office map">
      <svg viewBox="0 0 320 180" className="contact-map-svg">
        <rect width="320" height="180" rx="12" fill="#061828" />
        <g
          fill="rgba(155,184,212,0.2)"
          stroke="rgba(155,184,212,0.35)"
          strokeWidth="0.8"
        >
          <path d="M130 30 C145 35, 155 55, 152 80 C148 110, 138 135, 145 160 C130 165, 118 145, 115 120 C110 90, 118 50, 130 30 Z" />
          <path d="M155 115 C175 110, 205 120, 235 115 C255 112, 275 125, 285 140 C290 150, 280 160, 260 158 C235 156, 205 150, 180 145 C165 140, 155 130, 155 115 Z" />
        </g>
        <g
          fill="none"
          stroke="#9BB8D4"
          strokeWidth="1"
          strokeDasharray="3 4"
          className="map-arcs"
        >
          <path d="M125 70 C145 55, 190 70, 230 120" />
          <path d="M138 115 C170 100, 200 110, 230 120" />
          <path d="M125 70 C130 90, 134 105, 138 115" />
        </g>
        <g>
          <circle
            cx="125"
            cy="70"
            r="10"
            className="map-ping"
            fill="rgba(155,184,212,0.25)"
          />
          <circle cx="125" cy="70" r="4" fill="#fff" />
          <text
            x="125"
            y="58"
            textAnchor="middle"
            fill="#fff"
            fontSize="8"
            fontWeight="700"
          >
            Mumbai
          </text>
        </g>
        <g>
          <circle
            cx="138"
            cy="115"
            r="10"
            className="map-ping"
            fill="rgba(155,184,212,0.25)"
          />
          <circle cx="138" cy="115" r="4" fill="#fff" />
          <text x="155" y="118" fill="#fff" fontSize="8" fontWeight="700">
            Chennai
          </text>
        </g>
        <g>
          <circle
            cx="230"
            cy="120"
            r="12"
            className="map-ping"
            fill="rgba(155,184,212,0.3)"
          />
          <circle cx="230" cy="120" r="5" fill="#9BB8D4" />
          <text
            x="230"
            y="108"
            textAnchor="middle"
            fill="#C5D5E8"
            fontSize="8"
            fontWeight="700"
          >
            Kuala Lumpur
          </text>
        </g>
      </svg>
    </div>
  );
}

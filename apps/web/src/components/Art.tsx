import { MapPin } from "lucide-react";
export function Art({ name }: { name: string }) {
  const index = [
    "Ейфелева",
    "Тріумфальна",
    "Тюїльрі",
    "Лувр",
    "Собор",
  ].findIndex((s) => name.includes(s));
  if (index < 0)
    return (
      <div className="art">
        <MapPin />
      </div>
    );
  return (
    <svg className="art" viewBox="0 0 84 84" aria-hidden>
      <rect
        width="84"
        height="84"
        fill={["#97cbe0", "#fed7a0", "#b8dadd", "#9fb8db", "#f2b699"][index]}
      />
      <circle cx={index === 1 ? 62 : 21} cy="23" r="12" fill="#fff1bf" />
      <path
        fill="#fff"
        opacity=".75"
        d="M0 32h33q-3-6-9-4-6-10-13-1-8-3-11 5M53 16h31V9q-7-4-10 2-10-6-12 2z"
      />
      <path fill="#768579" d="M0 63Q10 42 30 58T84 51V84H0" />
      {index === 0 ? (
        <g fill="#493934">
          <path
            d="M40 9h4q1 39 22 66H55q-12-24-26 0H18Q39 49 40 9M42 32l-6 22h12z"
            fillRule="evenodd"
          />
          <path d="M41 3h2v10h-2M32 41h20v3H32M26 56h32v4H26" />
          <path
            d="M0 84V58q12-29 23 3l-8 15h56l-7-18q15-22 20-6v32"
            fill="#325745"
          />
        </g>
      ) : index === 1 ? (
        <g>
          <path fill="#85543b" d="M13 28l13-8 46 6v46H13" />
          <path fill="#f7e1b4" d="M10 24h50v48H46V51a11 11 0 0 0-22 0v21H10" />
          <path
            stroke="#c99869"
            strokeWidth="4"
            d="M8 33h54M17 46v16m36 0V46M7 69h18m20 0h17"
          />
        </g>
      ) : index === 2 ? (
        <g>
          <path fill="#f9cf9b" d="M0 84l39-34h6l39 34" />
          {[3, 17, 27, 57, 67, 81].map((x, i) => (
            <g key={x}>
              <path d={"M" + x + " 35v26"} stroke="#654" />
              <circle
                cx={x}
                cy={i === 2 || i === 3 ? 41 : 35}
                r={i === 2 || i === 3 ? 9 : 16}
                fill={i % 2 ? "#54784b" : "#789346"}
              />
            </g>
          ))}
          <ellipse cx="42" cy="70" rx="30" ry="6" fill="#78babb" />
          <path stroke="white" strokeWidth="2" d="M42 70V45m-6 20q6-18 12 0" />
        </g>
      ) : index === 3 ? (
        <g>
          <path fill="#605254" d="M0 35h84v49H0" />
          <path stroke="#e9ba84" strokeWidth="20" d="M0 51h84" />
          <path d="M4 73L42 25l38 48" fill="#5394aa" stroke="#fff" />
          <path
            d="M13 62h58M22 50h40M32 38h20M42 25v48L31 39l-9 34m20 0 11-34 9 34"
            stroke="white"
            fill="none"
          />
        </g>
      ) : (
        <g fill="#f1cc97">
          <path d="M12 21h19v15h16V21h19v53H12" />
          <circle cx="39" cy="49" r="9" fill="#735444" />
          {[17, 25, 52, 60].map((x) => (
            <path
              key={x}
              stroke="#735444"
              strokeWidth="4"
              d={"M" + x + " 26v12m0 24v12"}
            />
          ))}
        </g>
      )}
    </svg>
  );
}

import { GlassCard } from "@/components/GlassCard";
import { GlassPanel } from "@/components/GlassPanel";
import {
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  Lightbulb,
  Mail,
  Megaphone,
  Users,
} from "lucide-react";

const STATS = [
  { label: "Active campaigns", value: "6", icon: Megaphone },
  { label: "Enquiries", value: "148", icon: Mail },
  { label: "Reach", value: "24.5k", icon: Users },
] as const;

const AGENT_ACTIVITY = [
  { agent: "Market Research", action: "Added 3 competitor notes", time: "2m ago" },
  { agent: "Content Creation", action: "Drafted 4 festival posts", time: "14m ago" },
  { agent: "Compliance Guardian", action: "Flagged 1 claim for review", time: "26m ago" },
  { agent: "Analytics", action: "Weekly summary prepared", time: "1h ago" },
] as const;

const RECOMMENDATIONS = [
  "Review the flagged claim in the diabetes awareness post before scheduling.",
  "Diwali check-up campaign is ready for your approval.",
  "Move the pharmacy refill reminder to Tuesday — opens historically dip on Mondays.",
] as const;

// Inline SVG performance chart — demo data, 8 weeks of enquiries.
const CHART_POINTS = [18, 24, 21, 32, 28, 41, 38, 52];

function PerformanceChart() {
  const width = 560;
  const height = 200;
  const padding = 8;
  const max = Math.max(...CHART_POINTS);
  const min = Math.min(...CHART_POINTS);
  const range = max - min || 1;

  const coords = CHART_POINTS.map((value, i) => {
    const x = padding + (i * (width - padding * 2)) / (CHART_POINTS.length - 1);
    const y =
      height - padding - ((value - min) / range) * (height - padding * 2);
    return [x, y] as const;
  });

  const linePath = coords
    .map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`)
    .join(" ");
  const areaPath = `${linePath} L${coords[coords.length - 1][0].toFixed(1)},${height} L${coords[0][0].toFixed(1)},${height} Z`;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label="Line chart of weekly enquiries over 8 weeks, rising from 18 to 52. Demo data."
      className="h-auto w-full"
      preserveAspectRatio="none"
    >
      <defs>
        <linearGradient id="chartFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#38E1FF" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#38E1FF" stopOpacity="0" />
        </linearGradient>
      </defs>
      {[0.25, 0.5, 0.75].map((f) => (
        <line
          key={f}
          x1="0"
          x2={width}
          y1={height * f}
          y2={height * f}
          stroke="rgba(255,255,255,0.07)"
          strokeWidth="1"
        />
      ))}
      <path d={areaPath} fill="url(#chartFill)" />
      <path
        d={linePath}
        fill="none"
        stroke="#38E1FF"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {coords.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="3" fill="#070A18" stroke="#38E1FF" strokeWidth="2" />
      ))}
    </svg>
  );
}

export function DashboardSection() {
  return (
    <section
      id="platform"
      className="px-6 py-20 md:py-28"
      aria-labelledby="dashboard-heading"
    >
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <p className="text-xs font-medium tracking-[0.2em] text-accent">
              DASHBOARD
            </p>
            <h2
              id="dashboard-heading"
              className="mt-4 text-3xl font-semibold tracking-tight text-ink sm:text-4xl"
            >
              Everything in one calm view.
            </h2>
            <p className="mt-4 text-base leading-relaxed text-muted">
              Campaigns, enquiries and agent activity side by side — so you always
              know what is waiting on you.
            </p>
          </div>
          <span className="rounded-full border border-glass-border bg-white/[0.05] px-3 py-1 text-[11px] font-semibold uppercase tracking-widest text-muted">
            Demo data
          </span>
        </div>

        <GlassPanel accent className="mt-12" aria-label="Dashboard preview with demo data">
          {/* Window chrome */}
          <div className="flex items-center gap-2 border-b border-glass-border pb-4" aria-hidden="true">
            <span className="h-2.5 w-2.5 rounded-full bg-white/20" />
            <span className="h-2.5 w-2.5 rounded-full bg-white/20" />
            <span className="h-2.5 w-2.5 rounded-full bg-white/20" />
            <span className="ml-3 text-xs text-muted">MediGrowth AI — Overview</span>
          </div>

          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {STATS.map((stat) => (
              <GlassCard key={stat.label} className="!p-4">
                <div className="flex items-center justify-between">
                  <p className="text-xs uppercase tracking-widest text-muted">
                    {stat.label}
                  </p>
                  <stat.icon size={15} className="text-accent" aria-hidden="true" />
                </div>
                <p className="mt-2 text-2xl font-semibold text-ink">{stat.value}</p>
              </GlassCard>
            ))}
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-[1.5fr_1fr]">
            {/* Chart */}
            <GlassCard className="!p-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <BarChart3 size={16} className="text-accent" aria-hidden="true" />
                  <h3 className="text-sm font-semibold text-ink">
                    Enquiries per week
                  </h3>
                </div>
                <span className="text-xs text-muted">Last 8 weeks</span>
              </div>
              <div className="mt-4">
                <PerformanceChart />
              </div>
              <div className="mt-2 flex justify-between text-[10px] uppercase tracking-wider text-muted">
                <span>Week 1</span>
                <span>Week 8</span>
              </div>
            </GlassCard>

            {/* Agent activity */}
            <GlassCard className="!p-5">
              <div className="flex items-center gap-2">
                <CheckCircle2 size={16} className="text-accent" aria-hidden="true" />
                <h3 className="text-sm font-semibold text-ink">Agent activity</h3>
              </div>
              <ul className="mt-4 space-y-3">
                {AGENT_ACTIVITY.map((item) => (
                  <li
                    key={item.action}
                    className="flex items-start justify-between gap-3 border-b border-glass-border pb-3 last:border-0 last:pb-0"
                  >
                    <div>
                      <p className="text-[13px] font-medium text-ink">{item.agent}</p>
                      <p className="text-xs text-muted">{item.action}</p>
                    </div>
                    <span className="shrink-0 text-[11px] text-muted">{item.time}</span>
                  </li>
                ))}
              </ul>
            </GlassCard>
          </div>

          {/* Recommendations */}
          <div className="mt-4">
            <div className="flex items-center gap-2">
              <Lightbulb size={16} className="text-accent" aria-hidden="true" />
              <h3 className="text-sm font-semibold text-ink">
                Recommendations waiting for you
              </h3>
            </div>
            <ul className="mt-3 grid gap-3 md:grid-cols-3">
              {RECOMMENDATIONS.map((item) => (
                <li
                  key={item}
                  className="flex gap-2 rounded-[14px] border border-glass-border bg-white/[0.04] p-4 text-[13px] leading-relaxed text-ink"
                >
                  <ArrowUpRight
                    size={14}
                    className="mt-0.5 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </GlassPanel>
      </div>
    </section>
  );
}

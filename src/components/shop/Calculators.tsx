"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";

/* Copper, PVC-insulated cable clipped direct: approximate current ratings (A)
   and voltage drop (mV per amp per metre). Typical published values, rounded.
   [size mm², rating single-phase, rating three-phase, mV/A/m single, mV/A/m three] */
const CABLES: [number, number, number, number, number][] = [
  [1.0, 15.5, 13.5, 44, 38],
  [1.5, 20, 17.5, 29, 25],
  [2.5, 27, 24, 18, 15],
  [4, 37, 32, 11, 9.5],
  [6, 47, 41, 7.3, 6.4],
  [10, 65, 57, 4.4, 3.8],
  [16, 87, 76, 2.8, 2.4],
  [25, 114, 96, 1.75, 1.5],
  [35, 141, 119, 1.25, 1.1],
  [50, 182, 144, 0.93, 0.81],
  [70, 234, 184, 0.63, 0.55],
  [95, 284, 223, 0.46, 0.41],
  [120, 330, 259, 0.36, 0.33],
  [150, 381, 299, 0.29, 0.26],
];
const BREAKERS = [6, 10, 16, 20, 25, 32, 40, 50, 63, 80, 100, 125];

const n = (v: string) => {
  const x = Number(v);
  return Number.isFinite(x) && x > 0 ? x : null;
};
const fmt = (x: number, d = 1) => x.toLocaleString("en-GH", { maximumFractionDigits: d });

export function Calculators() {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <CableCalc />
      <BackupCalc />
      <SolarCalc />
      <InverterCalc />
    </div>
  );
}

function Card({ id, title, intro, children }: { id: string; title: string; intro: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="card card-p6 scroll-mt-28">
      <h2 id={`${id}-title`} className="font-display text-xl font-bold text-white">
        {title}
      </h2>
      <p className="mt-1 text-sm text-mist-400">{intro}</p>
      <div className="mt-5">{children}</div>
    </section>
  );
}

function Field({
  label,
  value,
  onChange,
  suffix,
  hint,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  suffix?: string;
  hint?: string;
}) {
  return (
    <label className="block">
      <span className="text-sm font-semibold text-mist-200">{label}</span>
      <span className="mt-1 flex items-center rounded-lg border border-white/10 bg-ink-950/70 focus-within:border-volt-400/60">
        <input
          inputMode="decimal"
          value={value}
          onChange={(e) => onChange(e.target.value.replace(/[^\d.]/g, ""))}
          className="h-11 w-full bg-transparent px-3 text-base text-white focus:outline-none sm:text-sm"
        />
        {suffix && <span className="pr-3 text-sm text-mist-400">{suffix}</span>}
      </span>
      {hint && <span className="mt-1 block text-xs text-mist-500">{hint}</span>}
    </label>
  );
}

function Choice<T extends string>({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
}) {
  return (
    <fieldset>
      <legend className="text-sm font-semibold text-mist-200">{label}</legend>
      <div className="mt-1 flex flex-wrap gap-2">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            aria-pressed={value === o.value}
            onClick={() => onChange(o.value)}
            className={`h-11 rounded-lg border px-3 text-sm font-semibold ${
              value === o.value ? "border-buy bg-buy text-on-buy" : "border-white/15 text-mist-200 hover:bg-white/5"
            }`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

function Result({ children, shop }: { children: ReactNode; shop?: { href: string; label: string } }) {
  return (
    <div className="mt-5 rounded-xl border border-instock/30 bg-instock/10 p-4" role="status" aria-live="polite">
      <div className="text-sm text-mist-100">{children}</div>
      {shop && (
        <Link href={shop.href} className="link-accent mt-2 text-sm">
          {shop.label}
        </Link>
      )}
    </div>
  );
}

function CableCalc() {
  const [watts, setWatts] = useState("3000");
  const [length, setLength] = useState("20");
  const [phase, setPhase] = useState<"1" | "3">("1");
  const [drop, setDrop] = useState<"3" | "5">("5");

  const w = n(watts);
  const len = n(length);
  const volts = phase === "1" ? 230 : 400;
  const current = w ? (phase === "1" ? w / volts : w / (Math.sqrt(3) * volts)) : null;
  const breaker = current ? BREAKERS.find((b) => b >= current * 1.25) ?? null : null;
  const cable =
    current && len && breaker
      ? CABLES.find(([, r1, r3, v1, v3]) => {
          const rating = phase === "1" ? r1 : r3;
          const mv = phase === "1" ? v1 : v3;
          const vd = (mv * current * len) / 1000;
          return rating >= breaker && vd <= (Number(drop) / 100) * volts;
        }) ?? null
      : null;
  const vdPct =
    cable && current && len ? ((phase === "1" ? cable[3] : cable[4]) * current * len) / 1000 / volts * 100 : null;

  return (
    <Card id="cable" title="Cable and breaker size" intro="For a single circuit on copper PVC cable.">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Total load" value={watts} onChange={setWatts} suffix="W" />
        <Field label="Cable length (one way)" value={length} onChange={setLength} suffix="m" />
        <Choice
          label="Supply"
          value={phase}
          onChange={setPhase}
          options={[
            { value: "1", label: "Single-phase 230 V" },
            { value: "3", label: "Three-phase 400 V" },
          ]}
        />
        <Choice
          label="Circuit"
          value={drop}
          onChange={setDrop}
          options={[
            { value: "3", label: "Lighting (3% drop)" },
            { value: "5", label: "Power (5% drop)" },
          ]}
        />
      </div>
      {current && (
        <Result
          shop={
            cable && breaker
              ? { href: `/shop?q=${encodeURIComponent(`${breaker}A MCB`)}`, label: `Shop ${breaker}A breakers and ${cable[0]} mm² cable` }
              : undefined
          }
        >
          <p>
            Load current: <strong>{fmt(current)} A</strong>
          </p>
          {breaker ? (
            <p className="mt-1">
              Breaker: <strong>{breaker} A MCB</strong> (C-curve for general use, D-curve for motors)
            </p>
          ) : (
            <p className="mt-1">This load is above 125 A. Please ask us to size it.</p>
          )}
          {cable ? (
            <p className="mt-1">
              Cable: <strong>{cable[0]} mm²</strong>
              {vdPct !== null && <> (voltage drop about {fmt(vdPct)}%)</>}
            </p>
          ) : (
            breaker && <p className="mt-1">No standard size up to 150 mm² fits this length. Please ask us.</p>
          )}
        </Result>
      )}
    </Card>
  );
}

function BackupCalc() {
  const [load, setLoad] = useState("500");
  const [volts, setVolts] = useState("12");
  const [ah, setAh] = useState("200");
  const [count, setCount] = useState("1");
  const [type, setType] = useState<"lithium" | "lead">("lithium");

  const l = n(load);
  const v = n(volts);
  const a = n(ah);
  const c = n(count);
  const usable = type === "lithium" ? 0.9 : 0.5;
  const hours = l && v && a && c ? (v * a * c * usable * 0.9) / l : null;

  return (
    <Card id="backup" title="Battery backup time" intro="How long a battery bank can run your load through an inverter.">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Load to run" value={load} onChange={setLoad} suffix="W" hint="e.g. fridge, lights, TV, router" />
        <Field label="Battery voltage" value={volts} onChange={setVolts} suffix="V" />
        <Field label="Battery capacity" value={ah} onChange={setAh} suffix="Ah" />
        <Field label="Number of batteries" value={count} onChange={setCount} />
        <div className="sm:col-span-2">
          <Choice
            label="Battery type"
            value={type}
            onChange={setType}
            options={[
              { value: "lithium", label: "Lithium (LiFePO4)" },
              { value: "lead", label: "Lead-acid / gel / tubular" },
            ]}
          />
        </div>
      </div>
      {hours !== null && (
        <Result shop={{ href: "/shop?dept=solar&sub=batteries", label: "Shop batteries" }}>
          <p>
            Backup time: <strong>about {hours >= 1 ? `${fmt(hours)} hours` : `${Math.round(hours * 60)} minutes`}</strong>
          </p>
          <p className="mt-1 text-xs text-mist-300">
            Uses {Math.round(usable * 100)}% of the battery and 90% inverter efficiency.
          </p>
        </Result>
      )}
    </Card>
  );
}

function SolarCalc() {
  const [kwh, setKwh] = useState("6");
  const [sun, setSun] = useState("5");
  const [panel, setPanel] = useState("450");

  const e = n(kwh);
  const s = n(sun);
  const p = n(panel);
  const pvKw = e && s ? e / (s * 0.75) : null;
  const panels = pvKw && p ? Math.ceil((pvKw * 1000) / p) : null;

  return (
    <Card id="solar" title="Solar system size" intro="Panels needed for the energy you use each day.">
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Energy per day" value={kwh} onChange={setKwh} suffix="kWh" hint="Your meter or bill shows this" />
        <Field label="Sun hours" value={sun} onChange={setSun} suffix="h" hint="About 4.5 to 5.5 in Ghana" />
        <Field label="Panel size" value={panel} onChange={setPanel} suffix="W" />
      </div>
      {pvKw && (
        <Result shop={{ href: "/shop?dept=solar", label: "Shop solar and backup power" }}>
          <p>
            Solar array: <strong>about {fmt(pvKw)} kW</strong>
            {panels && (
              <>
                {" "}
                ({panels} × {p} W panels)
              </>
            )}
          </p>
          <p className="mt-1 text-xs text-mist-300">Allows 25% for heat, dust, wiring and inverter losses.</p>
        </Result>
      )}
    </Card>
  );
}

function InverterCalc() {
  const [peak, setPeak] = useState("2000");
  const [motor, setMotor] = useState<"no" | "yes">("no");

  const p = n(peak);
  const kva = p ? ((p / 0.8) * (motor === "yes" ? 1.5 : 1.25)) / 1000 : null;
  const sizes = [1, 1.5, 2, 3, 3.5, 5, 6, 8, 10, 12, 15];
  const pick = kva ? sizes.find((x) => x >= kva) ?? null : null;

  return (
    <Card id="inverter" title="Inverter or generator size" intro="For everything you want running at the same time.">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Total load at once" value={peak} onChange={setPeak} suffix="W" />
        <Choice
          label="Includes a pump, fridge or AC?"
          value={motor}
          onChange={setMotor}
          options={[
            { value: "no", label: "No" },
            { value: "yes", label: "Yes" },
          ]}
        />
      </div>
      {kva && (
        <Result shop={{ href: "/shop?dept=solar&sub=inverters", label: "Shop inverters" }}>
          <p>
            Size: <strong>{pick ? `${pick} kVA` : `${fmt(kva)} kVA or more`}</strong> (needs at least {fmt(kva)} kVA)
          </p>
          <p className="mt-1 text-xs text-mist-300">
            Uses a 0.8 power factor and {motor === "yes" ? "50% headroom for motor start-up" : "25% headroom"}.
          </p>
        </Result>
      )}
    </Card>
  );
}

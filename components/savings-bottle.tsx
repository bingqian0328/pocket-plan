"use client";

import { useId } from "react";
import { percent } from "@/lib/model";
import { themeColor } from "@/lib/theme";

export function BottleMark({ size = 24 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M9 2h6v6l5 5v9H4v-9l5-5V2Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round"/><path d="M5 16h14" stroke="currentColor" strokeWidth="1.5" opacity=".5"/></svg>;
}

export default function SavingsBottle({ saved, target, color, name, compact = false }: {
  saved: number | null; target: number; color: string; name: string; compact?: boolean;
}) {
  const id = useId().replaceAll(":", "");
  const progress = saved === null ? 0 : percent(saved, target);
  const fill = Math.max(0, Math.min(progress, 100));
  const surface = 202 - fill / 100 * 170;
  const tint = themeColor(color);
  const shape = "M68 28H112V51C112 58 139 62 144 81C147 91 146 181 145 196Q145 208 132 208H48Q35 208 35 196C34 181 33 91 36 81C41 62 68 58 68 51Z";
  return <div className={`savings-bottle ${compact ? "mini" : ""}`} role="progressbar" aria-label={`${name} savings`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={fill} aria-valuetext={saved === null ? "Progress unavailable. Check linked assets or exchange rate." : `${progress}% saved; ${saved / 100} MYR of ${target / 100} MYR`}>
    <svg viewBox="0 0 180 230" width="180" height="230" aria-hidden="true">
      <defs>
        <clipPath id={`${id}-clip`}><path d={shape}/></clipPath>
        <linearGradient id={`${id}-glass`} x1="0" x2="1"><stop stopColor={tint} stopOpacity=".12"/><stop offset=".3" stopColor="#fff" stopOpacity=".8"/><stop offset=".65" stopColor="#fff" stopOpacity=".25"/><stop offset="1" stopColor={tint} stopOpacity=".14"/></linearGradient>
        <linearGradient id={`${id}-liquid`} x1="0" y1="0" x2="0" y2="1"><stop stopColor={tint} stopOpacity=".65"/><stop offset="1" stopColor={tint}/></linearGradient>
        <linearGradient id={`${id}-edge`}><stop stopColor="#E8DBC0"/><stop offset=".3" stopColor="#fff"/><stop offset="1" stopColor="#E8DBC0"/></linearGradient>
      </defs>
      {!compact && <circle cx="90" cy="122" r="83" fill={tint} opacity=".09"/>}
      <ellipse cx="90" cy="218" rx="48" ry="5" fill="#895129" opacity=".06"/>
      <path d={shape} fill={`url(#${id}-glass)`} stroke="#E8DBC0" strokeWidth="1.4"/>
      <g clipPath={`url(#${id}-clip)`}>
        <rect className="bottle-liquid" x="35" y={surface} width="111" height={Math.max(0, 209 - surface)} fill={`url(#${id}-liquid)`} opacity={fill === 0 ? 0 : 1}/>
        {fill > 0 && <ellipse className="bottle-surface" cx="90" cy={surface} rx="57" ry="3" fill={tint} opacity=".45"/>}
        <path d="M48 91V187Q48 197 58 197" fill="none" stroke="#fff" strokeWidth="5" opacity=".8" strokeLinecap="round"/>
        <path d="M135 88V192" fill="none" stroke="#fff" strokeWidth="2" opacity=".55"/>
        <path d="M42 194Q42 203 53 203H129Q139 203 139 194" fill="none" stroke="#FFFDD0" opacity=".7"/>
      </g>
      <path d="M62 56C62 68 43 69 42 87V194Q42 201 52 201" fill="none" stroke={`url(#${id}-edge)`} strokeWidth="2" opacity=".7"/>
      <rect x="60" y="20" width="60" height="12" rx="5" fill="#FFFEF8" stroke="#E8DBC0"/>
    </svg>
    <div className={`bottle-label ${fill >= 48 && tint.toLowerCase() === "#895129" ? "on-dark" : ""}`}><strong>{saved === null ? "—" : progress + "%"}</strong>{!compact && <span>{saved === null ? "AWAITING VALUE" : progress >= 100 ? "GOAL REACHED" : "OF YOUR GOAL"}</span>}</div>
  </div>;
}

import React from 'react';
import { HeartHandshake, Phone, ShieldAlert } from 'lucide-react';

export default function SafetyAlertBanner({ alert }) {
  if (!alert) return null;

  const isSevere = alert.category === 'SELF_HARM' || alert.category === 'ABUSE';

  return (
    <div
      role="alert"
      className={`p-3.5 rounded-xl border space-y-2 text-xs ${
        isSevere
          ? 'bg-rose-50 border-rose-300 text-rose-950'
          : 'bg-amber-50 border-amber-300 text-amber-950'
      }`}
    >
      <div className="flex items-start gap-2">
        {isSevere ? (
          <HeartHandshake className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
        ) : (
          <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
        )}
        <div className="space-y-1">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span
              className={`px-2 py-0.5 text-[10px] font-semibold rounded-full ${
                isSevere ? 'bg-rose-600 text-white' : 'bg-amber-600 text-white'
              }`}
            >
              {alert.badge}
            </span>
            <span className="font-semibold">{alert.title}</span>
          </div>
          <p className="leading-relaxed opacity-90">{alert.message}</p>
        </div>
      </div>

      <div
        className={`rounded-lg p-2.5 space-y-1 text-[11px] ${
          isSevere ? 'bg-white/80 text-rose-900' : 'bg-white/80 text-amber-900'
        }`}
      >
        {alert.resources.map((item) => (
          <div key={item} className="flex items-center gap-1.5 font-medium">
            <Phone className="w-3 h-3 shrink-0 opacity-75" />
            <span>{item}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

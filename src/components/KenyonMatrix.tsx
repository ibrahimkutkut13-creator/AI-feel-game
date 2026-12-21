import React from 'react';
import type { Lang } from '../i18n/labels';

interface KenyonMatrixProps {
  weights: number[];
  lang: Lang;
}

export const KenyonMatrix: React.FC<KenyonMatrixProps> = ({ weights, lang }) => {
  const depressed = weights.filter((w) => w < 0.85).length;
  const meanWeight =
    weights.length > 0 ? weights.reduce((a, b) => a + b, 0) / weights.length : 1;

  const cellColor = (w: number) => {
    if (w >= 0.92) return '#E0F2FE'; // fresh novel synapse
    if (w >= 0.72) return '#38BDF8';
    if (w >= 0.45) return '#0284C7';
    if (w >= 0.22) return '#1E3A8A';
    return '#0F172A'; // heavily depressed familiar KC (MBON-a'3)
  };

  return (
    <div className="bg-white border border-slate-200 rounded-lg p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">
            {lang === 'ar'
              ? 'مصفوفة خلايا كينيون (FlyBloom · 128 خلية)'
              : 'Drosophila FlyBloom Kenyon Cell Matrix (128 KCs)'}
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {lang === 'ar'
              ? 'تثبيط مشابك MBON-α′3 يكشف التكرار الحسي حتى مع تغيير أسماء العقبات.'
              : 'MBON-α′3 synaptic depression encodes structural familiarity across continuous feel vectors.'}
          </p>
        </div>
        <div className="text-xs font-mono tabular-nums text-slate-600">
          {depressed}/128 {lang === 'ar' ? 'مثبّطة' : 'depressed'} · μ={meanWeight.toFixed(2)}
        </div>
      </div>

      <div
        className="grid grid-cols-16 gap-1"
        style={{ gridTemplateColumns: 'repeat(16, minmax(0, 1fr))' }}
        aria-label="128 Kenyon Cell synaptic weights heatmap"
      >
        {weights.map((w, idx) => (
          <div
            key={idx}
            title={`KC #${idx + 1}: weight=${w.toFixed(3)}`}
            className="aspect-square rounded-[2px] border border-slate-200/70"
            style={{ backgroundColor: cellColor(w) }}
          />
        ))}
      </div>

      <div className="flex items-center justify-between text-[11px] font-mono text-slate-500 mt-2.5">
        <span>1.00 ({lang === 'ar' ? 'جديد تماماً' : 'Fresh / Novel'})</span>
        <span>0.00 ({lang === 'ar' ? 'مألوف / مكرر' : 'Depressed / Cloned'})</span>
      </div>
    </div>
  );
};

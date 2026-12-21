import type { PersonaKey, RegimeType, RhythmVerdict } from '../engine/types';

export type Lang = 'en' | 'ar';

export const REGIME_META: Record<
  RegimeType,
  { label: string; labelAr: string; color: string; bg: string; text: string }
> = {
  FLOW_PEAK: {
    label: 'Flow Peak',
    labelAr: 'ذروة التدفق',
    color: '#059669',
    bg: '#ECFDF5',
    text: '#065F46',
  },
  BREAKTHROUGH_RELIEF: {
    label: 'Breakthrough Relief',
    labelAr: 'انفراجة النصر',
    color: '#0284C7',
    bg: '#F0F9FF',
    text: '#075985',
  },
  CLUTCH_TENSION: {
    label: 'Clutch Tension',
    labelAr: 'توتر اللحظة الحاسمة',
    color: '#7C3AED',
    bg: '#F5F3FF',
    text: '#5B21B6',
  },
  TRANSITION_ENGAGED: {
    label: 'Engaged Transition',
    labelAr: 'انتقال نشط',
    color: '#64748B',
    bg: '#F1F5F9',
    text: '#334155',
  },
  GOOD_STRUGGLE: {
    label: 'Good Struggle',
    labelAr: 'كفاح عادل',
    color: '#D97706',
    bg: '#FFFBEB',
    text: '#92400E',
  },
  AUTOPILOT_GRIND: {
    label: 'Autopilot Grind',
    labelAr: 'روتين آلي ممل',
    color: '#CA8A04',
    bg: '#FEFCE8',
    text: '#854D0E',
  },
  DEAD_BOREDOM: {
    label: 'Dead Boredom',
    labelAr: 'ملل ميت',
    color: '#94A3B8',
    bg: '#F8FAFC',
    text: '#475569',
  },
  UNFAIR_FRUSTRATION: {
    label: 'Unfair Frustration',
    labelAr: 'إحباط غير عادل',
    color: '#DC2626',
    bg: '#FEF2F2',
    text: '#991B1B',
  },
  SENSORY_BURNOUT: {
    label: 'Sensory Burnout',
    labelAr: 'إرهاق حسي',
    color: '#E11D48',
    bg: '#FFF1F2',
    text: '#9F1239',
  },
  CHAOTIC_OVERLOAD: {
    label: 'Chaotic Overload',
    labelAr: 'فوضى مفرطة',
    color: '#991B1B',
    bg: '#FEF2F2',
    text: '#7F1D1D',
  },
};

export const RHYTHM_LABELS: Record<RhythmVerdict, { en: string; ar: string; tone: 'good' | 'warn' | 'bad' }> = {
  HEALTHY_SAWTOOTH: { en: 'Healthy Sawtooth', ar: 'إيقاع منشاري سليم', tone: 'good' },
  RECOVERY_DROUGHT_BURNOUT_RISK: { en: 'Recovery Drought (Burnout Risk)', ar: 'جفاف استشفاء (خطر إرهاق)', tone: 'bad' },
  FLAT_UNDERSTIMULATED: { en: 'Flat / Understimulated', ar: 'مسطّح / تحفيز ضعيف', tone: 'warn' },
  MISSING_TENSION_RELEASE_CYCLES: { en: 'Missing Tension-Release Cycles', ar: 'غياب دورات التوتر والارتياح', tone: 'warn' },
};

export const PERSONA_LABELS: Record<PersonaKey, { en: string; ar: string; descEn: string; descAr: string }> = {
  novice: {
    en: 'Novice',
    ar: 'مبتدئ',
    descEn: 'Low overload threshold (c2=0.72), high frustration sensitivity (1.35x).',
    descAr: 'عتبة إرهاق منخفضة (0.72) وحساسية عالية للإحباط (1.35×).',
  },
  balanced: {
    en: 'Balanced',
    ar: 'متوازن',
    descEn: 'Reference player profile (c1=0.28, c2=0.88, fatigue=0.78).',
    descAr: 'الملف المرجعي للاعب المتوازن (عتبة الإرهاق 0.78).',
  },
  hardcore: {
    en: 'Hardcore',
    ar: 'محترف',
    descEn: 'High stimulation floor (c1=0.42), fast habituation (1.55x), tough resilience.',
    descAr: 'يتطلب تحفيزاً عالياً (0.42) ويعتاد التكرار بسرعة (1.55×).',
  },
  explorer: {
    en: 'Explorer',
    ar: 'مستكشف',
    descEn: 'Fastest novelty habituation (1.70x); rewards structural & sequential variety.',
    descAr: 'أسرع اعتياداً للتكرار (1.70×) ويكافئ التنوع الهيكلي والتسلسلي.',
  },
};

export const FIVE_CIRCUITS = [
  {
    id: 1,
    name: 'Drosophila Mushroom Body (FlyBloom)',
    nameAr: 'الجسم الفطري لذبابة الفاكهة (FlyBloom)',
    signal: '128 Kenyon Cells · Top-8 WTA · MBON-α′3',
    purposeEn: 'Catches reskinned/cloned mechanics with identical continuous feel even when string IDs change.',
    purposeAr: 'يكشف العقبات المستنسخة بأسماء مختلفة عبر بصمة الإحساس المستمر وتثبيط خلايا كينيون.',
  },
  {
    id: 2,
    name: 'Basal Ganglia Opponent Channels',
    nameAr: 'مسارات العقد القاعدية المتقابلة',
    signal: 'Go G (D1) · No-Go V (D2) · Clutch = min(G, V)',
    purposeEn: 'Separates exciting Clutch Tension (high G & V) from Dead Boredom (low G & V) with asymmetric decay.',
    purposeAr: 'يفصل توتر اللحظة الحاسمة المشوّق عن اللامبالاة ويولّد انحياز السلبية بيولوجياً.',
  },
  {
    id: 3,
    name: 'Locus Coeruleus (Tonic vs. Phasic NE)',
    nameAr: 'النواة الزرقاء (النورأدرينالين)',
    signal: 'A_tonic · A_phasic = max(0, A - A_tonic)',
    purposeEn: 'Rewards sharp phasic bursts over moderate baselines while routing sustained tonic arousal into Fatigue E(t).',
    purposeAr: 'يكافئ النبضات الحادة فوق قاعدة متوسطة ويحوّل الإثارة القاعدية المزمنة إلى إرهاق.',
  },
  {
    id: 4,
    name: 'Weber-Fechner Contrast Adaptation',
    nameAr: 'التكيّف الحسي (قانون فيبر-فيشنر)',
    signal: 'I_adapt (τ = 18s) · Contrast Boost',
    purposeEn: 'Models speed/hedonic treadmill so sudden tempo bursts after calm valleys feel sharper than flat high speed.',
    purposeAr: 'ينمذج التكيّف الحسي بحيث يصبح الانطلاق بعد لحظة هدوء أمتع رياضياً من السرعة الثابتة.',
  },
  {
    id: 5,
    name: 'Hippocampal Salience Tagging',
    nameAr: 'الوسم التشابكي في الحُصين',
    signal: 'Salience(t) · Top-3 Memorable Moments',
    purposeEn: 'Weights retrospective remembered utility by phasic bursts, RPE swings, novelty jumps, and breakthrough catharsis.',
    purposeAr: 'يرجّح الذاكرة الاسترجاعية ويستخرج أقوى 3 لحظات عالقة في ذاكرة اللاعب.',
  },
];

/**
 * Peer-Reviewed Computational Neuroscience & Affective Science Foundation
 * for FunSim v3.0 (7-Circuit Neuro-Dynamical & SomaEngine Core).
 *
 * Every circuit, state variable, and validation invariant in FunSim v3.0 is
 * grounded in published empirical and theoretical studies.
 */

export interface ScientificReference {
  id: string;
  circuit: string;
  circuitAr: string;
  authors: string;
  year: number;
  title: string;
  venue: string;
  mechanismMapped: string;
  mechanismMappedAr: string;
  invariants: number[];
}

export const SCIENTIFIC_CITATIONS: ScientificReference[] = [
  {
    id: 'dasgupta2018',
    circuit: 'Circuit #1 · Drosophila FlyBloom Novelty',
    circuitAr: 'الدائرة 1 · الجسم الفطري (FlyBloom)',
    authors: 'Dasgupta, S., Sheehan, T. C., Stevens, C. F., & Navlakha, S.',
    year: 2018,
    title: 'A neural data structure for novelty detection',
    venue: 'Proceedings of the National Academy of Sciences (PNAS), 115(51), 13093–13098',
    mechanismMapped:
      '128 sparse Kenyon Cells with Winner-Take-All (top-8) projection and MBON-α′3 synaptic depression + slow dishabituation recovery. Detects reskinned/cloned mechanics from continuous kinematics even under distinct labels.',
    mechanismMappedAr:
      'إسقاط متناثر على 128 خلية كينيون (أعلى 8 خلايا نشطة) مع إضعاف تشابكي MBON-α′3 وتعافٍ بطيء للنسيان لكشف التكرار الشكلي حتى عند تغيير أسماء العقبات.',
    invariants: [3, 9, 14],
  },
  {
    id: 'frank2004',
    circuit: 'Circuit #2 · Basal Ganglia Opponent D1 Go / D2 No-Go',
    circuitAr: 'الدائرة 2 · العقد القاعدية المتقابلة D1/D2',
    authors: "Frank, M. J., Seeberger, L. C., & O'Reilly, R. C.",
    year: 2004,
    title: 'By carrot or by stick: cognitive reinforcement learning in parkinsonism',
    venue: 'Science, 306(5703), 1940–1943',
    mechanismMapped:
      'Separates mastery into approach channel G (D1 Go) and avoidance channel V (D2 No-Go), yielding net mastery M = G − V and ClutchTension = min(G, V) when hope and threat peak simultaneously.',
    mechanismMappedAr:
      'فصل التمكّن إلى قناتي الإقبال G (D1) والتجنّب V (D2) لحساب التمكّن الصافي M = G − V وتوتر اللحظة الحاسمة ClutchTension = min(G, V).',
    invariants: [5, 10],
  },
  {
    id: 'baumeister2001',
    circuit: 'Circuit #2 · Biological Negativity Bias',
    circuitAr: 'الدائرة 2 · انحياز السلبية البيولوجي',
    authors: 'Baumeister, R. F., Bratslavsky, E., Finkenauer, C., & Vohs, K. D.',
    year: 2001,
    title: 'Bad is stronger than good',
    venue: 'Review of General Psychology, 5(4), 323–370',
    mechanismMapped:
      'Slower decay constant on D2 avoidance V(t) than D1 approach G(t) plus asymmetric loss weighting on unfair low-agency penalties.',
    mechanismMappedAr:
      'تلاشي أبطأ لقناة التجنّب V مقارنة بقناة الإقبال G مع وزن سلبي أعمق للفشل غير العادل.',
    invariants: [5, 11],
  },
  {
    id: 'astonjones2005',
    circuit: 'Circuit #3 · Locus Coeruleus Tonic vs. Phasic NE',
    circuitAr: 'الدائرة 3 · النواة الزرقاء (النورأدرينالين)',
    authors: 'Aston-Jones, G., & Cohen, J. D.',
    year: 2005,
    title: 'An integrative theory of locus coeruleus–norepinephrine function: adaptive gain and optimal performance',
    venue: 'Annual Review of Neuroscience, 28, 403–450',
    mechanismMapped:
      'Decomposes arousal into slow baseline A_tonic and sharp burst A_phasic = max(0, A − A_tonic). Phasic bursts above moderate tonic baseline boost engagement; sustained high tonic arousal triggers fatigue & sensory burnout.',
    mechanismMappedAr:
      'تفكيك الإثارة إلى قاعدة بطيئة A_tonic ونبضة لحظية A_phasic؛ النبضات الحادة تعزّز التركيز بينما ارتفاع القاعدة المستمر يسبّب الاستنزاف والإرهاق.',
    invariants: [1, 2, 15],
  },
  {
    id: 'berlyne1970',
    circuit: 'Circuit #3 · Wundt Inverted-U Hedonic Curve',
    circuitAr: 'الدائرة 3 · منحنى فونت (Wundt Curve)',
    authors: 'Berlyne, D. E.',
    year: 1970,
    title: 'Novelty, complexity, and hedonic value',
    venue: 'Perception & Psychophysics, 8(5), 279–286',
    mechanismMapped:
      'Dual-sigmoid approach–aversion Wundt curve mapping arousal and learnability to optimal hedonic flow versus boredom or chaotic overload across player personas.',
    mechanismMappedAr:
      'منحنى الإقبال والتجنّب المزدوج لربط مستوى الإثارة والتعلّم بالمتعة المثلى مقابل الملل أو الفوضى المرهقة.',
    invariants: [1, 4],
  },
  {
    id: 'fairhall2001',
    circuit: 'Circuit #4 · Weber–Fechner Sensory Contrast Adaptation',
    circuitAr: 'الدائرة 4 · التكيّف الحسي وتباين الشدة',
    authors: 'Fairhall, A. L., Lewen, G. D., Bialek, W., & de Ruyter van Steveninck, R. R.',
    year: 2001,
    title: 'Efficiency and ambiguity in an adaptive neural code',
    venue: 'Nature, 412, 787–792 (extending Fechner, 1860)',
    mechanismMapped:
      'Slow moving sensory baseline I_adapt tracks sustained intensity so perceptual punch depends on contrast above baseline, making acceleration after a calm valley feel stronger than flat constant intensity.',
    mechanismMappedAr:
      'مرجع تكيّفي بطيء I_adapt يجعل الأثر الإدراكي معتمداً على التباين فوق الهدوء لا القيمة المطلقة الثابتة.',
    invariants: [1, 2],
  },
  {
    id: 'kahneman1993',
    circuit: 'Circuit #5 · Hippocampal Salience & Peak-End Memory',
    circuitAr: 'الدائرة 5 · الوسم الحُصيني وقاعدة الذروة والنهاية',
    authors: 'Kahneman, D., Fredrickson, B. L., Schreiber, C. A., & Redelmeier, D. A.',
    year: 1993,
    title: 'When more pain is preferred to less: adding a better end',
    venue: 'Psychological Science, 4(6), 401–405 (with Frey & Morris, 1997, Nature)',
    mechanismMapped:
      'Synaptic salience weighting tags high-contrast peaks, clutch breakthroughs, and closing moments into Remembered Fun rather than naive time-averaged pleasure.',
    mechanismMappedAr:
      'وسم اللحظات الفارقة والنهايات لحساب المتعة المتذكَّرة بدلاً من المتوسط الحسابي المسطّح.',
    invariants: [6, 7],
  },
  {
    id: 'joffily2013',
    circuit: 'Circuit #6 · Active Inference Emotional Valence (-dFE/dt)',
    circuitAr: 'الدائرة 6 · الاستدلال النشط والطاقة الحرة (-dFE/dt)',
    authors: 'Joffily, M., & Coricelli, G. (extended by Hesp, Smith, Parr, Allen, Friston & Ramstead, 2021)',
    year: 2013,
    title: 'Emotional valence and the free-energy principle / Deeply felt affect',
    venue: 'PLoS Computational Biology, 9(6), e1003094; Neural Computation, 33(2), 398–446',
    mechanismMapped:
      'Computes Variational Free Energy FE(t) from prediction error, threat, and low learnability; emotional valence and gut-drop surge track the rate of error reduction (-dFE/dt), generating earned catharsis when uncertainty resolves.',
    mechanismMappedAr:
      'حساب الطاقة الحرة التغايرية FE(t) ومعدل انخفاض خطأ التنبؤ (-dFE/dt) لتوليد نشوة الانفراج عند حل التوتر والخطر بنجاح.',
    invariants: [13, 15],
  },
  {
    id: 'scherer2009',
    circuit: 'Circuit #6 · Appraisal Theory, 3D PAD & Flow Dynamics',
    circuitAr: 'الدائرة 6 · التقييم المعرفي ونموذج PAD والتدفق',
    authors: 'Scherer, K. R. (2009); Russell, J. A. (1980); Mehrabian & Russell (1974); Csikszentmihalyi (1990)',
    year: 2009,
    title: 'The dynamic architecture of emotion (CPM) & Circumplex/PAD Core Affect',
    venue: 'Cognition & Emotion, 23(7), 1307–1351; J. Personality & Social Psychology, 39(6), 1161–1178',
    mechanismMapped:
      'Separates coping potential / agency (Dominance) from Pleasure and Arousal so high-agency threat reads as Suspenseful Dread while zero-agency ambush reads as Unfair Betrayal (Tilt), across 12 orthogonal game emotions.',
    mechanismMappedAr:
      'فصل القدرة على التحكم والوكالة (Dominance) عن اللذة والإثارة للتمييز الدقيق بين الرهبة المشوّقة العادلة وغضب الظلم والخيانة.',
    invariants: [11, 14, 15],
  },
  {
    id: 'thayer2000',
    circuit: 'Circuit #6 · Neurovisceral Autonomic Interoception & Attentional Tunneling',
    circuitAr: 'الدائرة 6 · الاستشعار الجسدي (HR/HRV) ونفق الانتباه',
    authors: 'Thayer, J. F., & Lane, R. D. (2000); Easterbrook, J. A. (1959)',
    year: 2000,
    title: 'A model of neurovisceral integration in emotion regulation / Cue utilization under arousal',
    venue: 'Journal of Affective Disorders, 61(3), 201–216; Psychological Review, 66(3), 183–201',
    mechanismMapped:
      'Simulates sympathetic heart-rate elevation (HR bpm), vagal parasympathetic HRV suppression & post-victory rebound (ms), breathing rate, muscle tension, motor reaction jitter, and Easterbrook attentional narrowing.',
    mechanismMappedAr:
      'محاكاة ارتفاع النبض الودي وتراجع ثم ارتداد تقلّب نبض العصب المبهم (HRV) وضيق نفق الانتباه والارتعاش الحركي.',
    invariants: [13, 15],
  },
  {
    id: 'damasio1994',
    circuit: 'Circuit #7 · Damasio Somatic Marker Memory Bank',
    circuitAr: 'الدائرة 7 · العلامات الجسدية لداماسيو (Somatic Markers)',
    authors: 'Damasio, A. R. (1994); Bechara, A., Damasio, H., Tranel, D., & Damasio, A. R. (1997)',
    year: 1997,
    title: "Descartes' Error & Deciding advantageously before knowing the advantageous strategy",
    venue: 'Putnam (1994); Science, 275(5304), 1293–1295',
    mechanismMapped:
      'Persistent vmPFC/amygdala-insula emotional tags attached to zones and mechanics. Prior unfair trauma burns negative scars that fire pre-stimulus anticipatory dread flinches upon re-entry before any new damage occurs.',
    mechanismMappedAr:
      'وسوم شعورية دائمة للمناطق والميكانيكيات؛ الصدمات غير العادلة تترك ندوباً تُطلق انقباضاً استباقياً فور العودة قبل تلقي أي ضرر جديد.',
    invariants: [12],
  },
  {
    id: 'bradley1952',
    circuit: 'Calibration & Pacing · 2-AFC Bradley–Terry & Sawtooth Director',
    circuitAr: 'المعايرة والإيقاع · نموذج Bradley–Terry وإيقاع Sawtooth',
    authors: 'Bradley, R. A., & Terry, M. E. (1952); Booth, M. (2009)',
    year: 1952,
    title: 'Rank analysis of incomplete block designs (paired comparisons) & The AI Systems of Left 4 Dead',
    venue: 'Biometrika, 39(3/4), 324–345; Valve Corporation GDC Keynote (2009)',
    mechanismMapped:
      'Few-shot human pairwise preference calibration with L2-regularized prior weights and 4-phase tension–release pacing audit (Build-Up → Peak → Sustain → Relax).',
    mechanismMappedAr:
      'معايرة أوزان المحرك من مقارنات بشرية ثنائية (2-AFC) وتدقيق دورات التوتر والانفراج الرباعية.',
    invariants: [1, 8],
  },
  {
    id: 'stein2008',
    circuit: 'Circuit #8 · Multisensory Superadditivity & Temporal Binding',
    circuitAr: 'الدائرة 8 · التكامل الحسي المتضاعف ونافذة التزامن',
    authors: 'Stein, B. E., & Stanford, T. R. (2008); Meredith, M. A., Nemitz, J. W., & Stein, B. E. (1987)',
    year: 2008,
    title: 'Multisensory integration: current issues from the perspective of the single neuron',
    venue: 'Nature Reviews Neuroscience, 9(4), 255–266; J. Neuroscience, 7(10), 3215–3229',
    mechanismMapped:
      'Models superadditive audiovisual impact binding: synchronized hit VFX + transient SFX + hitstop within the ~80 ms Temporal Binding Window generates greater visceral crunch than the sum of isolated cues, whereas >95 ms desync triggers sensory friction.',
    mechanismMappedAr:
      'نمذجة التضاعف الحسي السمعي-البصري ضمن نافذة التزامن (~80 مللي ثانية)، حيث ينتج تزامن الصوت والمؤثر والـ Hitstop ثقلاً حسياً يفوق مجموعهما، بينما يسبب عدم التزامن احتكاكاً حسياً.',
    invariants: [16, 17],
  },
  {
    id: 'pelli2008',
    circuit: 'Circuit #8 · Visual Crowding & Feature Congestion Clutter',
    circuitAr: 'الدائرة 8 · التزاحم البصري وفوضى المؤثرات (Visual Soup)',
    authors: 'Pelli, D. G., & Tillman, K. A. (2008); Rosenholtz, R., Li, Y., & Nakano, L. (2007)',
    year: 2008,
    title: 'The uncrowded window of object recognition / Measuring visual clutter',
    venue: 'Nature Neuroscience, 11(10), 1129–1135; Journal of Vision, 7(2):17, 1–22',
    mechanismMapped:
      'Quantifies figure-ground visual clarity versus Sobel edge congestion and VFX clutter. Excessive overlapping particles ("visual soup") break object recognition, suppress visceral crunch, narrow attention aperture, and trigger sensory friction.',
    mechanismMappedAr:
      'قياس وضوح الشكل مقابل الخلفية وفوضى الحواف والمؤثرات؛ تكدّس المؤثرات يخرق نافذة التمييز البصري ويحوّل الجاذبية إلى تشويش وفقدان للتركيز.',
    invariants: [18],
  },
  {
    id: 'reber2004',
    circuit: 'Circuit #8 · Aesthetic Processing Fluency',
    circuitAr: 'الدائرة 8 · سلاسة المعالجة الجمالية',
    authors: 'Reber, R., Schwarz, N., & Winkielman, P.',
    year: 2004,
    title: 'Processing fluency and aesthetic pleasure: is beauty in the perceiver’s processing experience?',
    venue: 'Personality and Social Psychology Review, 8(4), 364–382',
    mechanismMapped:
      'Links clean luminance contrast, palette/art cohesion, and animation smoothness to effortless perceptual processing fluency, directly elevating Aesthetic Immersion and hedonic pleasure.',
    mechanismMappedAr:
      'ربط التباين البصري وتماسك الأسلوب الفني وسلاسة الحركة بسلاسة المعالجة الإدراكية لتوليد الانغماس البصري والارتياح الجمالي.',
    invariants: [20],
  },
  {
    id: 'claypool2006',
    circuit: 'Circuit #8 · Input Latency & Frame-Pacing Fluency',
    circuitAr: 'الدائرة 8 · استجابة الإدخال وثبات الإطارات',
    authors: 'Claypool, M., & Claypool, K.',
    year: 2006,
    title: 'Latency and player actions in online games',
    venue: 'Communications of the ACM, 49(11), 40–45',
    mechanismMapped:
      'Maps FPS, frame-time jitter, and input-to-photon latency into Kinesthetic Fluency versus motor mud, raising motor reaction jitter, eroding Flow and Dominance, and accelerating quit urge under lag.',
    mechanismMappedAr:
      'تحويل معدل الإطارات وتذبذبها وزمن استجابة الإدخال إلى سلاسة حركية؛ ارتفاع التأخير أو التقطيع يكسر التدفق ويرفع رغبة المغادرة.',
    invariants: [19],
  },
  {
    id: 'pichlmair2021',
    circuit: 'Circuit #8 · Game Feel, Hitstop & Musical Emotion',
    circuitAr: 'الدائرة 8 · إحساس اللعب والـ Hitstop ومواءمة الموسيقى',
    authors: 'Pichlmair, M., & Johansen, M. (2021); Swink, S. (2009); Juslin, P. N., & Västfjäll, D. (2008)',
    year: 2021,
    title: 'Designing game feel: a survey / Emotional responses to music',
    venue: 'IEEE Transactions on Games, 14(2), 138–152; Behavioral and Brain Sciences, 31(5), 559–575',
    mechanismMapped:
      'Inverted-U hitstop sweet spot (35–65 ms boost vs. >150 ms freeze penalty), bounded micro camera impulse vs. shake nausea, and dynamic music-energy resonance aligned with live gameplay arousal.',
    mechanismMappedAr:
      'منحنى التوقف اللحظي للضربة (35–65 مللي ثانية للثقل مقابل التجمد المفرط)، واهتزاز الكاميرا المضبوط، وتناغم طاقة الموسيقى مع الإثارة اللحظية.',
    invariants: [16, 20],
  },
];


import type { Locale } from "@/lib/i18n";

type TimelineCopy = {
  label: string;
  heading: string;
  steps: [string, string][];
};

export const PROCESS_TIMELINE_COPY: Record<Locale, TimelineCopy> = {
  en: {
    label: "Our Proven Process",
    heading: "From first conversation to global brand launch.",
    steps: [
      ["Week 1", "We find what sets you apart, who you need to reach, and where to go next."],
      ["Weeks 2–3", "We shape a distinct visual identity, brand guidelines, and a confident voice that feels unmistakably like you."],
      ["Weeks 4–5", "Websites, applications, brand films, and content—crafted in parallel with you at every step."],
      ["Week 6+", "We launch in unison, measure what converts, and refine every detail as your business grows."],
    ],
  },
  fr: {
    label: "Notre méthode éprouvée",
    heading: "Du premier échange au lancement mondial de votre marque.",
    steps: [
      ["Semaine 1", "Nous identifions ce qui vous distingue, les publics à toucher et la direction à prendre."],
      ["Semaines 2–3", "Nous créons une identité visuelle distinctive, une charte graphique et un ton qui vous ressemble."],
      ["Semaines 4–5", "Sites web, applications, films de marque et contenus prennent forme en parallèle, avec vous à chaque étape."],
      ["Semaine 6+", "Nous lançons ensemble, mesurons ce qui convertit et affinons chaque détail à mesure que votre activité grandit."],
    ],
  },
  es: {
    label: "Nuestro proceso probado",
    heading: "De la primera conversación al lanzamiento global de tu marca.",
    steps: [
      ["Semana 1", "Descubrimos qué te distingue, a quién necesitas llegar y qué rumbo tomar."],
      ["Semanas 2–3", "Creamos una identidad visual propia, una guía de marca y una voz que suena inequívocamente a ti."],
      ["Semanas 4–5", "Desarrollamos sitios web, aplicaciones, películas de marca y contenido en paralelo, contigo en cada etapa."],
      ["Semana 6+", "Lanzamos juntos, medimos qué convierte y afinamos cada detalle a medida que crece tu negocio."],
    ],
  },
  it: {
    label: "Il nostro metodo collaudato",
    heading: "Dal primo confronto al lancio globale del tuo brand.",
    steps: [
      ["Settimana 1", "Individuiamo cosa ti distingue, chi vuoi raggiungere e quale direzione prendere."],
      ["Settimane 2–3", "Definiamo un’identità visiva distintiva, linee guida e una voce che ti rispecchia."],
      ["Settimane 4–5", "Sviluppiamo in parallelo siti, app, film di brand e contenuti, insieme a te in ogni fase."],
      ["Settimana 6+", "Lanciamo insieme, misuriamo cosa converte e affiniamo ogni dettaglio mentre la tua attività cresce."],
    ],
  },
  ja: {
    label: "実績に裏付けられたプロセス",
    heading: "最初の対話から、世界に向けたブランドの発表まで。",
    steps: [
      ["第1週", "あなたならではの強みと届けたい相手を明確にし、進む方向を定めます。"],
      ["第2〜3週", "独自のビジュアルアイデンティティとガイドラインを整え、あなたらしい言葉を形にします。"],
      ["第4〜5週", "ウェブサイト、アプリ、ブランド映像、コンテンツを、各段階で協力しながら並行して制作します。"],
      ["第6週以降", "一緒に公開し、成果につながる施策を測定しながら、事業の成長に合わせて細部を磨きます。"],
    ],
  },
  ko: {
    label: "검증된 프로세스",
    heading: "첫 대화부터 글로벌 브랜드 론칭까지.",
    steps: [
      ["1주 차", "차별화 요소와 만나야 할 고객을 파악하고, 앞으로 나아갈 방향을 정합니다."],
      ["2–3주 차", "브랜드만의 시각 정체성과 가이드라인, 자신감 있는 목소리를 만듭니다."],
      ["4–5주 차", "웹사이트, 앱, 브랜드 영상, 콘텐츠를 병행 제작하며 모든 단계에서 함께합니다."],
      ["6주 차 이후", "함께 론칭하고 전환을 측정하며, 사업이 성장하는 속도에 맞춰 세부 사항을 다듬습니다."],
    ],
  },
};

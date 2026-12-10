import type { Locale } from "@/lib/i18n";

type FooterCopy = {
  columns: [string, string];
  expertise: string;
  about: string;
  careers: string;
  navigation: string;
  tagline: string;
  work: string;
  process: string;
  contact: string;
  top: string;
  statement: string;
};

export const FOOTER_COPY: Record<Locale, FooterCopy> = {
  en: {
    expertise: "Our expertise", about: "About us", careers: "Careers", navigation: "Footer", tagline: "The art of brand innovation",
    columns: ["Expertise", "Studio"],
    work: "Selected work", process: "Our process", contact: "Get in touch", top: "Back to top",
    statement: "Brand strategy, intelligent systems, and creative work for businesses ready to grow.",
  },
  fr: {
    expertise: "Notre expertise", about: "À propos", careers: "Carrières", navigation: "Pied de page", tagline: "L’art de l’innovation de marque",
    columns: ["Expertise", "Studio"],
    work: "Projets choisis", process: "Notre méthode", contact: "Nous contacter", top: "Retour en haut",
    statement: "Stratégie de marque, systèmes intelligents et création pour les entreprises prêtes à grandir.",
  },
  es: {
    expertise: "Nuestras especialidades", about: "Quiénes somos", careers: "Empleo", navigation: "Pie de página", tagline: "El arte de innovar marcas",
    columns: ["Especialidades", "Estudio"],
    work: "Proyectos seleccionados", process: "Nuestro proceso", contact: "Contacto", top: "Volver arriba",
    statement: "Estrategia de marca, sistemas inteligentes y creatividad para empresas listas para crecer.",
  },
  it: {
    expertise: "Le nostre competenze", about: "Chi siamo", careers: "Lavora con noi", navigation: "Piè di pagina", tagline: "L’arte di innovare i brand",
    columns: ["Competenze", "Studio"],
    work: "Progetti selezionati", process: "Il nostro metodo", contact: "Contattaci", top: "Torna in alto",
    statement: "Strategia di marca, sistemi intelligenti e creatività per le aziende pronte a crescere.",
  },
  ja: {
    expertise: "サービス", about: "私たちについて", careers: "採用情報", navigation: "フッター", tagline: "ブランドに革新をもたらす技術",
    columns: ["専門分野", "スタジオ"],
    work: "制作実績", process: "制作プロセス", contact: "お問い合わせ", top: "ページ上部へ",
    statement: "成長を目指す企業に、ブランド戦略、インテリジェントシステム、クリエイティブ制作を。",
  },
  ko: {
    expertise: "서비스", about: "회사 소개", careers: "채용", navigation: "푸터", tagline: "브랜드 혁신의 기술",
    columns: ["전문 분야", "스튜디오"],
    work: "주요 프로젝트", process: "작업 프로세스", contact: "문의하기", top: "맨 위로",
    statement: "성장을 준비하는 기업을 위한 브랜드 전략, 지능형 시스템, 크리에이티브 제작.",
  },
};

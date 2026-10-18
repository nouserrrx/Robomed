export interface Action {
  id: number
  icon: string
  titre: { fr: string; en: string; ar: string }
  description: { fr: string; en: string; ar: string }
  couleur: string
  stat?: string
  statLabel?: { fr: string; en: string; ar: string }
  image: string
  scope: { fr: string; en: string; ar: string }
  category: 'all' | 'food' | 'health' | 'water' | 'clothing' | 'education' | 'community'
  highlights: { fr: string[]; en: string[]; ar: string[] }
  impactNumber: number
  impactSuffix: string
}

export const actions: Action[] = [
  {
    id: 1,
    icon: 'Apple',
    category: 'food',
    titre: {
      fr: 'Aide alimentaire',
      en: 'Food Relief',
      ar: 'المساعدات الغذائية',
    },
    description: {
      fr: 'Distribution de vivres et renforcement durable de la sécurité alimentaire des familles vulnérables.',
      en: 'Distribution of food supplies and strengthening sustainable food security for vulnerable families.',
      ar: 'توزيع المؤن وتعزيز الأمن الغذائي المستدام للعائلات المتعففة.',
    },
    couleur: '#10B981',
    stat: '12 540+',
    statLabel: {
      fr: 'bénéficiaires secourus',
      en: 'beneficiaries assisted',
      ar: 'مستفيد تمت مساعدتهم',
    },
    image: 'https://images.unsplash.com/photo-1593113598332-cd288d649433?w=800&q=80',
    scope: {
      fr: 'Tchad & Canada',
      en: 'Chad & Canada',
      ar: 'تشاد وكندا',
    },
    highlights: {
      fr: [
        "Paniers de vivres d'urgence (céréales, huile, sucre)",
        'Soutien nutritionnel ciblé mères et nourrissons',
        'Distribution directe aux foyers les plus démunis',
      ],
      en: [
        'Emergency food baskets (grains, oil, sugar)',
        'Targeted nutritional support for mothers & infants',
        'Direct distribution to most vulnerable households',
      ],
      ar: [
        'سلال غذائية عاجلة (حبوب، زيت، سكر)',
        'دعم غذائي مخصص للأمهات والرضع',
        'توزيع مباشر على الأسر الأكثر احتياجاً',
      ],
    },
    impactNumber: 12540,
    impactSuffix: '+',
  },
  {
    id: 2,
    icon: 'HeartPulse',
    category: 'health',
    titre: {
      fr: 'Santé & Soins Médicaux',
      en: 'Healthcare & Medical Relief',
      ar: 'الرعاية الصحية والطبية',
    },
    description: {
      fr: 'Soutien aux dispensaires de brousse, campagnes de dépistage et acheminement de matériel médical essentiel.',
      en: 'Support for rural health posts, screening campaigns, and delivery of essential medical equipment.',
      ar: 'دعم المراكز الصحية الريفية، حملات الكشف المبكر وتوفير المستلزمات الطبية الأساسية.',
    },
    couleur: '#0B4F9C',
    stat: '8 320+',
    statLabel: {
      fr: 'patients pris en charge',
      en: 'patients treated',
      ar: 'مريض تم علاجهم',
    },
    image: 'https://images.unsplash.com/photo-1584515979956-d9f6e5d09982?w=800&q=80',
    scope: {
      fr: 'Tchad (N’Djamena & Provinces)',
      en: 'Chad (N’Djamena & Provinces)',
      ar: 'تشاد (انجمينا والأقاليم)',
    },
    highlights: {
      fr: [
        'Consultations gratuites et soins pédiatriques',
        'Acheminement de médicaments de première nécessité',
        'Sensibilisation sanitaire et gestes de prévention',
      ],
      en: [
        'Free consultations and pediatric medical care',
        'Delivery of life-saving basic medicines',
        'Community hygiene and preventive health sessions',
      ],
      ar: [
        'استشارات طبية مجانية ورعاية أطفال',
        'توفير الأدوية الأساسية والمضادات',
        'توعية صحية ووقائية مجتمعية',
      ],
    },
    impactNumber: 8320,
    impactSuffix: '+',
  },
  {
    id: 3,
    icon: 'Droplet',
    category: 'water',
    titre: {
      fr: 'Eau Potable & Assainissement',
      en: 'Clean Water & Sanitation',
      ar: 'المياه النظيفة والإصحاح',
    },
    description: {
      fr: "Construction de forages profonds à pompage solaire, installation de bornes-fontaines et formation des comités de gestion.",
      en: 'Construction of deep solar-powered boreholes, installation of public standpipes, and training of local maintenance committees.',
      ar: 'حفر آبار ارتوازية عميقة بالطاقة الشمسية، إنشاء محطات مياه وتدريب لجان الصيانة المحلية.',
    },
    couleur: '#0284C7',
    stat: '27',
    statLabel: {
      fr: "forages & puits solaires",
      en: 'solar boreholes built',
      ar: 'بئر ارتوازي ومحطة مياه',
    },
    image: 'https://images.unsplash.com/photo-1547471080-7cc2caa01a7e?w=800&q=80',
    scope: {
      fr: 'Tchad (Chari-Baguirmi, Guéra, Kanem)',
      en: 'Chad (Chari-Baguirmi, Guéra, Kanem)',
      ar: 'تشاد (شاري باقرمي، قيرا، كانم)',
    },
    highlights: {
      fr: [
        'Forages solaires autonomes débitant plus de 15 000L/jour',
        'Accès à l’eau potable pour plus de 450 familles par point',
        'Comités villageois formés pour l’entretien garanti',
      ],
      en: [
        'Autonomous solar boreholes delivering 15,000L+/day',
        'Safe drinking water for 450+ families per site',
        'Trained village committees for continuous maintenance',
      ],
      ar: [
        'آبار شمسية ذاتية التدفق بأكثر من 15,000 لتر يومياً',
        'مياه شرب نقية لأكثر من 450 أسرة لكل نقطة',
        'تدريب لجان القرى لضمان الاستمرارية والصيانة',
      ],
    },
    impactNumber: 27,
    impactSuffix: '',
  },
  {
    id: 4,
    icon: 'Shirt',
    category: 'clothing',
    titre: {
      fr: 'Vêtements & Solidarité Textile',
      en: 'Clothing Aid & Textile Solidarity',
      ar: 'المساعدات الكسائية والكسوة',
    },
    description: {
      fr: 'Collectes solidaires au Canada, tri rigoureux et distribution dans la dignité aux enfants, orphelins et sans-abri.',
      en: 'Solidarity clothing drives across Canada, strict sorting, and dignified distribution to children, orphans, and the homeless.',
      ar: 'حملات تبرع بالملابس في كندا، فرز دقيق وتوزيع بكرامة على الأطفال والأيتام والمحتاجين.',
    },
    couleur: '#7C3AED',
    stat: '18 900+',
    statLabel: {
      fr: 'vêtements distribués',
      en: 'clothing items distributed',
      ar: 'قطعة ملابس تم توزيعها',
    },
    image: 'https://images.unsplash.com/photo-1489710437720-ebb67ec84dd2?w=800&q=80',
    scope: {
      fr: 'Canada & Tchad',
      en: 'Canada & Chad',
      ar: 'كندا وتشاد',
    },
    highlights: {
      fr: [
        'Collectes de vêtements chauds et tenues scolaires',
        'Acheminement humanitaire sans intermédiaires commerciaux',
        'Kits textiles distribués nominativement et avec dignité',
      ],
      en: [
        'Collection of warm clothes and school uniforms',
        'Direct humanitarian freight with zero commercial markups',
        'Dignified and respectful distribution to communities',
      ],
      ar: [
        'جمع الملابس الشتوية والزي المدرسي',
        'شحن إنساني مباشر بدون أي وسطاء تجاريين',
        'توزيع يحفظ كرامة المستفيدين',
      ],
    },
    impactNumber: 18900,
    impactSuffix: '+',
  },
  {
    id: 5,
    icon: 'BookOpen',
    category: 'education',
    titre: {
      fr: 'Éducation & Fournitures Scolaires',
      en: 'Education & School Supplies',
      ar: 'التعليم والأدوات المدرسية',
    },
    description: {
      fr: 'Distribution de cartables complets, rénovation de salles de classe et bourses de soutien scolaire pour briser le cycle de la précarité.',
      en: 'Distribution of complete school backpacks, classroom renovations, and academic grants to break the poverty cycle.',
      ar: 'توزيع حقائب مدرسية متكاملة، ترميم الفصول الدراسية ومنح تعليمية للأطفال الأيتام والمحتاجين.',
    },
    couleur: '#1D4ED8',
    stat: '1 250+',
    statLabel: {
      fr: 'écoliers accompagnés',
      en: 'students supported',
      ar: 'طالب تم دعمهم',
    },
    image: 'https://images.unsplash.com/photo-1497633762265-9d179a990aa6?w=800&q=80',
    scope: {
      fr: 'Tchad (Guéra, N’Djamena, Kanem)',
      en: 'Chad (Guéra, N’Djamena, Kanem)',
      ar: 'تشاد (قيرا، انجمينا، كانم)',
    },
    highlights: {
      fr: [
        'Cartables garnis : cahiers, stylos, ardoises et manuels',
        'Réfection des toitures et bancs pour la rentrée',
        'Prix d’excellence pour encourager la scolarisation des filles',
      ],
      en: [
        'Equipped backpacks: notebooks, pens, slates & textbooks',
        'Classroom roof repairs and new school benches',
        'Excellence awards encouraging girls education',
      ],
      ar: [
        'حقائب مجهزة بالدفاتر والأقلام والكتب المدرسية',
        'ترميم أسقف المدارس ومقاعد الدراسة',
        'جوائز تفوق لتشجيع تعليم الفتيات',
      ],
    },
    impactNumber: 1250,
    impactSuffix: '+',
  },
  {
    id: 6,
    icon: 'Users',
    category: 'community',
    titre: {
      fr: 'Développement Communautaire & Solaire',
      en: 'Community Development & Solar Energy',
      ar: 'التنمية المجتمعية والطاقة النظيفة',
    },
    description: {
      fr: 'Électrification solaire d’infrastructures de base, formation des jeunes et micro-projets d’autonomie économique locale.',
      en: 'Solar electrification of essential community hubs, youth skills training, and local economic empowerment initiatives.',
      ar: 'توفير الطاقة الشمسية للمنشآت الحيوية، تدريب الشباب ودعم مشاريع التمكين الاقتصادي.',
    },
    couleur: '#D97706',
    stat: '320+',
    statLabel: {
      fr: 'initiatives & foyers autonomisés',
      en: 'initiatives & families empowered',
      ar: 'مبادرة وأسرة تم تمكينهم',
    },
    image: 'https://images.unsplash.com/photo-1508514177221-188b1cf16e9d?w=800&q=80',
    scope: {
      fr: 'Tchad & Canada',
      en: 'Chad & Canada',
      ar: 'تشاد وكندا',
    },
    highlights: {
      fr: [
        'Installation de lampadaires solaires dans les villages',
        'Formations aux métiers pratiques pour les jeunes',
        'Autonomisation et soutien aux coopératives de femmes',
      ],
      en: [
        'Installation of solar streetlights in rural villages',
        'Hands-on vocational training workshops for youth',
        'Empowerment and micro-support for women cooperatives',
      ],
      ar: [
        'إنارة الشوارع الريفية بالطاقة الشمسية',
        'ورش تدريب مهني للشباب على المهارات الحيوية',
        'دعم وتمكين التعاونيات النسائية',
      ],
    },
    impactNumber: 320,
    impactSuffix: '+',
  },
]

import {
  DEFAULT_GLOBAL_STYLES,
  cloneNodeWithNewIds,
  createColumn,
  createSection,
  createWidget,
} from "./schema.js";

function buildHeroSplitSection() {
  return createSection(
    [60, 40],
    {
      settings: {
        anchor: "hero",
        layout: "contained",
        gap: "32px",
        verticalAlign: "center",
      },
      styles: {
        background: "linear-gradient(135deg, #eff6ff 0%, #ffffff 65%, #fef3c7 100%)",
        paddingTop: "72px",
        paddingBottom: "72px",
      },
      columns: [
        createColumn(60, [
          createWidget("hero", {
            settings: {
              badge: "Admissions Open 2026 / 2027",
              title: "Shaping Confident Scholars Across Every Discipline",
              subtitle:
                "An integrated multi-department campus uniting K-12 academic excellence, language mastery, vocational certifications, intensive dawarat, and a curated library.",
              primaryCtaLabel: "Explore Programs",
              primaryCtaHref: "#departments",
              secondaryCtaLabel: "Book Campus Visit",
              secondaryCtaHref: "#contact",
              alignment: "left",
            },
            styles: { padding: "16px 0" },
          }),
        ]),
        createColumn(40, [
          createWidget("image", {
            settings: {
              src: "/images/campus-hero.jpg",
              alt: "Students collaborating in modern campus classrooms",
              caption: "Smart classrooms, amphitheaters, and student progress tracking.",
              aspectRatio: "4:3",
            },
            styles: {
              borderRadius: "20px",
              shadow: "lg",
            },
          }),
        ]),
      ],
    }
  );
}

function buildStatsCounterBarSection() {
  return createSection(
    [25, 25, 25, 25],
    {
      settings: {
        anchor: "stats",
        layout: "contained",
        gap: "24px",
      },
      styles: {
        backgroundColor: "#0f172a",
        textColor: "#ffffff",
        paddingTop: "48px",
        paddingBottom: "48px",
      },
      columns: [
        createColumn(25, [
          createWidget("counter", {
            settings: { value: 2400, suffix: "+", label: "Active Students", icon: "Users" },
          }),
        ]),
        createColumn(25, [
          createWidget("counter", {
            settings: { value: 5, suffix: "", label: "Specialized Departments", icon: "Building2" },
          }),
        ]),
        createColumn(25, [
          createWidget("counter", {
            settings: { value: 85, suffix: "+", label: "Certified Instructors", icon: "Award" },
          }),
        ]),
        createColumn(25, [
          createWidget("counter", {
            settings: { value: 97, suffix: "%", label: "Exam Pass Rate", icon: "TrendingUp" },
          }),
        ]),
      ],
    }
  );
}

function buildFeatureCardsSection() {
  return createSection(
    [33, 33, 34],
    {
      settings: {
        anchor: "features",
        layout: "contained",
        gap: "24px",
      },
      styles: {
        backgroundColor: "#f8fafc",
        paddingTop: "64px",
        paddingBottom: "64px",
      },
      columns: [
        createColumn(33, [
          createWidget("icon-box", {
            settings: {
              icon: "GraduationCap",
              title: "Academic Excellence",
              description:
                "Structured primary, middle, and high school support cohorts aligned with national exam standards.",
            },
            styles: { backgroundColor: "#ffffff", borderRadius: "16px", padding: "24px", shadow: "sm" },
          }),
        ]),
        createColumn(33, [
          createWidget("icon-box", {
            settings: {
              icon: "Languages",
              title: "Immersion Language Tracks",
              description:
                "CEFR-aligned English, French, German, Spanish, and Arabic conversation labs and test prep.",
            },
            styles: { backgroundColor: "#ffffff", borderRadius: "16px", padding: "24px", shadow: "sm" },
          }),
        ]),
        createColumn(34, [
          createWidget("icon-box", {
            settings: {
              icon: "Briefcase",
              title: "Applied Career Skills",
              description:
                "Hands-on studio workshops in software engineering, UI/UX design, and financial management.",
            },
            styles: { backgroundColor: "#ffffff", borderRadius: "16px", padding: "24px", shadow: "sm" },
          }),
        ]),
      ],
    }
  );
}

function buildThreeTierPricingSection() {
  return createSection(
    [33, 33, 34],
    {
      settings: {
        anchor: "pricing",
        layout: "contained",
        gap: "24px",
      },
      styles: {
        backgroundColor: "#ffffff",
        paddingTop: "72px",
        paddingBottom: "72px",
      },
      columns: [
        createColumn(33, [
          createWidget("pricing", {
            settings: {
              badge: "Starter",
              title: "Single Subject Group",
              price: "2,200 DZD",
              period: "per month",
              description: "Focused weekly tutoring in one core academic subject.",
              features: [
                "Weekly 2-hour small group",
                "Printed exercise sheets",
                "Monthly progress check",
              ],
              ctaLabel: "Select Starter",
              ctaHref: "#contact",
              highlighted: false,
            },
          }),
        ]),
        createColumn(33, [
          createWidget("pricing", {
            settings: {
              badge: "Most Popular",
              title: "All-Access Academic Pack",
              price: "4,500 DZD",
              period: "per month",
              description:
                "Includes core subject groups, digital attendance tracking, mock exams, and library discounts.",
              features: [
                "Small-group weekly sessions",
                "Parent & student mobile portal",
                "Monthly diagnostic exams",
                "Priority seating for seasonal dawarat",
              ],
              ctaLabel: "Enroll Now",
              ctaHref: "#contact",
              highlighted: true,
            },
          }),
        ]),
        createColumn(34, [
          createWidget("pricing", {
            settings: {
              badge: "Intensive",
              title: "BAC & Exam Bootcamp",
              price: "7,900 DZD",
              period: "per term",
              description: "Comprehensive exam prep with mock grading and amphitheater seminars.",
              features: [
                "All core revision subjects",
                "Full mock exam simulations",
                "2 seasonal dawarat tickets",
                "1-on-1 advisor feedback",
              ],
              ctaLabel: "Join Bootcamp",
              ctaHref: "#contact",
              highlighted: false,
            },
          }),
        ]),
      ],
    }
  );
}

function buildFaqAccordionSection() {
  return createSection([100], {
    settings: {
      anchor: "faq",
      layout: "contained",
    },
    styles: {
      backgroundColor: "#f8fafc",
      paddingTop: "64px",
      paddingBottom: "64px",
    },
    columns: [
      createColumn(100, [
        createWidget("heading", {
          settings: {
            eyebrow: "Admissions & Policies",
            title: "Frequently Asked Questions",
            subtitle: "Everything families and learners ask before starting.",
            alignment: "center",
            level: "h2",
          },
        }),
        createWidget("accordion", {
          settings: {
            title: "",
            items: [
              {
                question: "Can students enroll in multiple departments at once?",
                answer:
                  "Yes. A single student account links seamlessly across General School, Language Academy, Dawarat, and Library purchases.",
              },
              {
                question: "How do parents monitor attendance and exam results?",
                answer:
                  "Real-time presence logs, payment receipts, and exam mark sheets are accessible from the family dashboard.",
              },
              {
                question: "Are placement tests required for language courses?",
                answer:
                  "Yes, every new language learner completes a quick CEFR assessment to join the right level group.",
              },
            ],
            defaultOpenFirst: true,
          },
        }),
      ]),
    ],
  });
}

function buildLiveDepartmentsSection() {
  return createSection([100], {
    settings: {
      anchor: "departments",
      layout: "contained",
    },
    styles: {
      backgroundColor: "#f8fafc",
      paddingTop: "72px",
      paddingBottom: "72px",
    },
    columns: [
      createColumn(100, [
        createWidget("heading", {
          settings: {
            eyebrow: "Our Campus Ecosystem",
            title: "Five Integrated Learning Departments",
            subtitle:
              "Each department operates with dedicated curricula, schedules, and student portals under one unified campus.",
            alignment: "center",
            level: "h2",
          },
        }),
        createWidget("live-departments", {
          settings: {
            columns: 3,
            showDescription: true,
            showActionLink: true,
            ctaLabel: "View Department",
          },
        }),
      ]),
    ],
  });
}

function buildLiveDawaratSection() {
  return createSection([100], {
    settings: {
      anchor: "live-dawarat",
      layout: "contained",
    },
    styles: {
      backgroundColor: "#ffffff",
      paddingTop: "64px",
      paddingBottom: "64px",
    },
    columns: [
      createColumn(100, [
        createWidget("heading", {
          settings: {
            eyebrow: "Live Schedule",
            title: "Upcoming Intensive Workshops & Seminars",
            subtitle:
              "Automatically synced with live dawarat groups and amphitheater seat availability.",
            alignment: "center",
            level: "h2",
          },
        }),
        createWidget("live-dawarat", {
          settings: {
            columns: 3,
            limit: 6,
            showSeatsRemaining: true,
            showPrice: true,
            ctaLabel: "Reserve Ticket",
          },
        }),
      ]),
    ],
  });
}

function buildContactMapSection() {
  return createSection(
    [45, 55],
    {
      settings: {
        anchor: "contact",
        layout: "contained",
        gap: "32px",
      },
      styles: {
        backgroundColor: "#ffffff",
        paddingTop: "72px",
        paddingBottom: "84px",
      },
      columns: [
        createColumn(45, [
          createWidget("heading", {
            settings: {
              eyebrow: "Get in Touch",
              title: "Visit Our Campus or Request an Orientation Call",
              subtitle:
                "Our admissions advisors respond within one business day with schedules, placement slots, and tuition guidance.",
              alignment: "left",
              level: "h2",
            },
          }),
          createWidget("map", {
            settings: {
              title: "Main Campus Location",
              address: "Algiers, Algeria",
              latitude: 36.7538,
              longitude: 3.0588,
              zoom: 14,
              height: 260,
            },
          }),
        ]),
        createColumn(55, [
          createWidget("contact-form", {
            settings: {
              title: "Send Admissions Inquiry",
              submitLabel: "Request Callback",
              successMessage: "Thank you! Our admissions office received your inquiry.",
              showPhone: true,
            },
          }),
        ]),
      ],
    }
  );
}

const RAW_SECTION_PRESETS = [
  {
    id: "hero-split",
    key: "hero-split",
    name: "Hero Split",
    category: "hero",
    description: "60/40 hero headline with announcement badge, dual CTAs, and campus photo.",
    build: buildHeroSplitSection,
  },
  {
    id: "stats-counter-bar",
    key: "stats-counter-bar",
    name: "Stats Counter Bar",
    category: "stats",
    description: "Dark high-contrast 4-column counter strip highlighting campus milestones.",
    build: buildStatsCounterBarSection,
  },
  {
    id: "three-col-features",
    key: "three-col-features",
    name: "3-Column Feature Cards",
    category: "features",
    description: "Three elevated icon boxes showcasing core educational pillars.",
    build: buildFeatureCardsSection,
  },
  {
    id: "three-tier-pricing",
    key: "three-tier-pricing",
    name: "3-Tier Pricing Table",
    category: "pricing",
    description: "Three tuition plan cards with highlighted recommended tier.",
    build: buildThreeTierPricingSection,
  },
  {
    id: "faq-accordion",
    key: "faq-accordion",
    name: "FAQ Accordion",
    category: "faq",
    description: "Centered heading paired with collapsible admissions questions.",
    build: buildFaqAccordionSection,
  },
  {
    id: "live-departments-grid",
    key: "live-departments-grid",
    name: "Live Departments Grid",
    category: "dynamic",
    description: "Dynamic campus departments directory synced from your backend.",
    build: buildLiveDepartmentsSection,
  },
  {
    id: "live-dawarat-courses",
    key: "live-dawarat-courses",
    name: "Live Dawarat & Courses",
    category: "dynamic",
    description: "Live intensive workshops and seminars with remaining seat badges.",
    build: buildLiveDawaratSection,
  },
  {
    id: "contact-map",
    key: "contact-map",
    name: "Contact & Map",
    category: "contact",
    description: "Split layout with campus location map and lead-capture inquiry form.",
    build: buildContactMapSection,
  },
];

export const SECTION_PRESETS = RAW_SECTION_PRESETS.map((preset) => {
  const section = preset.build();
  return {
    id: preset.id,
    key: preset.key,
    name: preset.name,
    category: preset.category,
    description: preset.description,
    section,
    create: () => cloneNodeWithNewIds(preset.build()),
  };
});

export function instantiateSectionPreset(keyOrPreset) {
  const found =
    typeof keyOrPreset === "string"
      ? SECTION_PRESETS.find((item) => item.key === keyOrPreset || item.id === keyOrPreset)
      : keyOrPreset;
  if (!found) return createSection([100]);
  if (typeof found.create === "function") return found.create();
  if (found.section) return cloneNodeWithNewIds(found.section);
  return createSection([100]);
}

function buildSchoolComplexPageSchema() {
  return [
    buildHeroSplitSection(),
    buildStatsCounterBarSection(),
    buildLiveDepartmentsSection(),
    createSection(
      [100, 50, 50],
      {
        settings: { anchor: "testimonials", layout: "contained", gap: "24px" },
        styles: { backgroundColor: "#ffffff", paddingTop: "72px", paddingBottom: "72px" },
        columns: [
          createColumn(100, [
            createWidget("heading", {
              settings: {
                eyebrow: "Community Voices",
                title: "Trusted by Families and Learners",
                alignment: "center",
                level: "h2",
              },
            }),
          ]),
          createColumn(50, [
            createWidget("testimonial", {
              settings: {
                quote:
                  "The combination of weekly school support groups and intensive BAC dawarat boosted my daughter’s confidence and final average dramatically.",
                author: "Meriem Benali",
                role: "Parent of High School Senior",
                rating: 5,
              },
            }),
          ]),
          createColumn(50, [
            createWidget("testimonial", {
              settings: {
                quote:
                  "From C1 English classes to practical web development workshops, every instructor tracks progress with real clarity.",
                author: "Yacine Khelifi",
                role: "Academy & Vocational Student",
                rating: 5,
              },
            }),
          ]),
        ],
      }
    ),
    buildContactMapSection(),
  ];
}

function buildLanguageAcademyPageSchema() {
  return [
    createSection([100], {
      settings: { anchor: "hero", layout: "contained" },
      styles: {
        background: "linear-gradient(135deg, #e0f2fe 0%, #ffffff 70%)",
        paddingTop: "76px",
        paddingBottom: "76px",
      },
      columns: [
        createColumn(100, [
          createWidget("hero", {
            settings: {
              badge: "CEFR A1 to C2 Certified Tracks",
              title: "Speak Globally with Immersion-First Language Coaching",
              subtitle:
                "Interactive conversation labs, IELTS & TCF exam prep, and small speaking cohorts led by certified linguists.",
              primaryCtaLabel: "Book Free Placement Test",
              primaryCtaHref: "#contact",
              secondaryCtaLabel: "View Tracks",
              secondaryCtaHref: "#tracks",
              alignment: "center",
            },
          }),
        ]),
      ],
    }),
    buildFeatureCardsSection(),
    buildContactMapSection(),
  ];
}

function buildDawaratPageSchema() {
  return [
    createSection([100], {
      settings: { anchor: "hero", layout: "contained" },
      styles: {
        background: "linear-gradient(135deg, #fffbeb 0%, #ffffff 70%)",
        paddingTop: "72px",
        paddingBottom: "64px",
      },
      columns: [
        createColumn(100, [
          createWidget("hero", {
            settings: {
              badge: "Amphitheater Masterclasses",
              title: "High-Impact Revision Dawarat & Live Exam Bootcamps",
              subtitle:
                "Focused multi-hour sessions in our main amphitheaters with printed problem sets, seat reservation, and top subject lecturers.",
              primaryCtaLabel: "Browse Upcoming Dawarat",
              primaryCtaHref: "#live-dawarat",
              secondaryCtaLabel: "Ask a Question",
              secondaryCtaHref: "#contact",
              alignment: "center",
            },
          }),
        ]),
      ],
    }),
    buildLiveDawaratSection(),
    buildFaqAccordionSection(),
    buildContactMapSection(),
  ];
}

function buildLibraryPageSchema() {
  return [
    createSection([100], {
      settings: { anchor: "hero", layout: "contained" },
      styles: {
        background: "linear-gradient(135deg, #f5f3ff 0%, #ffffff 70%)",
        paddingTop: "72px",
        paddingBottom: "64px",
      },
      columns: [
        createColumn(100, [
          createWidget("hero", {
            settings: {
              badge: "Curated Study Resources",
              title: "Essential Textbooks, Annotated Guides & Exam Compendiums",
              subtitle:
                "Everything students need for school mastery, language certification, and intensive revision—available on campus and online.",
              primaryCtaLabel: "Browse Catalog",
              primaryCtaHref: "#catalog",
              secondaryCtaLabel: "Bulk School Orders",
              secondaryCtaHref: "#contact",
              alignment: "center",
            },
          }),
        ]),
      ],
    }),
    createSection([100], {
      settings: { anchor: "catalog", layout: "contained" },
      styles: { backgroundColor: "#f8fafc", paddingTop: "64px", paddingBottom: "64px" },
      columns: [
        createColumn(100, [
          createWidget("heading", {
            settings: {
              eyebrow: "In Stock Now",
              title: "Featured Books & Study Kits",
              subtitle: "Synced directly from our campus library inventory.",
              alignment: "center",
              level: "h2",
            },
          }),
          createWidget("live-library", {
            settings: {
              limit: 8,
              columns: 4,
              showLevelBadge: true,
              showPrice: true,
              ctaLabel: "Order Item",
            },
          }),
        ]),
      ],
    }),
    buildContactMapSection(),
  ];
}

const RAW_PAGE_PRESETS = [
  {
    key: "school-complex",
    id: "school-complex",
    name: "School Complex Home",
    category: "school",
    description:
      "Complete flagship landing page for an education complex with hero, counters, live departments, testimonials, and contact form.",
    global_styles: { ...DEFAULT_GLOBAL_STYLES },
    build: buildSchoolComplexPageSchema,
  },
  {
    key: "language-academy",
    id: "language-academy",
    name: "Language Academy",
    category: "academy",
    description:
      "Modern language institute page featuring CEFR levels, immersion workshops, and inquiry form.",
    global_styles: {
      ...DEFAULT_GLOBAL_STYLES,
      primaryColor: "#0ea5e9",
      secondaryColor: "#f59e0b",
    },
    build: buildLanguageAcademyPageSchema,
  },
  {
    key: "dawarat-workshops",
    id: "dawarat-workshops",
    name: "Dawarat & Intensive Workshops",
    category: "dawarat",
    description:
      "Event-ready landing page showcasing live dawarat sessions, amphitheater seating, FAQ, and registration.",
    global_styles: {
      ...DEFAULT_GLOBAL_STYLES,
      primaryColor: "#f59e0b",
      secondaryColor: "#1d4ed8",
    },
    build: buildDawaratPageSchema,
  },
  {
    key: "academic-library",
    id: "academic-library",
    name: "Academic Library & Bookstore",
    category: "library",
    description:
      "Bookstore and study-resource landing page with live catalog integration and order inquiries.",
    global_styles: {
      ...DEFAULT_GLOBAL_STYLES,
      primaryColor: "#8b5cf6",
      secondaryColor: "#f59e0b",
    },
    build: buildLibraryPageSchema,
  },
  {
    key: "blank",
    id: "blank",
    name: "Blank Canvas",
    category: "basic",
    description: "Start clean with a single empty section ready for drag-and-drop widgets.",
    global_styles: { ...DEFAULT_GLOBAL_STYLES },
    build: () => [createSection([100])],
  },
];

export const PAGE_PRESETS = RAW_PAGE_PRESETS.map((preset) => {
  const schema = preset.build();
  return {
    key: preset.key,
    id: preset.id,
    name: preset.name,
    category: preset.category,
    description: preset.description,
    global_styles: preset.global_styles,
    schema,
    create: () => ({
      global_styles: { ...preset.global_styles },
      schema: preset.build().map((sec) => cloneNodeWithNewIds(sec)),
    }),
  };
});

export function instantiatePagePreset(keyOrPreset) {
  const found =
    typeof keyOrPreset === "string"
      ? PAGE_PRESETS.find((item) => item.key === keyOrPreset || item.id === keyOrPreset)
      : keyOrPreset;
  if (!found) {
    return {
      global_styles: { ...DEFAULT_GLOBAL_STYLES },
      schema: [createSection([100])],
    };
  }
  if (typeof found.create === "function") return found.create();
  return {
    global_styles: { ...DEFAULT_GLOBAL_STYLES, ...(found.global_styles || {}) },
    schema: Array.isArray(found.schema)
      ? found.schema.map((sec) => cloneNodeWithNewIds(sec))
      : [createSection([100])],
  };
}

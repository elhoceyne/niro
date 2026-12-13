<?php

namespace App\Services;

class StarterLandingTemplates
{
    public static function globalStylesDefaults(): array
    {
        return [
            'primaryColor' => '#1d4ed8',
            'secondaryColor' => '#f59e0b',
            'backgroundColor' => '#ffffff',
            'surfaceColor' => '#f8fafc',
            'textColor' => '#0f172a',
            'mutedTextColor' => '#475569',
            'headingFont' => 'Plus Jakarta Sans',
            'bodyFont' => 'Inter',
            'borderRadius' => '16px',
            'containerMaxWidth' => '1200px',
            'buttonStyle' => 'rounded',
        ];
    }

    /**
     * Default multi-department blueprint provisioned for a full educational complex.
     *
     * @return array<int, array<string, mixed>>
     */
    public static function defaultDepartments(): array
    {
        return [
            [
                'name' => 'General School',
                'slug' => 'school',
                'type' => 'school',
                'description' => 'Primary, middle, and high school academic tutoring and exam preparation tracks.',
                'icon' => 'GraduationCap',
                'accent_color' => '#1d4ed8',
                'annex_key' => 'school',
                'sort_order' => 1,
                'preset_key' => 'school-complex',
            ],
            [
                'name' => 'Language Academy',
                'slug' => 'academy',
                'type' => 'academy',
                'description' => 'CEFR-aligned English, French, German, Spanish, and Arabic communication programs.',
                'icon' => 'Languages',
                'accent_color' => '#0ea5e9',
                'annex_key' => 'academy',
                'sort_order' => 2,
                'preset_key' => 'language-academy',
            ],
            [
                'name' => 'Vocational Institute',
                'slug' => 'profession',
                'type' => 'profession',
                'description' => 'Hands-on career certifications in software, accounting, design, and applied trades.',
                'icon' => 'Briefcase',
                'accent_color' => '#10b981',
                'annex_key' => 'profession',
                'sort_order' => 3,
                'preset_key' => 'vocational-institute',
            ],
            [
                'name' => 'Dawarat & Bootcamps',
                'slug' => 'dawarat',
                'type' => 'dawarat',
                'description' => 'Intensive seasonal revision workshops, amphitheater masterclasses, and ticketed events.',
                'icon' => 'Sparkles',
                'accent_color' => '#f59e0b',
                'annex_key' => 'dawarat',
                'sort_order' => 4,
                'preset_key' => 'dawarat-workshops',
            ],
            [
                'name' => 'Academic Library',
                'slug' => 'library',
                'type' => 'library',
                'description' => 'Curated textbooks, exam workbooks, study kits, and institutional bookstore catalog.',
                'icon' => 'BookOpen',
                'accent_color' => '#8b5cf6',
                'annex_key' => 'library',
                'sort_order' => 5,
                'preset_key' => 'academic-library',
            ],
        ];
    }

    /**
     * @return array<string, array<string, mixed>>
     */
    public static function allPresets(): array
    {
        return [
            'school-complex' => self::schoolComplexPreset(),
            'language-academy' => self::languageAcademyPreset(),
            'vocational-institute' => self::vocationalInstitutePreset(),
            'dawarat-workshops' => self::dawaratWorkshopsPreset(),
            'academic-library' => self::academicLibraryPreset(),
        ];
    }

    public static function findPreset(string $key): ?array
    {
        return self::allPresets()[$key] ?? null;
    }

    protected static function schoolComplexPreset(): array
    {
        return [
            'key' => 'school-complex',
            'name' => 'School Complex Home',
            'category' => 'school',
            'description' => 'Complete flagship landing page for an education complex with hero, counters, live departments, testimonials, pricing, FAQ, and contact form.',
            'thumbnail' => '/images/templates/school-complex.png',
            'global_styles' => self::globalStylesDefaults(),
            'schema' => [
                self::section('sec-hero', [
                    self::column('col-hero-left', 60, [
                        self::widget('w-hero-main', 'hero', [
                            'badge' => 'Admissions Open 2026 / 2027',
                            'title' => 'Shaping Confident Scholars Across Every Discipline',
                            'subtitle' => 'An integrated multi-department campus uniting K-12 academic excellence, language mastery, vocational certifications, intensive dawarat, and a curated library.',
                            'primaryCtaLabel' => 'Explore Programs',
                            'primaryCtaHref' => '#departments',
                            'secondaryCtaLabel' => 'Book Campus Visit',
                            'secondaryCtaHref' => '#contact',
                            'alignment' => 'left',
                        ], [
                            'padding' => '16px 0',
                        ]),
                    ]),
                    self::column('col-hero-right', 40, [
                        self::widget('w-hero-media', 'image', [
                            'src' => '/images/campus-hero.jpg',
                            'alt' => 'Students collaborating in modern campus classrooms',
                            'caption' => 'Smart classrooms, amphitheaters, and student progress tracking.',
                            'aspectRatio' => '4:3',
                        ], [
                            'borderRadius' => '20px',
                            'shadow' => 'lg',
                        ]),
                    ]),
                ], [
                    'anchor' => 'hero',
                    'layout' => 'contained',
                    'verticalAlign' => 'center',
                ], [
                    'background' => 'linear-gradient(135deg, #eff6ff 0%, #ffffff 65%, #fef3c7 100%)',
                    'paddingTop' => '72px',
                    'paddingBottom' => '72px',
                ]),

                self::section('sec-stats', [
                    self::column('col-stat-1', 25, [
                        self::widget('w-stat-students', 'counter', [
                            'value' => 2400,
                            'suffix' => '+',
                            'label' => 'Active Students',
                            'icon' => 'Users',
                        ]),
                    ]),
                    self::column('col-stat-2', 25, [
                        self::widget('w-stat-depts', 'counter', [
                            'value' => 5,
                            'suffix' => '',
                            'label' => 'Specialized Departments',
                            'icon' => 'Building2',
                        ]),
                    ]),
                    self::column('col-stat-3', 25, [
                        self::widget('w-stat-teachers', 'counter', [
                            'value' => 85,
                            'suffix' => '+',
                            'label' => 'Certified Instructors',
                            'icon' => 'Award',
                        ]),
                    ]),
                    self::column('col-stat-4', 25, [
                        self::widget('w-stat-success', 'counter', [
                            'value' => 97,
                            'suffix' => '%',
                            'label' => 'Exam Pass Rate',
                            'icon' => 'TrendingUp',
                        ]),
                    ]),
                ], [
                    'anchor' => 'stats',
                    'layout' => 'contained',
                    'gap' => '24px',
                ], [
                    'backgroundColor' => '#0f172a',
                    'textColor' => '#ffffff',
                    'paddingTop' => '48px',
                    'paddingBottom' => '48px',
                ]),

                self::section('sec-departments', [
                    self::column('col-depts-full', 100, [
                        self::widget('w-depts-heading', 'heading', [
                            'eyebrow' => 'Our Campus Ecosystem',
                            'title' => 'Five Integrated Learning Departments',
                            'subtitle' => 'Each department operates with dedicated curricula, schedules, and student portals under one unified campus.',
                            'alignment' => 'center',
                            'level' => 'h2',
                        ]),
                        self::widget('w-live-departments', 'live-departments', [
                            'columns' => 3,
                            'showDescription' => true,
                            'showActionLink' => true,
                            'ctaLabel' => 'View Department',
                        ]),
                    ]),
                ], [
                    'anchor' => 'departments',
                    'layout' => 'contained',
                ], [
                    'backgroundColor' => '#f8fafc',
                    'paddingTop' => '72px',
                    'paddingBottom' => '72px',
                ]),

                self::section('sec-testimonials', [
                    self::column('col-test-header', 100, [
                        self::widget('w-test-heading', 'heading', [
                            'eyebrow' => 'Community Voices',
                            'title' => 'Trusted by Families and Learners',
                            'alignment' => 'center',
                            'level' => 'h2',
                        ]),
                    ]),
                    self::column('col-test-1', 50, [
                        self::widget('w-testimonial-1', 'testimonial', [
                            'quote' => 'The combination of weekly school support groups and intensive BAC dawarat boosted my daughter’s confidence and final average dramatically.',
                            'author' => 'Meriem Benali',
                            'role' => 'Parent of High School Senior',
                            'rating' => 5,
                        ]),
                    ]),
                    self::column('col-test-2', 50, [
                        self::widget('w-testimonial-2', 'testimonial', [
                            'quote' => 'From C1 English classes to practical web development workshops, every instructor tracks progress with real clarity.',
                            'author' => 'Yacine Khelifi',
                            'role' => 'Academy & Vocational Student',
                            'rating' => 5,
                        ]),
                    ]),
                ], [
                    'anchor' => 'testimonials',
                    'layout' => 'contained',
                    'gap' => '24px',
                ], [
                    'backgroundColor' => '#ffffff',
                    'paddingTop' => '72px',
                    'paddingBottom' => '72px',
                ]),

                self::section('sec-pricing-faq', [
                    self::column('col-pricing', 50, [
                        self::widget('w-pricing-tuition', 'pricing-card', [
                            'badge' => 'Most Popular',
                            'title' => 'All-Access Academic Pack',
                            'price' => '4,500 DZD',
                            'period' => 'per month',
                            'description' => 'Includes core subject groups, digital attendance tracking, mock exams, and library member discounts.',
                            'features' => [
                                'Small-group weekly sessions',
                                'Parent & student mobile portal',
                                'Monthly diagnostic exams',
                                'Priority seating for seasonal dawarat',
                            ],
                            'ctaLabel' => 'Enroll Now',
                            'ctaHref' => '#contact',
                            'highlighted' => true,
                        ]),
                    ]),
                    self::column('col-faq', 50, [
                        self::widget('w-faq-list', 'faq', [
                            'title' => 'Frequently Asked Questions',
                            'items' => [
                                [
                                    'question' => 'Can students enroll in multiple departments at once?',
                                    'answer' => 'Yes. A single student account links seamlessly across General School, Language Academy, Dawarat, and Library purchases.',
                                ],
                                [
                                    'question' => 'How do parents monitor attendance and exam results?',
                                    'answer' => 'Real-time presence logs, payment receipts, and exam mark sheets are accessible from the family dashboard.',
                                ],
                                [
                                    'question' => 'Are placement tests required for language courses?',
                                    'answer' => 'Yes, every new language learner completes a quick CEFR assessment to join the right level group.',
                                ],
                            ],
                        ]),
                    ]),
                ], [
                    'anchor' => 'tuition',
                    'layout' => 'contained',
                    'gap' => '32px',
                ], [
                    'backgroundColor' => '#f8fafc',
                    'paddingTop' => '72px',
                    'paddingBottom' => '72px',
                ]),

                self::section('sec-contact', [
                    self::column('col-contact-info', 45, [
                        self::widget('w-contact-heading', 'heading', [
                            'eyebrow' => 'Get in Touch',
                            'title' => 'Visit Our Campus or Request an Orientation Call',
                            'subtitle' => 'Our admissions advisors respond within one business day with schedules, placement slots, and tuition guidance.',
                            'alignment' => 'left',
                            'level' => 'h2',
                        ]),
                        self::widget('w-contact-details', 'text', [
                            'content' => 'Open Saturday to Thursday, 08:30 – 19:00. Walk-in registration and placement assessments available daily.',
                        ]),
                    ]),
                    self::column('col-contact-form', 55, [
                        self::widget('w-contact-form', 'contact-form', [
                            'title' => 'Send Admissions Inquiry',
                            'submitLabel' => 'Request Callback',
                            'successMessage' => 'Thank you! Our admissions office received your inquiry.',
                            'showPhone' => true,
                        ]),
                    ]),
                ], [
                    'anchor' => 'contact',
                    'layout' => 'contained',
                    'gap' => '32px',
                ], [
                    'backgroundColor' => '#ffffff',
                    'paddingTop' => '72px',
                    'paddingBottom' => '84px',
                ]),
            ],
        ];
    }

    protected static function languageAcademyPreset(): array
    {
        $styles = array_merge(self::globalStylesDefaults(), [
            'primaryColor' => '#0ea5e9',
            'secondaryColor' => '#f59e0b',
        ]);

        return [
            'key' => 'language-academy',
            'name' => 'Language Academy',
            'category' => 'academy',
            'description' => 'Modern language institute page featuring CEFR levels, immersion workshops, student outcomes, and inquiry form.',
            'thumbnail' => '/images/templates/language-academy.png',
            'global_styles' => $styles,
            'schema' => [
                self::section('sec-lang-hero', [
                    self::column('col-lang-hero', 100, [
                        self::widget('w-lang-hero', 'hero', [
                            'badge' => 'CEFR A1 to C2 Certified Tracks',
                            'title' => 'Speak Globally with Immersion-First Language Coaching',
                            'subtitle' => 'Interactive conversation labs, IELTS & TCF exam prep, and small speaking cohorts led by certified linguists.',
                            'primaryCtaLabel' => 'Book Free Placement Test',
                            'primaryCtaHref' => '#contact',
                            'secondaryCtaLabel' => 'View Tracks',
                            'secondaryCtaHref' => '#tracks',
                            'alignment' => 'center',
                        ]),
                    ]),
                ], [
                    'anchor' => 'hero',
                    'layout' => 'contained',
                ], [
                    'background' => 'linear-gradient(135deg, #e0f2fe 0%, #ffffff 70%)',
                    'paddingTop' => '76px',
                    'paddingBottom' => '76px',
                ]),

                self::section('sec-lang-tracks', [
                    self::column('col-track-1', 33, [
                        self::widget('w-track-english', 'feature-card', [
                            'icon' => 'Globe',
                            'title' => 'General & Business English',
                            'description' => 'Fluency-driven modules from A1 foundations to executive C1 presentations and IELTS readiness.',
                        ]),
                    ]),
                    self::column('col-track-2', 33, [
                        self::widget('w-track-french', 'feature-card', [
                            'icon' => 'MessageCircle',
                            'title' => 'French & TCF / DELF Prep',
                            'description' => 'Structured oral and written mastery designed for university admissions and professional mobility.',
                        ]),
                    ]),
                    self::column('col-track-3', 34, [
                        self::widget('w-track-multilingual', 'feature-card', [
                            'icon' => 'Sparkles',
                            'title' => 'German, Spanish & Kids Clubs',
                            'description' => 'Weekend immersion clubs for youth and targeted A1–B2 pathways for international study.',
                        ]),
                    ]),
                ], [
                    'anchor' => 'tracks',
                    'layout' => 'contained',
                    'gap' => '24px',
                ], [
                    'backgroundColor' => '#f8fafc',
                    'paddingTop' => '64px',
                    'paddingBottom' => '64px',
                ]),

                self::section('sec-lang-stats', [
                    self::column('col-lang-stat-1', 33, [
                        self::widget('w-lang-stat-1', 'counter', [
                            'value' => 12,
                            'suffix' => ' max',
                            'label' => 'Learners per Cohort',
                            'icon' => 'Users',
                        ]),
                    ]),
                    self::column('col-lang-stat-2', 33, [
                        self::widget('w-lang-stat-2', 'counter', [
                            'value' => 6,
                            'suffix' => ' levels',
                            'label' => 'CEFR Progression',
                            'icon' => 'Layers',
                        ]),
                    ]),
                    self::column('col-lang-stat-3', 34, [
                        self::widget('w-lang-stat-3', 'counter', [
                            'value' => 94,
                            'suffix' => '%',
                            'label' => 'Target Score Achievement',
                            'icon' => 'Award',
                        ]),
                    ]),
                ], [
                    'anchor' => 'outcomes',
                    'layout' => 'contained',
                    'gap' => '24px',
                ], [
                    'backgroundColor' => '#0c4a6e',
                    'textColor' => '#ffffff',
                    'paddingTop' => '48px',
                    'paddingBottom' => '48px',
                ]),

                self::section('sec-lang-contact', [
                    self::column('col-lang-contact', 100, [
                        self::widget('w-lang-form', 'contact-form', [
                            'title' => 'Reserve Your Language Placement Slot',
                            'submitLabel' => 'Schedule Assessment',
                            'successMessage' => 'Your placement assessment request has been saved.',
                            'showPhone' => true,
                        ]),
                    ]),
                ], [
                    'anchor' => 'contact',
                    'layout' => 'contained',
                ], [
                    'backgroundColor' => '#ffffff',
                    'paddingTop' => '64px',
                    'paddingBottom' => '72px',
                ]),
            ],
        ];
    }

    protected static function vocationalInstitutePreset(): array
    {
        $styles = array_merge(self::globalStylesDefaults(), [
            'primaryColor' => '#10b981',
            'secondaryColor' => '#1d4ed8',
        ]);

        return [
            'key' => 'vocational-institute',
            'name' => 'Vocational & Career Institute',
            'category' => 'profession',
            'description' => 'Skills-focused institute template highlighting practical labs, portfolio projects, and industry certifications.',
            'thumbnail' => '/images/templates/vocational-institute.png',
            'global_styles' => $styles,
            'schema' => [
                self::section('sec-voc-hero', [
                    self::column('col-voc-hero', 100, [
                        self::widget('w-voc-hero', 'hero', [
                            'badge' => 'Practical Career Diplomas',
                            'title' => 'Master Market-Ready Skills Through Studio & Lab Practice',
                            'subtitle' => 'Project-based training in web engineering, digital design, accounting systems, and office management.',
                            'primaryCtaLabel' => 'Apply for Next Intake',
                            'primaryCtaHref' => '#contact',
                            'secondaryCtaLabel' => 'Explore Tracks',
                            'secondaryCtaHref' => '#tracks',
                            'alignment' => 'left',
                        ]),
                    ]),
                ], [
                    'anchor' => 'hero',
                    'layout' => 'contained',
                ], [
                    'background' => 'linear-gradient(135deg, #ecfdf5 0%, #ffffff 70%)',
                    'paddingTop' => '72px',
                    'paddingBottom' => '72px',
                ]),

                self::section('sec-voc-tracks', [
                    self::column('col-voc-1', 33, [
                        self::widget('w-voc-dev', 'feature-card', [
                            'icon' => 'Code2',
                            'title' => 'Full-Stack Web & Mobile',
                            'description' => 'Build production apps with modern JavaScript, Laravel APIs, and relational databases.',
                        ]),
                    ]),
                    self::column('col-voc-2', 33, [
                        self::widget('w-voc-design', 'feature-card', [
                            'icon' => 'Palette',
                            'title' => 'UI/UX & Brand Design',
                            'description' => 'Hands-on typography, Figma design systems, and real client brief critiques.',
                        ]),
                    ]),
                    self::column('col-voc-3', 34, [
                        self::widget('w-voc-finance', 'feature-card', [
                            'icon' => 'Calculator',
                            'title' => 'Accounting & Office Suite',
                            'description' => 'Applied financial bookkeeping, tax workflows, and automated Excel reporting.',
                        ]),
                    ]),
                ], [
                    'anchor' => 'tracks',
                    'layout' => 'contained',
                    'gap' => '24px',
                ], [
                    'backgroundColor' => '#f8fafc',
                    'paddingTop' => '64px',
                    'paddingBottom' => '64px',
                ]),

                self::section('sec-voc-pricing', [
                    self::column('col-voc-plan', 50, [
                        self::widget('w-voc-pricing', 'pricing-card', [
                            'badge' => 'Career Accelerator',
                            'title' => '16-Week Certified Cohort',
                            'price' => '18,000 DZD',
                            'period' => 'per module',
                            'description' => 'Includes lab workstation access, mentorship reviews, capstone evaluation, and official certificate.',
                            'features' => [
                                '80% hands-on studio practice',
                                'Portfolio & CV review workshop',
                                'Employer showcase day',
                            ],
                            'ctaLabel' => 'Reserve a Seat',
                            'ctaHref' => '#contact',
                            'highlighted' => true,
                        ]),
                    ]),
                    self::column('col-voc-form-col', 50, [
                        self::widget('w-voc-form', 'contact-form', [
                            'title' => 'Request Syllabus & Cohort Dates',
                            'submitLabel' => 'Send Request',
                            'successMessage' => 'Thank you! Our career advisor will send the syllabus shortly.',
                            'showPhone' => true,
                        ]),
                    ]),
                ], [
                    'anchor' => 'contact',
                    'layout' => 'contained',
                    'gap' => '32px',
                ], [
                    'backgroundColor' => '#ffffff',
                    'paddingTop' => '64px',
                    'paddingBottom' => '72px',
                ]),
            ],
        ];
    }

    protected static function dawaratWorkshopsPreset(): array
    {
        $styles = array_merge(self::globalStylesDefaults(), [
            'primaryColor' => '#f59e0b',
            'secondaryColor' => '#1d4ed8',
        ]);

        return [
            'key' => 'dawarat-workshops',
            'name' => 'Dawarat & Intensive Workshops',
            'category' => 'dawarat',
            'description' => 'Event-ready landing page showcasing live dawarat sessions, amphitheater seating, schedules, and registration.',
            'thumbnail' => '/images/templates/dawarat-workshops.png',
            'global_styles' => $styles,
            'schema' => [
                self::section('sec-daw-hero', [
                    self::column('col-daw-hero', 100, [
                        self::widget('w-daw-hero', 'hero', [
                            'badge' => 'Amphitheater Masterclasses',
                            'title' => 'High-Impact Revision Dawarat & Live Exam Bootcamps',
                            'subtitle' => 'Focused multi-hour sessions in our main amphitheaters with printed problem sets, seat reservation, and top subject lecturers.',
                            'primaryCtaLabel' => 'Browse Upcoming Dawarat',
                            'primaryCtaHref' => '#live-dawarat',
                            'secondaryCtaLabel' => 'Ask a Question',
                            'secondaryCtaHref' => '#contact',
                            'alignment' => 'center',
                        ]),
                    ]),
                ], [
                    'anchor' => 'hero',
                    'layout' => 'contained',
                ], [
                    'background' => 'linear-gradient(135deg, #fffbeb 0%, #ffffff 70%)',
                    'paddingTop' => '72px',
                    'paddingBottom' => '64px',
                ]),

                self::section('sec-daw-live', [
                    self::column('col-daw-live', 100, [
                        self::widget('w-daw-heading', 'heading', [
                            'eyebrow' => 'Live Schedule',
                            'title' => 'Upcoming Intensive Workshops & Seminars',
                            'subtitle' => 'Automatically synced with live dawarat groups and amphitheater seat availability.',
                            'alignment' => 'center',
                            'level' => 'h2',
                        ]),
                        self::widget('w-live-dawarat', 'live-dawarat', [
                            'limit' => 6,
                            'showSeatsRemaining' => true,
                            'showPrice' => true,
                            'ctaLabel' => 'Reserve Ticket',
                        ]),
                    ]),
                ], [
                    'anchor' => 'live-dawarat',
                    'layout' => 'contained',
                ], [
                    'backgroundColor' => '#f8fafc',
                    'paddingTop' => '64px',
                    'paddingBottom' => '64px',
                ]),

                self::section('sec-daw-faq-contact', [
                    self::column('col-daw-faq', 50, [
                        self::widget('w-daw-faq', 'faq', [
                            'title' => 'Workshop & Ticketing FAQ',
                            'items' => [
                                [
                                    'question' => 'How do amphitheater seats work?',
                                    'answer' => 'Each ticket reserves a numbered row and seat inside the assigned amphitheater.',
                                ],
                                [
                                    'question' => 'Are study handouts included with the ticket?',
                                    'answer' => 'Yes, every participant receives printed summary sheets and solved past-paper booklets at check-in.',
                                ],
                            ],
                        ]),
                    ]),
                    self::column('col-daw-contact', 50, [
                        self::widget('w-daw-form', 'contact-form', [
                            'title' => 'Group Booking & Workshop Support',
                            'submitLabel' => 'Send Message',
                            'successMessage' => 'Received! Our events desk will reply shortly.',
                            'showPhone' => true,
                        ]),
                    ]),
                ], [
                    'anchor' => 'contact',
                    'layout' => 'contained',
                    'gap' => '32px',
                ], [
                    'backgroundColor' => '#ffffff',
                    'paddingTop' => '64px',
                    'paddingBottom' => '72px',
                ]),
            ],
        ];
    }

    protected static function academicLibraryPreset(): array
    {
        $styles = array_merge(self::globalStylesDefaults(), [
            'primaryColor' => '#8b5cf6',
            'secondaryColor' => '#f59e0b',
        ]);

        return [
            'key' => 'academic-library',
            'name' => 'Academic Library & Bookstore',
            'category' => 'library',
            'description' => 'Bookstore and study-resource landing page with live catalog integration, level filters, and order inquiries.',
            'thumbnail' => '/images/templates/academic-library.png',
            'global_styles' => $styles,
            'schema' => [
                self::section('sec-lib-hero', [
                    self::column('col-lib-hero', 100, [
                        self::widget('w-lib-hero', 'hero', [
                            'badge' => 'Curated Study Resources',
                            'title' => 'Essential Textbooks, Annotated Guides & Exam Compendiums',
                            'subtitle' => 'Everything students need for school mastery, language certification, and intensive revision—available on campus and online.',
                            'primaryCtaLabel' => 'Browse Catalog',
                            'primaryCtaHref' => '#catalog',
                            'secondaryCtaLabel' => 'Bulk School Orders',
                            'secondaryCtaHref' => '#contact',
                            'alignment' => 'center',
                        ]),
                    ]),
                ], [
                    'anchor' => 'hero',
                    'layout' => 'contained',
                ], [
                    'background' => 'linear-gradient(135deg, #f5f3ff 0%, #ffffff 70%)',
                    'paddingTop' => '72px',
                    'paddingBottom' => '64px',
                ]),

                self::section('sec-lib-live', [
                    self::column('col-lib-live', 100, [
                        self::widget('w-lib-heading', 'heading', [
                            'eyebrow' => 'In Stock Now',
                            'title' => 'Featured Books & Study Kits',
                            'subtitle' => 'Synced directly from our campus library inventory.',
                            'alignment' => 'center',
                            'level' => 'h2',
                        ]),
                        self::widget('w-live-library', 'live-library', [
                            'limit' => 8,
                            'columns' => 4,
                            'showLevelBadge' => true,
                            'showPrice' => true,
                            'ctaLabel' => 'Order Item',
                        ]),
                    ]),
                ], [
                    'anchor' => 'catalog',
                    'layout' => 'contained',
                ], [
                    'backgroundColor' => '#f8fafc',
                    'paddingTop' => '64px',
                    'paddingBottom' => '64px',
                ]),

                self::section('sec-lib-contact', [
                    self::column('col-lib-testimonial', 45, [
                        self::widget('w-lib-testimonial', 'testimonial', [
                            'quote' => 'Having teacher-curated annales and bilingual reference books right inside the school campus saves our family hours every semester.',
                            'author' => 'Karim Mansouri',
                            'role' => 'Parent & Library Member',
                            'rating' => 5,
                        ]),
                    ]),
                    self::column('col-lib-form-col', 55, [
                        self::widget('w-lib-form', 'contact-form', [
                            'title' => 'Request a Book Title or Bulk Order',
                            'submitLabel' => 'Submit Request',
                            'successMessage' => 'Your library inquiry has been logged!',
                            'showPhone' => true,
                        ]),
                    ]),
                ], [
                    'anchor' => 'contact',
                    'layout' => 'contained',
                    'gap' => '32px',
                ], [
                    'backgroundColor' => '#ffffff',
                    'paddingTop' => '64px',
                    'paddingBottom' => '72px',
                ]),
            ],
        ];
    }

    protected static function section(string $id, array $columns, array $settings = [], array $styles = []): array
    {
        return [
            'id' => $id,
            'type' => 'section',
            'settings' => $settings,
            'styles' => $styles,
            'columns' => $columns,
        ];
    }

    protected static function column(string $id, int $width, array $widgets, array $settings = [], array $styles = []): array
    {
        return [
            'id' => $id,
            'type' => 'column',
            'width' => $width,
            'settings' => $settings,
            'styles' => $styles,
            'widgets' => $widgets,
        ];
    }

    protected static function widget(string $id, string $type, array $settings = [], array $styles = []): array
    {
        return [
            'id' => $id,
            'type' => $type,
            'settings' => $settings,
            'styles' => $styles,
        ];
    }
}

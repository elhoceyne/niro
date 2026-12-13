export const WIDGET_CATEGORIES = [
  {
    id: "basic",
    key: "basic",
    label: "Basic",
    description: "Core typography, media, layout, and action blocks",
  },
  {
    id: "pro",
    key: "pro",
    label: "Pro",
    description: "Interactive marketing, conversion, and structured sections",
  },
  {
    id: "dynamic",
    key: "dynamic",
    label: "Dynamic Campus",
    description: "Live campus data synced from your school database",
  },
];

const ALIGNMENT_OPTIONS = [
  { label: "Left", value: "left" },
  { label: "Center", value: "center" },
  { label: "Right", value: "right" },
];

const ASPECT_RATIO_OPTIONS = [
  { label: "Auto", value: "auto" },
  { label: "16:9 (Widescreen)", value: "16:9" },
  { label: "4:3 (Standard)", value: "4:3" },
  { label: "1:1 (Square)", value: "1:1" },
  { label: "3:4 (Portrait)", value: "3:4" },
];

const COLUMN_COUNT_OPTIONS = [
  { label: "1 Column", value: 1 },
  { label: "2 Columns", value: 2 },
  { label: "3 Columns", value: 3 },
  { label: "4 Columns", value: 4 },
];

function defineWidget({
  type,
  name,
  category,
  icon,
  description,
  keywords = [],
  defaultSettings = {},
  defaultStyles = {},
  controls = [],
  isAlias = false,
  aliasOf = null,
}) {
  return {
    type,
    name,
    category,
    icon,
    description,
    keywords,
    defaultSettings,
    defaultStyles,
    controls,
    isAlias,
    aliasOf,
  };
}

const PRICING_CONTROLS = [
  { name: "badge", label: "Badge", type: "text", placeholder: "Most Popular" },
  { name: "title", label: "Plan Title", type: "text", placeholder: "All-Access Pack" },
  { name: "price", label: "Price", type: "text", placeholder: "4,500 DZD" },
  { name: "period", label: "Billing Period", type: "text", placeholder: "per month" },
  { name: "description", label: "Description", type: "textarea" },
  {
    name: "features",
    label: "Features",
    type: "repeater",
    defaultItem: "Included campus feature",
    itemFields: [{ name: "text", label: "Feature", type: "text" }],
  },
  { name: "ctaLabel", label: "Button Label", type: "text" },
  { name: "ctaHref", label: "Button Link", type: "url" },
  { name: "highlighted", label: "Highlight Card", type: "toggle" },
  { name: "accentColor", label: "Accent Color", type: "color" },
];

const PRICING_DEFAULTS = {
  badge: "Most Popular",
  title: "All-Access Academic Pack",
  price: "4,500 DZD",
  period: "per month",
  description:
    "Includes weekly core groups, progress tracking, mock exams, and campus library benefits.",
  features: [
    "Small-group weekly sessions",
    "Parent & student portal access",
    "Monthly diagnostic evaluations",
    "Priority registration for workshops",
  ],
  ctaLabel: "Enroll Now",
  ctaHref: "#contact",
  highlighted: true,
  accentColor: "",
};

const ACCORDION_CONTROLS = [
  { name: "title", label: "Section Heading", type: "text", placeholder: "Frequently Asked Questions" },
  {
    name: "items",
    label: "Items",
    type: "repeater",
    defaultItem: { question: "New question?", answer: "Detailed answer goes here." },
    itemFields: [
      { name: "question", label: "Question / Title", type: "text" },
      { name: "answer", label: "Answer / Content", type: "textarea" },
    ],
  },
  { name: "defaultOpenFirst", label: "Expand First Item", type: "toggle" },
  { name: "allowMultiple", label: "Allow Multiple Open", type: "toggle" },
];

const ACCORDION_DEFAULTS = {
  title: "Frequently Asked Questions",
  items: [
    {
      question: "How do I enroll in a program?",
      answer:
        "Submit an inquiry using the admissions form or visit our campus reception desk to complete placement and registration.",
    },
    {
      question: "Are schedules flexible for school and university students?",
      answer:
        "Yes, we offer morning, evening, and weekend cohorts across all academic and language tracks.",
    },
  ],
  defaultOpenFirst: true,
  allowMultiple: false,
};

const ICON_BOX_CONTROLS = [
  { name: "icon", label: "Icon Name", type: "text", placeholder: "GraduationCap" },
  { name: "title", label: "Title", type: "text" },
  { name: "description", label: "Description", type: "textarea" },
  {
    name: "layout",
    label: "Icon Position",
    type: "select",
    options: [
      { label: "Top", value: "top" },
      { label: "Left", value: "left" },
    ],
  },
  { name: "iconColor", label: "Icon Color", type: "color" },
  { name: "linkLabel", label: "Link Text", type: "text", placeholder: "Learn more" },
  { name: "linkHref", label: "Link URL", type: "url" },
];

const ICON_BOX_DEFAULTS = {
  icon: "GraduationCap",
  title: "Personalized Academic Coaching",
  description:
    "Small-group instruction led by experienced educators with continuous assessment and parent feedback.",
  layout: "top",
  iconColor: "",
  linkLabel: "",
  linkHref: "",
};

export const WIDGET_REGISTRY = {
  // ---------------------------------------------------------------------------
  // BASIC WIDGETS (10)
  // ---------------------------------------------------------------------------
  heading: defineWidget({
    type: "heading",
    name: "Heading",
    category: "basic",
    icon: "Heading",
    description: "Display title with optional eyebrow badge and subtitle",
    keywords: ["title", "h1", "h2", "header", "eyebrow"],
    defaultSettings: {
      eyebrow: "",
      title: "Shape Your Academic Future",
      subtitle: "",
      level: "h2",
      alignment: "left",
      linkHref: "",
    },
    defaultStyles: {},
    controls: [
      { name: "eyebrow", label: "Eyebrow Label", type: "text", placeholder: "Overview" },
      { name: "title", label: "Heading Text", type: "text", placeholder: "Enter heading..." },
      { name: "subtitle", label: "Subtitle", type: "textarea", placeholder: "Optional supporting text" },
      {
        name: "level",
        label: "HTML Tag",
        type: "select",
        options: [
          { label: "H1", value: "h1" },
          { label: "H2", value: "h2" },
          { label: "H3", value: "h3" },
          { label: "H4", value: "h4" },
          { label: "H5", value: "h5" },
          { label: "H6", value: "h6" },
        ],
      },
      { name: "alignment", label: "Alignment", type: "select", options: ALIGNMENT_OPTIONS },
      { name: "linkHref", label: "Link URL", type: "url", placeholder: "https://..." },
    ],
  }),

  text: defineWidget({
    type: "text",
    name: "Text Editor",
    category: "basic",
    icon: "AlignLeft",
    description: "Rich paragraph block for narrative copy and descriptions",
    keywords: ["paragraph", "copy", "body", "rich text"],
    defaultSettings: {
      content:
        "Provide learners with structured mentorship, modern classrooms, and measurable academic milestones every semester.",
      alignment: "left",
      dropCap: false,
    },
    defaultStyles: {},
    controls: [
      { name: "content", label: "Content", type: "textarea", placeholder: "Write paragraph text..." },
      { name: "alignment", label: "Alignment", type: "select", options: ALIGNMENT_OPTIONS },
      { name: "dropCap", label: "Drop Cap", type: "toggle" },
    ],
  }),

  image: defineWidget({
    type: "image",
    name: "Image",
    category: "basic",
    icon: "Image",
    description: "Responsive image with aspect ratio, caption, and link",
    keywords: ["photo", "picture", "media", "banner"],
    defaultSettings: {
      src: "/images/campus-hero.jpg",
      alt: "Campus learning environment",
      caption: "",
      aspectRatio: "4:3",
      objectFit: "cover",
      linkUrl: "",
    },
    defaultStyles: {
      borderRadius: "16px",
    },
    controls: [
      { name: "src", label: "Image URL", type: "url", placeholder: "/images/campus-hero.jpg" },
      { name: "alt", label: "Alt Text", type: "text", placeholder: "Describe the image" },
      { name: "caption", label: "Caption", type: "text", placeholder: "Optional caption" },
      { name: "aspectRatio", label: "Aspect Ratio", type: "select", options: ASPECT_RATIO_OPTIONS },
      {
        name: "objectFit",
        label: "Object Fit",
        type: "select",
        options: [
          { label: "Cover", value: "cover" },
          { label: "Contain", value: "contain" },
          { label: "Fill", value: "fill" },
        ],
      },
      { name: "linkUrl", label: "Link URL", type: "url" },
    ],
  }),

  video: defineWidget({
    type: "video",
    name: "Video",
    category: "basic",
    icon: "Video",
    description: "YouTube, Vimeo, or self-hosted video player",
    keywords: ["youtube", "vimeo", "mp4", "embed", "media"],
    defaultSettings: {
      url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
      title: "Campus Tour Video",
      poster: "",
      aspectRatio: "16:9",
      autoplay: false,
      muted: false,
      loop: false,
      controls: true,
    },
    defaultStyles: {
      borderRadius: "16px",
    },
    controls: [
      { name: "url", label: "Video URL", type: "url", placeholder: "YouTube, Vimeo, or MP4 URL" },
      { name: "title", label: "Video Title", type: "text" },
      { name: "poster", label: "Poster Image URL", type: "url" },
      {
        name: "aspectRatio",
        label: "Aspect Ratio",
        type: "select",
        options: [
          { label: "16:9", value: "16:9" },
          { label: "4:3", value: "4:3" },
          { label: "1:1", value: "1:1" },
          { label: "21:9", value: "21:9" },
        ],
      },
      { name: "autoplay", label: "Autoplay", type: "toggle" },
      { name: "muted", label: "Muted", type: "toggle" },
      { name: "loop", label: "Loop", type: "toggle" },
      { name: "controls", label: "Show Controls", type: "toggle" },
    ],
  }),

  button: defineWidget({
    type: "button",
    name: "Button",
    category: "basic",
    icon: "MousePointerClick",
    description: "Call-to-action button with variants, sizing, and icon",
    keywords: ["cta", "link", "action", "submit"],
    defaultSettings: {
      label: "Explore Programs",
      href: "#departments",
      variant: "primary",
      size: "md",
      alignment: "left",
      icon: "ArrowRight",
      fullWidth: false,
      openInNewTab: false,
    },
    defaultStyles: {},
    controls: [
      { name: "label", label: "Button Text", type: "text" },
      { name: "href", label: "Link URL", type: "url", placeholder: "#contact or https://..." },
      {
        name: "variant",
        label: "Style Variant",
        type: "select",
        options: [
          { label: "Primary", value: "primary" },
          { label: "Secondary", value: "secondary" },
          { label: "Outline", value: "outline" },
          { label: "Ghost", value: "ghost" },
        ],
      },
      {
        name: "size",
        label: "Size",
        type: "select",
        options: [
          { label: "Small", value: "sm" },
          { label: "Medium", value: "md" },
          { label: "Large", value: "lg" },
        ],
      },
      { name: "alignment", label: "Alignment", type: "select", options: ALIGNMENT_OPTIONS },
      { name: "icon", label: "Icon Name", type: "text", placeholder: "ArrowRight" },
      { name: "fullWidth", label: "Full Width", type: "toggle" },
      { name: "openInNewTab", label: "Open in New Tab", type: "toggle" },
    ],
  }),

  divider: defineWidget({
    type: "divider",
    name: "Divider",
    category: "basic",
    icon: "Minus",
    description: "Horizontal separator line with customizable style and label",
    keywords: ["separator", "line", "hr", "rule"],
    defaultSettings: {
      style: "solid",
      width: "100%",
      weight: 1,
      color: "#e2e8f0",
      alignment: "center",
      label: "",
    },
    defaultStyles: {
      paddingTop: "12px",
      paddingBottom: "12px",
    },
    controls: [
      {
        name: "style",
        label: "Line Style",
        type: "select",
        options: [
          { label: "Solid", value: "solid" },
          { label: "Dashed", value: "dashed" },
          { label: "Dotted", value: "dotted" },
          { label: "Double", value: "double" },
        ],
      },
      {
        name: "width",
        label: "Width",
        type: "select",
        options: [
          { label: "100%", value: "100%" },
          { label: "75%", value: "75%" },
          { label: "50%", value: "50%" },
          { label: "25%", value: "25%" },
        ],
      },
      { name: "weight", label: "Thickness (px)", type: "slider", min: 1, max: 10, step: 1, unit: "px" },
      { name: "color", label: "Line Color", type: "color" },
      { name: "alignment", label: "Alignment", type: "select", options: ALIGNMENT_OPTIONS },
      { name: "label", label: "Center Text", type: "text", placeholder: "Optional divider text" },
    ],
  }),

  spacer: defineWidget({
    type: "spacer",
    name: "Spacer",
    category: "basic",
    icon: "MoveVertical",
    description: "Responsive vertical spacing block",
    keywords: ["gap", "space", "height", "margin"],
    defaultSettings: {
      height: 48,
      tabletHeight: 36,
      mobileHeight: 24,
    },
    defaultStyles: {},
    controls: [
      { name: "height", label: "Desktop Height (px)", type: "slider", min: 8, max: 240, step: 4, unit: "px" },
      { name: "tabletHeight", label: "Tablet Height (px)", type: "slider", min: 8, max: 200, step: 4, unit: "px" },
      { name: "mobileHeight", label: "Mobile Height (px)", type: "slider", min: 8, max: 160, step: 4, unit: "px" },
    ],
  }),

  icon: defineWidget({
    type: "icon",
    name: "Icon",
    category: "basic",
    icon: "Sparkles",
    description: "Standalone icon badge with shape, color, and link",
    keywords: ["symbol", "glyph", "badge"],
    defaultSettings: {
      icon: "Award",
      size: 32,
      color: "#1d4ed8",
      backgroundColor: "#eff6ff",
      shape: "circle",
      alignment: "left",
      linkHref: "",
    },
    defaultStyles: {},
    controls: [
      { name: "icon", label: "Icon Name", type: "text", placeholder: "Award" },
      { name: "size", label: "Icon Size (px)", type: "slider", min: 16, max: 96, step: 2, unit: "px" },
      { name: "color", label: "Icon Color", type: "color" },
      { name: "backgroundColor", label: "Background Color", type: "color" },
      {
        name: "shape",
        label: "Frame Shape",
        type: "select",
        options: [
          { label: "None", value: "none" },
          { label: "Circle", value: "circle" },
          { label: "Rounded", value: "rounded" },
          { label: "Square", value: "square" },
        ],
      },
      { name: "alignment", label: "Alignment", type: "select", options: ALIGNMENT_OPTIONS },
      { name: "linkHref", label: "Link URL", type: "url" },
    ],
  }),

  "icon-box": defineWidget({
    type: "icon-box",
    name: "Icon Box",
    category: "basic",
    icon: "LayoutGrid",
    description: "Feature card pairing an icon with a heading and description",
    keywords: ["feature", "card", "service", "highlight"],
    defaultSettings: ICON_BOX_DEFAULTS,
    defaultStyles: {
      backgroundColor: "#ffffff",
      borderRadius: "16px",
      padding: "24px",
    },
    controls: ICON_BOX_CONTROLS,
  }),

  "image-box": defineWidget({
    type: "image-box",
    name: "Image Box",
    category: "basic",
    icon: "ImagePlus",
    description: "Content card combining an image, badge, title, and copy",
    keywords: ["media card", "photo card", "feature"],
    defaultSettings: {
      src: "/images/campus-hero.jpg",
      alt: "Campus classroom",
      badge: "Program Highlight",
      title: "Interactive Study Labs",
      description:
        "Equipped learning studios with hands-on materials and dedicated faculty support.",
      imagePosition: "top",
      linkLabel: "Explore Track",
      linkHref: "#departments",
    },
    defaultStyles: {
      backgroundColor: "#ffffff",
      borderRadius: "16px",
    },
    controls: [
      { name: "src", label: "Image URL", type: "url" },
      { name: "alt", label: "Alt Text", type: "text" },
      { name: "badge", label: "Badge", type: "text" },
      { name: "title", label: "Title", type: "text" },
      { name: "description", label: "Description", type: "textarea" },
      {
        name: "imagePosition",
        label: "Image Position",
        type: "select",
        options: [
          { label: "Top", value: "top" },
          { label: "Left", value: "left" },
          { label: "Right", value: "right" },
        ],
      },
      { name: "linkLabel", label: "Link Text", type: "text" },
      { name: "linkHref", label: "Link URL", type: "url" },
    ],
  }),

  // ---------------------------------------------------------------------------
  // PRO WIDGETS (15)
  // ---------------------------------------------------------------------------
  hero: defineWidget({
    type: "hero",
    name: "Hero Banner",
    category: "pro",
    icon: "Sparkles",
    description: "High-impact hero headline block with badge and dual CTAs",
    keywords: ["banner", "header", "jumbotron", "landing"],
    defaultSettings: {
      badge: "Admissions Open 2026 / 2027",
      title: "Shaping Confident Scholars Across Every Discipline",
      subtitle:
        "An integrated campus uniting academic tutoring, language mastery, vocational certifications, and intensive workshops.",
      primaryCtaLabel: "Explore Programs",
      primaryCtaHref: "#departments",
      secondaryCtaLabel: "Book Campus Visit",
      secondaryCtaHref: "#contact",
      alignment: "left",
      backgroundImage: "",
      minHeight: "",
    },
    defaultStyles: {},
    controls: [
      { name: "badge", label: "Announcement Badge", type: "text" },
      { name: "title", label: "Hero Title", type: "text" },
      { name: "subtitle", label: "Hero Subtitle", type: "textarea" },
      { name: "primaryCtaLabel", label: "Primary Button Label", type: "text" },
      { name: "primaryCtaHref", label: "Primary Button Link", type: "url" },
      { name: "secondaryCtaLabel", label: "Secondary Button Label", type: "text" },
      { name: "secondaryCtaHref", label: "Secondary Button Link", type: "url" },
      { name: "alignment", label: "Alignment", type: "select", options: ALIGNMENT_OPTIONS },
      { name: "backgroundImage", label: "Background Image URL", type: "url" },
    ],
  }),

  counter: defineWidget({
    type: "counter",
    name: "Counter",
    category: "pro",
    icon: "Hash",
    description: "Animated numeric stat counter with prefix, suffix, and icon",
    keywords: ["stats", "number", "kpi", "metric"],
    defaultSettings: {
      value: 2400,
      prefix: "",
      suffix: "+",
      label: "Active Students",
      icon: "Users",
      duration: 1200,
    },
    defaultStyles: {},
    controls: [
      { name: "value", label: "Target Number", type: "number", min: 0 },
      { name: "prefix", label: "Prefix", type: "text", placeholder: "e.g. > " },
      { name: "suffix", label: "Suffix", type: "text", placeholder: "e.g. + or %" },
      { name: "label", label: "Label", type: "text" },
      { name: "icon", label: "Icon Name", type: "text", placeholder: "Users" },
      { name: "duration", label: "Animation Duration (ms)", type: "slider", min: 200, max: 3000, step: 100, unit: "ms" },
    ],
  }),

  progress: defineWidget({
    type: "progress",
    name: "Progress Bar",
    category: "pro",
    icon: "BarChart3",
    description: "Horizontal skill or outcome indicator bar",
    keywords: ["skill", "percentage", "bar", "metric"],
    defaultSettings: {
      title: "Exam Success Rate",
      percentage: 94,
      showPercentage: true,
      color: "#1d4ed8",
      trackColor: "#e2e8f0",
      height: 12,
      striped: false,
    },
    defaultStyles: {},
    controls: [
      { name: "title", label: "Title", type: "text" },
      { name: "percentage", label: "Percentage", type: "slider", min: 0, max: 100, step: 1, unit: "%" },
      { name: "showPercentage", label: "Show Percentage", type: "toggle" },
      { name: "color", label: "Bar Color", type: "color" },
      { name: "trackColor", label: "Track Color", type: "color" },
      { name: "height", label: "Height (px)", type: "slider", min: 4, max: 32, step: 2, unit: "px" },
      { name: "striped", label: "Striped Style", type: "toggle" },
    ],
  }),

  testimonial: defineWidget({
    type: "testimonial",
    name: "Testimonial",
    category: "pro",
    icon: "Quote",
    description: "Student or parent review card with star rating and author",
    keywords: ["quote", "review", "feedback", "rating"],
    defaultSettings: {
      quote:
        "The structured study cohorts and regular diagnostic feedback helped our child gain tremendous confidence.",
      author: "Meriem Benali",
      role: "Parent of High School Senior",
      avatar: "",
      rating: 5,
    },
    defaultStyles: {
      backgroundColor: "#ffffff",
      borderRadius: "16px",
      padding: "24px",
    },
    controls: [
      { name: "quote", label: "Quote", type: "textarea" },
      { name: "author", label: "Author Name", type: "text" },
      { name: "role", label: "Role / Program", type: "text" },
      { name: "avatar", label: "Avatar Image URL", type: "url" },
      { name: "rating", label: "Star Rating", type: "slider", min: 1, max: 5, step: 1 },
    ],
  }),

  accordion: defineWidget({
    type: "accordion",
    name: "Accordion / FAQ",
    category: "pro",
    icon: "ListCollapse",
    description: "Collapsible question & answer or syllabus accordion",
    keywords: ["faq", "collapse", "toggle", "questions"],
    defaultSettings: ACCORDION_DEFAULTS,
    defaultStyles: {},
    controls: ACCORDION_CONTROLS,
  }),

  tabs: defineWidget({
    type: "tabs",
    name: "Tabs",
    category: "pro",
    icon: "FolderKanban",
    description: "Interactive tabbed content switcher for tracks or schedules",
    keywords: ["switch", "panels", "curriculum"],
    defaultSettings: {
      style: "pills",
      alignment: "left",
      items: [
        {
          title: "Academic Support",
          icon: "GraduationCap",
          content: "Weekly small-group classes aligned with national exam curricula.",
        },
        {
          title: "Language Immersion",
          icon: "Languages",
          content: "CEFR A1–C2 speaking workshops, phonics, and international certification prep.",
        },
        {
          title: "Career Tracks",
          icon: "Briefcase",
          content: "Applied studio training in web engineering, design, and financial management.",
        },
      ],
    },
    defaultStyles: {},
    controls: [
      {
        name: "style",
        label: "Tab Style",
        type: "select",
        options: [
          { label: "Pills", value: "pills" },
          { label: "Underline", value: "underline" },
          { label: "Boxed", value: "boxed" },
        ],
      },
      { name: "alignment", label: "Alignment", type: "select", options: ALIGNMENT_OPTIONS },
      {
        name: "items",
        label: "Tab Items",
        type: "repeater",
        defaultItem: { title: "New Tab", icon: "Layers", content: "Tab details go here." },
        itemFields: [
          { name: "title", label: "Tab Label", type: "text" },
          { name: "icon", label: "Icon Name", type: "text" },
          { name: "content", label: "Tab Content", type: "textarea" },
        ],
      },
    ],
  }),

  pricing: defineWidget({
    type: "pricing",
    name: "Pricing Card",
    category: "pro",
    icon: "CreditCard",
    description: "Tuition or membership plan card with feature checklist and CTA",
    keywords: ["plan", "tuition", "fee", "package"],
    defaultSettings: PRICING_DEFAULTS,
    defaultStyles: {
      borderRadius: "20px",
      padding: "28px",
    },
    controls: PRICING_CONTROLS,
  }),

  cta: defineWidget({
    type: "cta",
    name: "Call to Action",
    category: "pro",
    icon: "Megaphone",
    description: "Conversion banner with eyebrow, headline, and action buttons",
    keywords: ["banner", "promo", "enrollment", "action"],
    defaultSettings: {
      eyebrow: "Limited Seats Available",
      title: "Ready to Join the Upcoming Cohort?",
      description:
        "Speak with an academic advisor today to find the right level, schedule, and department for your goals.",
      primaryLabel: "Request Orientation",
      primaryHref: "#contact",
      secondaryLabel: "View Schedules",
      secondaryHref: "#departments",
      layout: "split",
    },
    defaultStyles: {
      backgroundColor: "#eff6ff",
      borderRadius: "20px",
      padding: "36px",
    },
    controls: [
      { name: "eyebrow", label: "Eyebrow", type: "text" },
      { name: "title", label: "Headline", type: "text" },
      { name: "description", label: "Description", type: "textarea" },
      { name: "primaryLabel", label: "Primary Button Label", type: "text" },
      { name: "primaryHref", label: "Primary Button URL", type: "url" },
      { name: "secondaryLabel", label: "Secondary Button Label", type: "text" },
      { name: "secondaryHref", label: "Secondary Button URL", type: "url" },
      {
        name: "layout",
        label: "Layout",
        type: "select",
        options: [
          { label: "Split", value: "split" },
          { label: "Centered", value: "centered" },
        ],
      },
    ],
  }),

  alert: defineWidget({
    type: "alert",
    name: "Alert Notice",
    category: "pro",
    icon: "Info",
    description: "Highlighted notice banner for deadlines, policies, or promos",
    keywords: ["callout", "banner", "notice", "announcement"],
    defaultSettings: {
      variant: "info",
      title: "Placement Assessments Open",
      message:
        "Walk-in level evaluations run Saturday through Thursday from 09:00 to 17:00.",
      showIcon: true,
      dismissible: false,
    },
    defaultStyles: {
      borderRadius: "12px",
    },
    controls: [
      {
        name: "variant",
        label: "Severity",
        type: "select",
        options: [
          { label: "Info", value: "info" },
          { label: "Success", value: "success" },
          { label: "Warning", value: "warning" },
          { label: "Danger", value: "danger" },
        ],
      },
      { name: "title", label: "Title", type: "text" },
      { name: "message", label: "Message", type: "textarea" },
      { name: "showIcon", label: "Show Icon", type: "toggle" },
      { name: "dismissible", label: "Dismissible", type: "toggle" },
    ],
  }),

  "social-icons": defineWidget({
    type: "social-icons",
    name: "Social Icons",
    category: "pro",
    icon: "Share2",
    description: "Row of social media profile links",
    keywords: ["facebook", "instagram", "youtube", "linkedin", "whatsapp"],
    defaultSettings: {
      alignment: "left",
      shape: "circle",
      size: "md",
      items: [
        { platform: "facebook", label: "Facebook", url: "https://facebook.com" },
        { platform: "instagram", label: "Instagram", url: "https://instagram.com" },
        { platform: "youtube", label: "YouTube", url: "https://youtube.com" },
        { platform: "linkedin", label: "LinkedIn", url: "https://linkedin.com" },
      ],
    },
    defaultStyles: {},
    controls: [
      { name: "alignment", label: "Alignment", type: "select", options: ALIGNMENT_OPTIONS },
      {
        name: "shape",
        label: "Shape",
        type: "select",
        options: [
          { label: "Circle", value: "circle" },
          { label: "Rounded", value: "rounded" },
          { label: "Square", value: "square" },
        ],
      },
      {
        name: "size",
        label: "Size",
        type: "select",
        options: [
          { label: "Small", value: "sm" },
          { label: "Medium", value: "md" },
          { label: "Large", value: "lg" },
        ],
      },
      {
        name: "items",
        label: "Social Links",
        type: "repeater",
        defaultItem: { platform: "globe", label: "Website", url: "https://" },
        itemFields: [
          {
            name: "platform",
            label: "Platform",
            type: "select",
            options: [
              { label: "Facebook", value: "facebook" },
              { label: "Instagram", value: "instagram" },
              { label: "YouTube", value: "youtube" },
              { label: "LinkedIn", value: "linkedin" },
              { label: "X / Twitter", value: "twitter" },
              { label: "WhatsApp", value: "whatsapp" },
              { label: "TikTok", value: "tiktok" },
              { label: "Website", value: "globe" },
            ],
          },
          { name: "label", label: "Label", type: "text" },
          { name: "url", label: "Profile URL", type: "url" },
        ],
      },
    ],
  }),

  map: defineWidget({
    type: "map",
    name: "Campus Map",
    category: "pro",
    icon: "MapPin",
    description: "Interactive embedded map showing campus location",
    keywords: ["location", "address", "directions", "google maps"],
    defaultSettings: {
      title: "Main Campus Location",
      address: "Algiers, Algeria",
      latitude: 36.7538,
      longitude: 3.0588,
      zoom: 14,
      height: 320,
    },
    defaultStyles: {
      borderRadius: "16px",
    },
    controls: [
      { name: "title", label: "Location Title", type: "text" },
      { name: "address", label: "Search Address", type: "text", placeholder: "Street, City, Country" },
      { name: "latitude", label: "Latitude", type: "number" },
      { name: "longitude", label: "Longitude", type: "number" },
      { name: "zoom", label: "Zoom Level", type: "slider", min: 3, max: 19, step: 1 },
      { name: "height", label: "Map Height (px)", type: "slider", min: 180, max: 600, step: 20, unit: "px" },
    ],
  }),

  "contact-form": defineWidget({
    type: "contact-form",
    name: "Contact & Lead Form",
    category: "pro",
    icon: "Mail",
    description: "Admissions & lead capture form connected to CRM backend",
    keywords: ["lead", "inquiry", "form", "registration", "admissions"],
    defaultSettings: {
      title: "Send Admissions Inquiry",
      subtitle: "Our advisors respond within one business day.",
      submitLabel: "Request Callback",
      successMessage: "Thank you! Our admissions office received your inquiry.",
      showPhone: true,
      showSubject: true,
      showDepartmentSelect: true,
    },
    defaultStyles: {
      backgroundColor: "#ffffff",
      borderRadius: "16px",
      padding: "28px",
    },
    controls: [
      { name: "title", label: "Form Title", type: "text" },
      { name: "subtitle", label: "Subtitle", type: "text" },
      { name: "submitLabel", label: "Submit Button Label", type: "text" },
      { name: "successMessage", label: "Success Confirmation", type: "textarea" },
      { name: "showPhone", label: "Show Phone Field", type: "toggle" },
      { name: "showSubject", label: "Show Subject Field", type: "toggle" },
      { name: "showDepartmentSelect", label: "Show Department Selector", type: "toggle" },
    ],
  }),

  gallery: defineWidget({
    type: "gallery",
    name: "Image Gallery",
    category: "pro",
    icon: "Images",
    description: "Responsive multi-image campus gallery grid",
    keywords: ["photos", "grid", "showcase", "media"],
    defaultSettings: {
      columns: 3,
      gap: 16,
      aspectRatio: "4:3",
      lightbox: true,
      items: [
        { src: "/images/campus-hero.jpg", alt: "Main Campus Hall", caption: "Main Study Hall" },
        { src: "/images/campus-hero.jpg", alt: "Language Lab", caption: "Language Immersion Lab" },
        { src: "/images/campus-hero.jpg", alt: "Academic Library", caption: "Campus Bookstore & Library" },
      ],
    },
    defaultStyles: {},
    controls: [
      { name: "columns", label: "Columns", type: "select", options: COLUMN_COUNT_OPTIONS },
      { name: "gap", label: "Grid Gap (px)", type: "slider", min: 0, max: 40, step: 4, unit: "px" },
      { name: "aspectRatio", label: "Aspect Ratio", type: "select", options: ASPECT_RATIO_OPTIONS },
      { name: "lightbox", label: "Enable Lightbox Preview", type: "toggle" },
      {
        name: "items",
        label: "Gallery Images",
        type: "repeater",
        defaultItem: { src: "/images/campus-hero.jpg", alt: "Campus photo", caption: "" },
        itemFields: [
          { name: "src", label: "Image URL", type: "url" },
          { name: "alt", label: "Alt Text", type: "text" },
          { name: "caption", label: "Caption", type: "text" },
        ],
      },
    ],
  }),

  html: defineWidget({
    type: "html",
    name: "Custom HTML",
    category: "pro",
    icon: "Code2",
    description: "Embed custom HTML markup or third-party widgets",
    keywords: ["embed", "code", "snippet", "iframe"],
    defaultSettings: {
      code: '<div style="padding: 16px; border: 1px dashed #cbd5e1; border-radius: 12px; text-align: center;">Custom HTML Block</div>',
      sandboxed: true,
    },
    defaultStyles: {},
    controls: [
      { name: "code", label: "HTML Markup", type: "textarea", placeholder: "<div>...</div>" },
      { name: "sandboxed", label: "Sanitize Unsafe Scripts", type: "toggle" },
    ],
  }),

  "inner-section": defineWidget({
    type: "inner-section",
    name: "Inner Section",
    category: "pro",
    icon: "Columns2",
    description: "Nested multi-column grid container inside a column",
    keywords: ["nested", "columns", "grid", "container"],
    defaultSettings: {
      columnsCount: 2,
      gap: "16px",
      verticalAlign: "stretch",
      items: [
        { title: "Left Sub-Card", description: "Nested content column 1." },
        { title: "Right Sub-Card", description: "Nested content column 2." },
      ],
    },
    defaultStyles: {},
    controls: [
      {
        name: "columnsCount",
        label: "Columns",
        type: "select",
        options: [
          { label: "2 Columns", value: 2 },
          { label: "3 Columns", value: 3 },
          { label: "4 Columns", value: 4 },
        ],
      },
      { name: "gap", label: "Column Gap", type: "text", placeholder: "16px" },
      {
        name: "verticalAlign",
        label: "Vertical Align",
        type: "select",
        options: [
          { label: "Stretch", value: "stretch" },
          { label: "Top", value: "start" },
          { label: "Center", value: "center" },
          { label: "Bottom", value: "end" },
        ],
      },
      {
        name: "items",
        label: "Inner Cards",
        type: "repeater",
        defaultItem: { title: "Sub-Column", description: "Details" },
        itemFields: [
          { name: "title", label: "Title", type: "text" },
          { name: "description", label: "Description", type: "textarea" },
        ],
      },
    ],
  }),

  // ---------------------------------------------------------------------------
  // DYNAMIC CAMPUS WIDGETS (5)
  // ---------------------------------------------------------------------------
  "live-departments": defineWidget({
    type: "live-departments",
    name: "Live Departments",
    category: "dynamic",
    icon: "Building2",
    description: "Automatically lists active school departments and portals",
    keywords: ["annex", "school", "academy", "faculties", "dynamic"],
    defaultSettings: {
      columns: 3,
      limit: 6,
      showDescription: true,
      showActionLink: true,
      ctaLabel: "View Department",
    },
    defaultStyles: {},
    controls: [
      { name: "columns", label: "Grid Columns", type: "select", options: COLUMN_COUNT_OPTIONS },
      { name: "limit", label: "Max Departments", type: "number", min: 1, max: 24 },
      { name: "showDescription", label: "Show Descriptions", type: "toggle" },
      { name: "showActionLink", label: "Show Action Link", type: "toggle" },
      { name: "ctaLabel", label: "Action Label", type: "text" },
    ],
  }),

  "live-groups": defineWidget({
    type: "live-groups",
    name: "Live Groups & Classes",
    category: "dynamic",
    icon: "Users",
    description: "Displays active cohorts, class schedules, and available seats",
    keywords: ["cohorts", "classes", "courses", "schedule", "dynamic"],
    defaultSettings: {
      title: "Open Study Groups",
      columns: 3,
      limit: 6,
      departmentId: "",
      showSchedule: true,
      showCapacity: true,
      ctaLabel: "Join Group",
    },
    defaultStyles: {},
    controls: [
      { name: "title", label: "Heading", type: "text" },
      { name: "columns", label: "Grid Columns", type: "select", options: COLUMN_COUNT_OPTIONS },
      { name: "limit", label: "Max Groups", type: "number", min: 1, max: 24 },
      { name: "departmentId", label: "Filter by Department ID", type: "text", placeholder: "All departments" },
      { name: "showSchedule", label: "Show Weekly Schedule", type: "toggle" },
      { name: "showCapacity", label: "Show Capacity / Seats", type: "toggle" },
      { name: "ctaLabel", label: "Button Label", type: "text" },
    ],
  }),

  "live-teachers": defineWidget({
    type: "live-teachers",
    name: "Live Teachers",
    category: "dynamic",
    icon: "UserCheck",
    description: "Showcases verified campus instructors and subject leads",
    keywords: ["faculty", "instructors", "staff", "mentors", "dynamic"],
    defaultSettings: {
      title: "Meet Our Instructors",
      columns: 3,
      limit: 6,
      departmentId: "",
      showSpecialty: true,
      showBio: true,
    },
    defaultStyles: {},
    controls: [
      { name: "title", label: "Heading", type: "text" },
      { name: "columns", label: "Grid Columns", type: "select", options: COLUMN_COUNT_OPTIONS },
      { name: "limit", label: "Max Teachers", type: "number", min: 1, max: 24 },
      { name: "departmentId", label: "Filter by Department ID", type: "text", placeholder: "All departments" },
      { name: "showSpecialty", label: "Show Specialty", type: "toggle" },
      { name: "showBio", label: "Show Bio", type: "toggle" },
    ],
  }),

  "live-dawarat": defineWidget({
    type: "live-dawarat",
    name: "Live Dawarat & Bootcamps",
    category: "dynamic",
    icon: "CalendarClock",
    description: "Synced intensive seminars, amphitheater events, and ticket counts",
    keywords: ["workshops", "seminars", "events", "tickets", "dynamic"],
    defaultSettings: {
      columns: 3,
      limit: 6,
      departmentId: "",
      showSeatsRemaining: true,
      showPrice: true,
      ctaLabel: "Reserve Ticket",
    },
    defaultStyles: {},
    controls: [
      { name: "columns", label: "Grid Columns", type: "select", options: COLUMN_COUNT_OPTIONS },
      { name: "limit", label: "Max Workshops", type: "number", min: 1, max: 24 },
      { name: "departmentId", label: "Filter by Department ID", type: "text", placeholder: "All departments" },
      { name: "showSeatsRemaining", label: "Show Seats Remaining", type: "toggle" },
      { name: "showPrice", label: "Show Ticket Price", type: "toggle" },
      { name: "ctaLabel", label: "Button Label", type: "text" },
    ],
  }),

  "live-library": defineWidget({
    type: "live-library",
    name: "Live Library & Store",
    category: "dynamic",
    icon: "BookOpen",
    description: "Live textbooks, workbooks, and study kits from campus store",
    keywords: ["books", "bookstore", "catalog", "resources", "dynamic"],
    defaultSettings: {
      columns: 4,
      limit: 8,
      category: "",
      showLevelBadge: true,
      showPrice: true,
      ctaLabel: "Order Item",
    },
    defaultStyles: {},
    controls: [
      { name: "columns", label: "Grid Columns", type: "select", options: COLUMN_COUNT_OPTIONS },
      { name: "limit", label: "Max Books", type: "number", min: 1, max: 32 },
      { name: "category", label: "Filter Category", type: "text", placeholder: "All categories" },
      { name: "showLevelBadge", label: "Show Level Badge", type: "toggle" },
      { name: "showPrice", label: "Show Price", type: "toggle" },
      { name: "ctaLabel", label: "Button Label", type: "text" },
    ],
  }),

  // ---------------------------------------------------------------------------
  // BACKEND TEMPLATE ALIASES (StarterLandingTemplates.php compatibility)
  // ---------------------------------------------------------------------------
  "pricing-card": defineWidget({
    type: "pricing-card",
    name: "Pricing Card",
    category: "pro",
    icon: "CreditCard",
    description: "Tuition or membership plan card with feature checklist and CTA",
    defaultSettings: PRICING_DEFAULTS,
    defaultStyles: {
      borderRadius: "20px",
      padding: "28px",
    },
    controls: PRICING_CONTROLS,
    isAlias: true,
    aliasOf: "pricing",
  }),

  faq: defineWidget({
    type: "faq",
    name: "FAQ Accordion",
    category: "pro",
    icon: "ListCollapse",
    description: "Collapsible question and answer accordion",
    defaultSettings: ACCORDION_DEFAULTS,
    defaultStyles: {},
    controls: ACCORDION_CONTROLS,
    isAlias: true,
    aliasOf: "accordion",
  }),

  "feature-card": defineWidget({
    type: "feature-card",
    name: "Feature Card",
    category: "basic",
    icon: "LayoutGrid",
    description: "Feature card pairing an icon with a heading and description",
    defaultSettings: ICON_BOX_DEFAULTS,
    defaultStyles: {
      backgroundColor: "#ffffff",
      borderRadius: "16px",
      padding: "24px",
    },
    controls: ICON_BOX_CONTROLS,
    isAlias: true,
    aliasOf: "icon-box",
  }),
};

export const WIDGET_LIST = Object.values(WIDGET_REGISTRY).filter(
  (widget) => !widget.isAlias
);

export function getWidgetMeta(type) {
  if (!type) return null;
  return WIDGET_REGISTRY[type] || null;
}

<?php

namespace App\Services\AiAgent;

use App\Models\Department;
use App\Models\SchoolAiAgent;

class IntentRouter
{
    private const DOMAIN_KEYWORDS = [
        'departments' => [
            'department', 'departments', 'branch', 'branches', 'section', 'sections',
            'division', 'divisions', 'school', 'academy', 'profession', 'département',
            'filière', 'branche', 'فرع', 'فروع', 'قسم', 'أقسام', 'أكاديمية', 'معهد',
        ],
        'programs' => [
            'program', 'programs', 'course', 'courses', 'group', 'groups', 'schedule',
            'timetable', 'price', 'prices', 'fee', 'fees', 'tuition', 'session',
            'sessions', 'math', 'maths', 'physics', 'french', 'english', 'arabic',
            'science', 'level', 'levels', 'programme', 'cours', 'groupe', 'horaire',
            'tarif', 'prix', 'برنامج', 'برامج', 'فوج', 'أفواج', 'حصة', 'حصص',
            'سعر', 'أسعار', 'دروس', 'دعم', 'مستوى',
        ],
        'teachers' => [
            'teacher', 'teachers', 'professor', 'professors', 'instructor',
            'instructors', 'tutor', 'tutors', 'coach', 'staff', 'prof',
            'professeur', 'enseignant', 'أستاذ', 'أساتذة', 'معلم', 'مدرس',
        ],
        'library' => [
            'book', 'books', 'library', 'store', 'shop', 'buy', 'product',
            'products', 'notebook', 'manual', 'kit', 'livre', 'livres',
            'librairie', 'boutique', 'produit', 'كتاب', 'كتب', 'مكتبة',
            'متجر', 'سعر الكتاب',
        ],
        'dawarat' => [
            'dawarat', 'dawra', 'workshop', 'workshops', 'seminar', 'seminars',
            'bootcamp', 'amphitheater', 'amphi', 'ticket', 'tickets', 'seat',
            'seats', 'stage', 'séminaire', 'atelier', 'دورة', 'دورات',
            'ورشة', 'ورشات', 'تذكرة', 'تذاكر', 'مقعد',
        ],
        'school_info' => [
            'about', 'contact', 'location', 'address', 'phone', 'hour', 'hours',
            'register', 'enroll', 'enrollment', 'admission', 'admissions', 'info',
            'information', 'inscription', 'adresse', 'téléphone', 'horaires',
            'عنوان', 'هاتف', 'تسجيل', 'معلومات', 'تواصل',
        ],
    ];

    private const OFF_TOPIC_KEYWORDS = [
        'weather', 'recipe', 'recipes', 'football', 'soccer', 'bitcoin', 'crypto',
        'cryptocurrency', 'movie', 'movies', 'joke', 'jokes', 'code python',
        'python code', 'write essay', 'write a poem', 'poem', 'stock market',
        'stocks', 'horoscope', 'météo', 'recette', 'blague', 'طقس', 'وصفة',
        'كرة القدم', 'بيتكوين', 'نكتة', 'شعر',
    ];

    private const STOPWORDS = [
        'the', 'a', 'an', 'is', 'are', 'was', 'were', 'be', 'been', 'do', 'does',
        'did', 'have', 'has', 'had', 'can', 'could', 'will', 'would', 'should',
        'what', 'which', 'who', 'whom', 'where', 'when', 'why', 'how', 'tell',
        'me', 'about', 'you', 'your', 'our', 'for', 'of', 'in', 'on', 'at', 'to',
        'from', 'with', 'and', 'or', 'please', 'any', 'there', 'this', 'that',
        'le', 'la', 'les', 'un', 'une', 'des', 'du', 'de', 'et', 'ou', 'est',
        'sont', 'pour', 'dans', 'sur', 'avec', 'quel', 'quels', 'quelle', 'quelles',
        'que', 'qui', 'quoi', 'comment', 'combien', 'bonjour', 'salut', 'svp',
        'في', 'من', 'على', 'إلى', 'عن', 'ما', 'هل', 'كم', 'أين', 'كيف', 'مع', 'و', 'أو',
    ];

    public function __construct(
        private readonly GeminiClient $geminiClient,
    ) {}

    /**
     * Stage 1 Pre-Processing Router.
     *
     * @return array{
     *     relevant: bool,
     *     decision: string,
     *     domains: array<int, string>,
     *     terms: array<int, string>,
     *     router_tokens: int,
     *     method: string
     * }
     */
    public function route(SchoolAiAgent $agent, string $message, ?Department $department = null): array
    {
        $normalized = $this->normalize($message);
        $words = preg_split('/\s+/u', $normalized, -1, PREG_SPLIT_NO_EMPTY) ?: [];
        $terms = $this->extractTerms($words);

        $domainScores = [];
        foreach (self::DOMAIN_KEYWORDS as $domain => $keywords) {
            $score = $this->scoreKeywords($normalized, $words, $keywords);
            if ($score > 0) {
                $domainScores[$domain] = $score;
            }
        }

        $offTopicScore = $this->scoreKeywords($normalized, $words, self::OFF_TOPIC_KEYWORDS);
        $allowedDomains = $this->resolveAllowedDomains($agent);

        $maxDomainScore = empty($domainScores) ? 0 : max($domainScores);
        if ($offTopicScore > 0 && (empty($domainScores) || $offTopicScore > $maxDomainScore)) {
            return [
                'relevant' => false,
                'decision' => 'blocked_off_topic',
                'domains' => [],
                'terms' => [],
                'router_tokens' => 0,
                'method' => 'keyword_off_topic',
            ];
        }

        if (! empty($domainScores)) {
            arsort($domainScores);
            $matched = array_keys($domainScores);
            $intersected = array_values(array_intersect($matched, $allowedDomains));

            if (empty($intersected)) {
                $intersected = in_array('school_info', $allowedDomains, true)
                    ? ['school_info']
                    : [$allowedDomains[0] ?? 'school_info'];
            }

            return [
                'relevant' => true,
                'decision' => 'routed_answer',
                'domains' => $intersected,
                'terms' => $terms,
                'router_tokens' => 0,
                'method' => 'keyword',
            ];
        }

        // Step 1B: Ambiguous query with >= 3 words and 0 keyword hits
        if (count($words) >= 3) {
            return $this->classifyWithGemini($agent, $message, $department, $allowedDomains, $terms);
        }

        $fallbackDomains = array_values(array_intersect(['school_info', 'departments'], $allowedDomains));
        if (empty($fallbackDomains)) {
            $fallbackDomains = ['school_info'];
        }

        return [
            'relevant' => true,
            'decision' => 'routed_answer',
            'domains' => $fallbackDomains,
            'terms' => $terms,
            'router_tokens' => 0,
            'method' => 'fallback_short',
        ];
    }

    /**
     * @param  array<int, string>  $allowedDomains
     * @param  array<int, string>  $fallbackTerms
     * @return array{relevant: bool, decision: string, domains: array<int, string>, terms: array<int, string>, router_tokens: int, method: string}
     */
    private function classifyWithGemini(
        SchoolAiAgent $agent,
        string $message,
        ?Department $department,
        array $allowedDomains,
        array $fallbackTerms
    ): array {
        $deptHint = $department ? "Active department: {$department->name}. " : '';
        $systemInstruction = 'Classify a school visitor question into JSON: {"relevant":bool,"domains":string[],"terms":string[]}. '
            . 'Valid domains: departments, programs, teachers, library, dawarat, school_info. '
            . 'Set relevant=false only for clearly unrelated topics (weather, recipes, sports scores, crypto, coding help, poems, movies). '
            . $deptHint
            . 'Return strict JSON only.';

        try {
            $result = $this->geminiClient->generate(
                $systemInstruction,
                [
                    [
                        'role' => 'user',
                        'parts' => [['text' => mb_substr(trim($message), 0, 500)]],
                    ],
                ],
                [
                    'model' => $agent->router_model ?: (string) config('services.gemini.router_model', 'gemini-3.5-flash-lite'),
                    'maxOutputTokens' => 90,
                    'temperature' => 0.0,
                    'responseMimeType' => 'application/json',
                    'timeout' => 10,
                    'school' => $agent->school,
                    'agent' => $agent,
                ]
            );

            $routerTokens = (int) ($result['total_tokens'] ?? 0);
            $rawJson = preg_replace('/^```(?:json)?|```$/m', '', trim((string) ($result['text'] ?? ''))) ?? '';
            $decoded = json_decode(trim($rawJson), true);

            if (! is_array($decoded)) {
                throw new \RuntimeException('Invalid JSON returned by intent router.');
            }

            $relevant = (bool) ($decoded['relevant'] ?? true);
            if (! $relevant) {
                return [
                    'relevant' => false,
                    'decision' => 'blocked_off_topic',
                    'domains' => [],
                    'terms' => [],
                    'router_tokens' => $routerTokens,
                    'method' => 'llm_router',
                ];
            }

            $llmDomains = array_values(array_filter(
                array_map(fn ($d): string => (string) $d, (array) ($decoded['domains'] ?? [])),
                fn (string $d): bool => array_key_exists($d, self::DOMAIN_KEYWORDS)
            ));

            $intersected = array_values(array_intersect($llmDomains, $allowedDomains));
            if (empty($intersected)) {
                $intersected = ['school_info'];
            }

            $llmTerms = array_values(array_filter(
                array_map(fn ($t): string => $this->normalize((string) $t), (array) ($decoded['terms'] ?? [])),
                fn (string $t): bool => mb_strlen($t) >= 2
            ));

            return [
                'relevant' => true,
                'decision' => 'routed_answer',
                'domains' => $intersected,
                'terms' => ! empty($llmTerms) ? array_slice($llmTerms, 0, 6) : $fallbackTerms,
                'router_tokens' => $routerTokens,
                'method' => 'llm_router',
            ];
        } catch (AiKillSwitchException $e) {
            throw $e;
        } catch (\Throwable) {
            $fallbackDomains = array_values(array_intersect(['school_info', 'departments'], $allowedDomains));
            if (empty($fallbackDomains)) {
                $fallbackDomains = ['school_info'];
            }

            return [
                'relevant' => true,
                'decision' => 'routed_answer',
                'domains' => $fallbackDomains,
                'terms' => $fallbackTerms,
                'router_tokens' => 0,
                'method' => 'fallback_offline',
            ];
        }
    }

    /**
     * @param  array<int, string>  $words
     * @param  array<int, string>  $keywords
     */
    private function scoreKeywords(string $normalized, array $words, array $keywords): int
    {
        $score = 0;

        foreach ($keywords as $keyword) {
            $normKw = $this->normalize($keyword);
            if ($normKw === '') {
                continue;
            }

            if (str_contains($normKw, ' ')) {
                if (str_contains($normalized, $normKw)) {
                    $score += 2;
                }
                continue;
            }

            if (in_array($normKw, $words, true)) {
                $score += 2;
                continue;
            }

            // Substring match for prefixes/suffixes (e.g. Arabic "الكتاب", French plurals)
            if (mb_strlen($normKw) >= 4 && str_contains($normalized, $normKw)) {
                $score += 1;
            }
        }

        return $score;
    }

    /**
     * @param  array<int, string>  $words
     * @return array<int, string>
     */
    private function extractTerms(array $words): array
    {
        $terms = [];
        foreach ($words as $word) {
            if (mb_strlen($word) < 2) {
                continue;
            }
            if (in_array($word, self::STOPWORDS, true)) {
                continue;
            }
            $terms[] = $word;
        }

        return array_slice(array_values(array_unique($terms)), 0, 6);
    }

    /**
     * @return array<int, string>
     */
    private function resolveAllowedDomains(SchoolAiAgent $agent): array
    {
        $allowed = $agent->allowed_domains;
        if (! is_array($allowed) || empty($allowed)) {
            return SchoolAiAgent::DEFAULT_DOMAINS;
        }

        $valid = array_values(array_intersect($allowed, SchoolAiAgent::DEFAULT_DOMAINS));

        return ! empty($valid) ? $valid : SchoolAiAgent::DEFAULT_DOMAINS;
    }

    private function normalize(string $text): string
    {
        $lower = mb_strtolower(trim($text), 'UTF-8');
        $cleaned = preg_replace('/[^\p{L}\p{N}\s]/u', ' ', $lower) ?? $lower;
        $collapsed = preg_replace('/\s+/u', ' ', $cleaned) ?? $cleaned;

        return trim($collapsed);
    }
}

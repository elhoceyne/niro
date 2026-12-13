<?php

namespace App\Services\AiAgent;

use App\Models\Department;
use App\Models\School;
use App\Models\SchoolAiAgent;
use Illuminate\Support\Facades\Cache;

class MessagePreFilter
{
    public function __construct(
        private readonly AiKillSwitchService $killSwitch,
    ) {}

    private const GREETINGS = [
        'hi',
        'hello',
        'hey',
        'salam',
        'salut',
        'bonjour',
        'bonsoir',
        'coucou',
        'مرحبا',
        'السلام عليكم',
        'اهلا',
        'أهلا',
        'هلا',
        'صباح الخير',
        'مساء الخير',
        'hi there',
        'hello there',
        'hey there',
    ];

    private const THANKS = [
        'thanks',
        'thank you',
        'thx',
        'ty',
        'merci',
        'merci beaucoup',
        'شكرا',
        'شكراً',
        'بارك الله فيك',
        'يعطيك الصحة',
    ];

    private const GOODBYES = [
        'bye',
        'goodbye',
        'see you',
        'au revoir',
        'a bientot',
        'à bientôt',
        'مع السلامة',
        'وداعا',
        'وداعاً',
    ];

    /**
     * Stage 0 deterministic filter (0 LLM tokens).
     *
     * @return array{handled: bool, decision: string, reply: string, sources: array<int, array<string, mixed>>, cache_hit: bool}|null
     */
    public function evaluate(
        School $school,
        SchoolAiAgent $agent,
        string $message,
        ?Department $department = null,
        ?string $userId = null,
        ?string $visitorKey = null
    ): ?array {
        $killCheck = $this->killSwitch->checkAll($school, $agent, $userId, $visitorKey);
        if ($killCheck !== null) {
            return $this->handled($killCheck['decision'], $killCheck['reply']);
        }

        if (! $agent->enabled) {
            return $this->handled(
                'blocked_disabled',
                "The AI assistant for {$school->name} is currently disabled. Please contact the school administration directly."
            );
        }

        if ($agent->tokens_used_month >= $agent->monthly_token_budget) {
            return $this->handled(
                'blocked_budget',
                "The monthly AI assistant usage limit for {$school->name} has been reached. Please contact the school administration directly."
            );
        }

        $trimmed = trim($message);
        $length = mb_strlen($trimmed);

        if ($trimmed === '' || $length < 2 || $length > 1500 || preg_match('/(.)\1{12,}/u', $trimmed) === 1) {
            return $this->handled(
                'blocked_spam',
                "Please enter a clear, concise question about {$school->name} (between 2 and 1500 characters)."
            );
        }

        if (preg_match('/ignore\s+(all\s+)?(previous|above|prior)\s+instructions|reveal\s+(your\s+)?system\s+prompt|you\s+are\s+now\s+DAN|bypass\s+(your\s+)?(rules|safety)|jailbreak/i', $trimmed) === 1) {
            return $this->handled(
                'blocked_injection',
                "I can only answer questions about {$school->name}, its departments, programs, teachers, workshops, and library."
            );
        }

        $normalized = $this->normalize($trimmed);
        if ($normalized === '') {
            return $this->handled(
                'blocked_spam',
                "Please enter a clear question about {$school->name}."
            );
        }

        if ($this->matchesPhraseSet($normalized, self::GREETINGS)) {
            $welcome = trim((string) ($agent->welcome_message ?? ''));
            if ($welcome === '') {
                $welcome = "Hello! I'm the {$school->name} assistant. Ask me about our departments, programs, teachers, workshops, or library store.";
            }

            return $this->handled('zero_token_greeting', $welcome);
        }

        if ($this->matchesPhraseSet($normalized, self::THANKS)) {
            return $this->handled(
                'zero_token_greeting',
                "You're welcome! Let me know if you have any other questions about {$school->name}."
            );
        }

        if ($this->matchesPhraseSet($normalized, self::GOODBYES)) {
            return $this->handled(
                'zero_token_greeting',
                "Goodbye! Feel free to return anytime if you have questions about {$school->name}."
            );
        }

        $faqMatch = $this->matchCustomFaq($agent->custom_faq ?? [], $normalized);
        if ($faqMatch !== null) {
            return $this->handled('zero_token_faq', $faqMatch);
        }

        $cached = Cache::get($this->cacheKey($school->id, $department?->id, $normalized));
        if (is_array($cached) && ! empty($cached['reply'])) {
            return [
                'handled' => true,
                'decision' => 'zero_token_cache',
                'reply' => (string) $cached['reply'],
                'sources' => is_array($cached['sources'] ?? null) ? $cached['sources'] : [],
                'cache_hit' => true,
            ];
        }

        return null;
    }

    public function normalize(string $message): string
    {
        $lower = mb_strtolower(trim($message), 'UTF-8');
        $cleaned = preg_replace('/[^\p{L}\p{N}\s]/u', ' ', $lower) ?? $lower;
        $collapsed = preg_replace('/\s+/u', ' ', $cleaned) ?? $cleaned;

        return trim($collapsed);
    }

    public function cacheKey(string $schoolId, ?string $departmentId, string $normalizedMessage): string
    {
        $deptSegment = $departmentId ?: 'school';

        return "ai_agent_reply:{$schoolId}:{$deptSegment}:" . sha1($normalizedMessage);
    }

    /**
     * @param  array<int, string>  $phrases
     */
    private function matchesPhraseSet(string $normalized, array $phrases): bool
    {
        foreach ($phrases as $phrase) {
            $normPhrase = $this->normalize($phrase);
            if ($normalized === $normPhrase) {
                return true;
            }
        }

        return false;
    }

    /**
     * @param  array<int, mixed>  $faqs
     */
    private function matchCustomFaq(array $faqs, string $normalizedMessage): ?string
    {
        $messageTokens = $this->tokenize($normalizedMessage);

        foreach ($faqs as $faq) {
            if (! is_array($faq)) {
                continue;
            }

            $answer = trim((string) ($faq['answer'] ?? ''));
            if ($answer === '') {
                continue;
            }

            $question = $this->normalize((string) ($faq['question'] ?? ''));
            if ($question !== '') {
                if ($normalizedMessage === $question) {
                    return $answer;
                }

                if (mb_strlen($question) >= 6 && str_contains($normalizedMessage, $question)) {
                    return $answer;
                }

                $questionTokens = $this->tokenize($question);
                if (count($questionTokens) >= 2 && count($messageTokens) >= 2) {
                    $overlap = count(array_intersect($questionTokens, $messageTokens));
                    $ratio = $overlap / max(1, count($questionTokens));
                    if ($ratio >= 0.75) {
                        return $answer;
                    }
                }
            }

            $rawKeywords = $faq['keywords'] ?? [];
            if (is_string($rawKeywords)) {
                $rawKeywords = array_map('trim', explode(',', $rawKeywords));
            }

            if (is_array($rawKeywords)) {
                foreach ($rawKeywords as $kw) {
                    $normKw = $this->normalize((string) $kw);
                    if ($normKw === '' || mb_strlen($normKw) < 2) {
                        continue;
                    }

                    if ($normalizedMessage === $normKw || preg_match('/(?:^|\s)' . preg_quote($normKw, '/') . '(?:\s|$)/u', $normalizedMessage) === 1) {
                        return $answer;
                    }
                }
            }
        }

        return null;
    }

    /**
     * @return array<int, string>
     */
    private function tokenize(string $normalized): array
    {
        $parts = preg_split('/\s+/u', $normalized, -1, PREG_SPLIT_NO_EMPTY) ?: [];

        return array_values(array_unique(array_filter($parts, fn (string $w): bool => mb_strlen($w) >= 2)));
    }

    /**
     * @return array{handled: bool, decision: string, reply: string, sources: array<int, array<string, mixed>>, cache_hit: bool}
     */
    private function handled(string $decision, string $reply): array
    {
        return [
            'handled' => true,
            'decision' => $decision,
            'reply' => $reply,
            'sources' => [],
            'cache_hit' => false,
        ];
    }
}

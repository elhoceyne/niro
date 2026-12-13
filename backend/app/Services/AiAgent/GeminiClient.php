<?php

namespace App\Services\AiAgent;

use Illuminate\Support\Facades\Http;
use RuntimeException;

class GeminiClient
{
    public function __construct(
        private readonly AiKillSwitchService $killSwitch,
    ) {}

    /**
     * Call Google Gemini generateContent REST API using configured credentials.
     *
     * @param  array<int, array<string, mixed>>  $contents
     * @param  array<string, mixed>  $options
     * @return array{
     *     text: string,
     *     prompt_tokens: int,
     *     completion_tokens: int,
     *     total_tokens: int,
     *     model: string
     * }
     */
    public function generate(string $systemInstruction, array $contents, array $options = []): array
    {
        if (isset($options['school']) && $options['school'] instanceof \App\Models\School) {
            $killCheck = $this->killSwitch->checkAll(
                $options['school'],
                $options['agent'] ?? null,
                $options['user_id'] ?? null,
                $options['visitor_key'] ?? null
            );
            if ($killCheck !== null) {
                throw new AiKillSwitchException($killCheck['decision'], $killCheck['reply']);
            }
        } else {
            $global = $this->killSwitch->isGlobalKilled();
            if ($global['killed']) {
                throw new AiKillSwitchException(
                    'blocked_global_kill_switch',
                    $global['reason'] ?: 'Global AI kill switch is active.'
                );
            }
        }

        $apiKey = trim((string) config('services.gemini.api_key', ''));
        if ($apiKey === '') {
            throw new RuntimeException('Gemini API key is not configured (services.gemini.api_key).');
        }

        $baseUrl = rtrim((string) config('services.gemini.base_url', 'https://generativelanguage.googleapis.com/v1beta'), '/');
        $model = trim((string) ($options['model'] ?? config('services.gemini.model', 'gemini-3.5-flash-lite')));
        if ($model === '') {
            $model = 'gemini-3.5-flash-lite';
        }

        $generationConfig = [
            'temperature' => (float) ($options['temperature'] ?? 0.3),
            'maxOutputTokens' => (int) ($options['maxOutputTokens'] ?? 450),
        ];

        if (! empty($options['responseMimeType'])) {
            $generationConfig['responseMimeType'] = (string) $options['responseMimeType'];
        }

        $payload = [
            'systemInstruction' => [
                'parts' => [
                    ['text' => $systemInstruction],
                ],
            ],
            'contents' => $contents,
            'generationConfig' => $generationConfig,
        ];

        $endpoint = "{$baseUrl}/models/{$model}:generateContent";

        try {
            $response = Http::timeout((int) ($options['timeout'] ?? 20))
                ->withHeaders(['x-goog-api-key' => $apiKey])
                ->acceptJson()
                ->post($endpoint, $payload);
        } catch (\Throwable $e) {
            throw new RuntimeException('Gemini upstream service connection failed.', 0, $e);
        }

        if (! $response->successful()) {
            $status = $response->status();
            throw new RuntimeException("Gemini API request failed (HTTP {$status}).");
        }

        $data = $response->json() ?? [];
        $parts = data_get($data, 'candidates.0.content.parts', []);
        $text = '';

        if (is_array($parts)) {
            $texts = [];
            foreach ($parts as $part) {
                if (is_array($part) && isset($part['text']) && is_string($part['text'])) {
                    $texts[] = $part['text'];
                }
            }
            $text = trim(implode("\n", $texts));
        }

        if ($text === '') {
            $text = trim((string) data_get($data, 'candidates.0.content.parts.0.text', ''));
        }

        $usage = data_get($data, 'usageMetadata', []);
        $promptTokens = (int) ($usage['promptTokenCount'] ?? 0);
        $completionTokens = (int) ($usage['candidatesTokenCount'] ?? 0);
        $totalTokens = (int) ($usage['totalTokenCount'] ?? ($promptTokens + $completionTokens));

        return [
            'text' => $text,
            'prompt_tokens' => $promptTokens,
            'completion_tokens' => $completionTokens,
            'total_tokens' => $totalTokens,
            'model' => $model,
        ];
    }
}

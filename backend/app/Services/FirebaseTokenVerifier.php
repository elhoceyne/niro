<?php

namespace App\Services;

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use RuntimeException;

class FirebaseTokenVerifier
{
    private const CERTS_URL = 'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';
    private const CACHE_KEY = 'firebase.google_x509_certs';

    /**
     * Cryptographically verify a Firebase ID token and return its verified claims.
     *
     * @return array{uid: string, email: string, email_verified: bool, name: string, picture: ?string}
     */
    public function verifyIdToken(string $idToken): array
    {
        $parts = explode('.', trim($idToken));
        if (count($parts) !== 3) {
            throw new RuntimeException('Malformed Firebase ID token.');
        }

        [$encodedHeader, $encodedPayload, $encodedSignature] = $parts;

        $header = $this->decodeJsonPart($encodedHeader, 'header');
        $payload = $this->decodeJsonPart($encodedPayload, 'payload');
        $signature = $this->base64UrlDecode($encodedSignature);

        if ($signature === false || $signature === '') {
            throw new RuntimeException('Invalid Firebase ID token signature encoding.');
        }

        if (($header['alg'] ?? null) !== 'RS256' || empty($header['kid']) || !is_string($header['kid'])) {
            throw new RuntimeException('Unsupported Firebase ID token header.');
        }

        $certPem = $this->resolveCertificate($header['kid']);
        $publicKey = openssl_pkey_get_public($certPem);
        if ($publicKey === false) {
            throw new RuntimeException('Unable to load Google public key certificate.');
        }

        $signingInput = $encodedHeader . '.' . $encodedPayload;
        $verified = openssl_verify($signingInput, $signature, $publicKey, OPENSSL_ALGO_SHA256);
        if ($verified !== 1) {
            throw new RuntimeException('Firebase ID token signature verification failed.');
        }

        $projectId = (string) config('services.firebase.project_id', 'niro-f374d');
        $now = time();

        if (($payload['aud'] ?? null) !== $projectId) {
            throw new RuntimeException('Firebase ID token audience mismatch.');
        }

        if (($payload['iss'] ?? null) !== "https://securetoken.google.com/{$projectId}") {
            throw new RuntimeException('Firebase ID token issuer mismatch.');
        }

        if (empty($payload['sub']) || !is_string($payload['sub'])) {
            throw new RuntimeException('Firebase ID token missing subject.');
        }

        $exp = (int) ($payload['exp'] ?? 0);
        if ($exp <= $now) {
            throw new RuntimeException('Firebase ID token has expired.');
        }

        $iat = (int) ($payload['iat'] ?? 0);
        if ($iat > ($now + 300)) {
            throw new RuntimeException('Firebase ID token issued-at timestamp is invalid.');
        }

        $email = isset($payload['email']) && is_string($payload['email']) ? trim($payload['email']) : '';
        if ($email === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
            throw new RuntimeException('Firebase ID token does not contain a valid email.');
        }

        if (($payload['email_verified'] ?? false) !== true) {
            throw new RuntimeException('Google account email must be verified.');
        }

        return [
            'uid' => $payload['sub'],
            'email' => strtolower($email),
            'email_verified' => true,
            'name' => isset($payload['name']) && is_string($payload['name']) ? trim($payload['name']) : '',
            'picture' => isset($payload['picture']) && is_string($payload['picture']) ? $payload['picture'] : null,
        ];
    }

    private function resolveCertificate(string $kid): string
    {
        $certs = Cache::get(self::CACHE_KEY);
        if (is_array($certs) && isset($certs[$kid]) && is_string($certs[$kid])) {
            return $certs[$kid];
        }

        $certs = $this->fetchAndCacheCertificates();
        if (!isset($certs[$kid]) || !is_string($certs[$kid])) {
            throw new RuntimeException('Matching Google signing certificate not found.');
        }

        return $certs[$kid];
    }

    /**
     * @return array<string, string>
     */
    private function fetchAndCacheCertificates(): array
    {
        $response = Http::timeout(10)->get(self::CERTS_URL);
        if (!$response->successful()) {
            throw new RuntimeException('Unable to retrieve Google signing certificates.');
        }

        $certs = $response->json();
        if (!is_array($certs) || empty($certs)) {
            throw new RuntimeException('Google signing certificates response was empty.');
        }

        $maxAge = 3600;
        $cacheControl = (string) $response->header('Cache-Control', '');
        if (preg_match('/max-age=(\d+)/i', $cacheControl, $matches)) {
            $maxAge = max(60, (int) $matches[1]);
        }

        Cache::put(self::CACHE_KEY, $certs, $maxAge);

        return $certs;
    }

    /**
     * @return array<string, mixed>
     */
    private function decodeJsonPart(string $segment, string $label): array
    {
        $raw = $this->base64UrlDecode($segment);
        if ($raw === false) {
            throw new RuntimeException("Invalid Firebase ID token {$label} encoding.");
        }

        $decoded = json_decode($raw, true);
        if (!is_array($decoded)) {
            throw new RuntimeException("Invalid Firebase ID token {$label} JSON.");
        }

        return $decoded;
    }

    private function base64UrlDecode(string $input): string|false
    {
        $remainder = strlen($input) % 4;
        if ($remainder > 0) {
            $input .= str_repeat('=', 4 - $remainder);
        }

        return base64_decode(strtr($input, '-_', '+/'), true);
    }
}

<?php

namespace App\Services\ELearn;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use ZipArchive;

class PptxParserService
{
    private const MAX_EXTRACTED_MEDIA_BYTES = 20 * 1024 * 1024; // 20 MB guard

    /**
     * Extracts structured slide content from an uploaded .pptx, .pdf, or image file
     * using zero external system binaries (pure PHP ZipArchive + SimpleXML).
     *
     * @return array<int, array<string, mixed>>
     */
    public function parseUploadedDeck(UploadedFile $file, string $lessonId, string $storedUrl): array
    {
        $ext = strtolower($file->getClientOriginalExtension() ?: $file->guessExtension() ?: '');

        if ($ext === 'pdf') {
            return [
                [
                    'index' => 1,
                    'type' => 'pdf',
                    'title' => pathinfo($file->getClientOriginalName(), PATHINFO_FILENAME) ?: 'PDF Deck',
                    'bullets' => [],
                    'notes' => '',
                    'images' => [],
                    'file_url' => $storedUrl,
                ],
            ];
        }

        if (in_array($ext, ['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg'], true)) {
            return [
                [
                    'index' => 1,
                    'type' => 'image',
                    'title' => pathinfo($file->getClientOriginalName(), PATHINFO_FILENAME) ?: 'Slide 1',
                    'bullets' => [],
                    'notes' => '',
                    'images' => [$storedUrl],
                ],
            ];
        }

        if ($ext !== 'pptx' || ! class_exists(ZipArchive::class)) {
            return [
                [
                    'index' => 1,
                    'type' => 'download',
                    'title' => $file->getClientOriginalName(),
                    'bullets' => ['Download the attached presentation file to view offline.'],
                    'notes' => '',
                    'images' => [],
                    'file_url' => $storedUrl,
                ],
            ];
        }

        $zip = new ZipArchive();
        if ($zip->open($file->getRealPath()) !== true) {
            return [];
        }

        try {
            $slideEntries = [];
            for ($i = 0; $i < $zip->numFiles; $i++) {
                $name = $zip->getNameIndex($i);
                if (preg_match('#^ppt/slides/slide(\d+)\.xml$#', $name, $m)) {
                    $slideEntries[(int) $m[1]] = $name;
                }
            }
            ksort($slideEntries, SORT_NUMERIC);

            $slides = [];
            $extractedBytes = 0;
            $slideDir = "elearn/slides/{$lessonId}";

            foreach ($slideEntries as $num => $entryPath) {
                $xmlContent = $zip->getFromName($entryPath);
                if (! is_string($xmlContent) || $xmlContent === '') {
                    continue;
                }

                $lines = $this->extractParagraphLines($xmlContent);
                $title = $lines[0] ?? "Slide {$num}";
                $bullets = count($lines) > 1 ? array_slice($lines, 1) : [];

                // Optional speaker notes
                $notes = '';
                $notesPath = "ppt/notesSlides/notesSlide{$num}.xml";
                $notesXml = $zip->getFromName($notesPath);
                if (is_string($notesXml) && $notesXml !== '') {
                    $noteLines = $this->extractParagraphLines($notesXml);
                    // Filter trailing slide number only lines
                    $noteLines = array_values(array_filter($noteLines, fn ($l) => $l !== (string) $num));
                    $notes = implode("\n", $noteLines);
                }

                // Extract referenced images from ppt/slides/_rels/slideN.xml.rels
                $images = [];
                $relsPath = "ppt/slides/_rels/slide{$num}.xml.rels";
                $relsXml = $zip->getFromName($relsPath);
                if (is_string($relsXml) && $relsXml !== '') {
                    $targets = $this->extractImageTargets($relsXml);
                    foreach ($targets as $target) {
                        if ($extractedBytes >= self::MAX_EXTRACTED_MEDIA_BYTES) {
                            break;
                        }
                        $normalized = $this->normalizeZipPath('ppt/slides', $target);
                        if (! $normalized || ! str_starts_with($normalized, 'ppt/media/')) {
                            continue;
                        }
                        $mediaBytes = $zip->getFromName($normalized);
                        if (! is_string($mediaBytes) || $mediaBytes === '') {
                            continue;
                        }
                        $size = strlen($mediaBytes);
                        if (($extractedBytes + $size) > self::MAX_EXTRACTED_MEDIA_BYTES) {
                            continue;
                        }
                        $extractedBytes += $size;
                        $baseName = basename($normalized);
                        $safeName = Str::slug(pathinfo($baseName, PATHINFO_FILENAME)) . '-' . $num . '.' . strtolower(pathinfo($baseName, PATHINFO_EXTENSION) ?: 'png');
                        $storagePath = "{$slideDir}/{$safeName}";
                        Storage::disk('public')->put($storagePath, $mediaBytes);
                        $images[] = '/storage/' . ltrim($storagePath, '/');
                    }
                }

                $slides[] = [
                    'index' => $num,
                    'type' => 'slide',
                    'title' => $title,
                    'bullets' => $bullets,
                    'notes' => $notes,
                    'images' => array_values(array_unique($images)),
                ];
            }

            return $slides;
        } finally {
            $zip->close();
        }
    }

    /**
     * @return array<int, string>
     */
    private function extractParagraphLines(string $xmlContent): array
    {
        $prevUseErrors = libxml_use_internal_errors(true);
        try {
            $xml = simplexml_load_string($xmlContent);
            if ($xml === false) {
                return [];
            }
            $xml->registerXPathNamespace('a', 'http://schemas.openxmlformats.org/drawingml/2006/main');
            $paragraphs = $xml->xpath('//a:p') ?: [];
            $lines = [];
            foreach ($paragraphs as $p) {
                $p->registerXPathNamespace('a', 'http://schemas.openxmlformats.org/drawingml/2006/main');
                $runs = $p->xpath('.//a:t') ?: [];
                $line = '';
                foreach ($runs as $run) {
                    $line .= (string) $run;
                }
                $line = trim(preg_replace('/\s+/u', ' ', $line) ?? '');
                if ($line !== '') {
                    $lines[] = $line;
                }
            }

            return $lines;
        } finally {
            libxml_clear_errors();
            libxml_use_internal_errors($prevUseErrors);
        }
    }

    /**
     * @return array<int, string>
     */
    private function extractImageTargets(string $relsXml): array
    {
        $prevUseErrors = libxml_use_internal_errors(true);
        try {
            $xml = simplexml_load_string($relsXml);
            if ($xml === false) {
                return [];
            }
            $targets = [];
            foreach ($xml->Relationship ?? [] as $rel) {
                $type = (string) ($rel['Type'] ?? '');
                $target = (string) ($rel['Target'] ?? '');
                if ($target !== '' && str_contains(strtolower($type), 'image')) {
                    $targets[] = $target;
                }
            }

            return $targets;
        } finally {
            libxml_clear_errors();
            libxml_use_internal_errors($prevUseErrors);
        }
    }

    private function normalizeZipPath(string $baseDir, string $relative): ?string
    {
        if (str_starts_with($relative, 'http://') || str_starts_with($relative, 'https://')) {
            return null;
        }
        $combined = str_starts_with($relative, '/') ? ltrim($relative, '/') : $baseDir . '/' . $relative;
        $parts = [];
        foreach (explode('/', $combined) as $segment) {
            if ($segment === '' || $segment === '.') {
                continue;
            }
            if ($segment === '..') {
                array_pop($parts);
                continue;
            }
            $parts[] = $segment;
        }

        return implode('/', $parts);
    }
}

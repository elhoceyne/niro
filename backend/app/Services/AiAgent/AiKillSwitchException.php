<?php

namespace App\Services\AiAgent;

use RuntimeException;

class AiKillSwitchException extends RuntimeException
{
    public function __construct(
        public readonly string $decision,
        string $message,
    ) {
        parent::__construct($message);
    }
}

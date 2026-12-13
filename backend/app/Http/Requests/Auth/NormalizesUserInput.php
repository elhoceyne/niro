<?php

namespace App\Http\Requests\Auth;

trait NormalizesUserInput
{
    protected function normalizeRoleAndPhones(?string $defaultRole = null): void
    {
        $merge = [];

        if ($this->has('role') && is_string($this->input('role')) && trim($this->input('role')) !== '') {
            $merge['role'] = strtolower(trim($this->input('role')));
        } elseif ($defaultRole !== null) {
            $merge['role'] = $defaultRole;
        }

        if ($this->has('phone_numbers') || $this->has('phone_number')) {
            $phones = $this->input('phone_numbers', $this->input('phone_number'));
            if (is_string($phones)) {
                $trimmed = trim($phones);
                $merge['phone_numbers'] = $trimmed === '' ? [] : [$trimmed];
            } elseif (is_array($phones)) {
                $merge['phone_numbers'] = array_values(array_filter(
                    array_map(fn ($p) => is_scalar($p) ? trim((string) $p) : '', $phones),
                    fn ($p) => $p !== ''
                ));
            }
        }

        if (!empty($merge)) {
            $this->merge($merge);
        }
    }
}

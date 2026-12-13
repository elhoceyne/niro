<?php

namespace App\Http\Requests\AiAgent;

use Illuminate\Foundation\Http\FormRequest;

class UpdateAiAgentRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'enabled' => ['sometimes', 'boolean'],
            'name' => ['sometimes', 'string', 'max:120'],
            'persona' => ['nullable', 'string', 'max:1500'],
            'welcome_message' => ['nullable', 'string', 'max:500'],
            'model' => [
                'sometimes',
                'string',
                'in:gemini-3.5-flash-lite,gemini-3.5-flash,gemini-3.1-flash-lite-preview,gemini-3-flash-preview',
            ],
            'router_model' => [
                'sometimes',
                'string',
                'in:gemini-3.5-flash-lite,gemini-3.5-flash',
            ],
            'allowed_domains' => ['nullable', 'array'],
            'allowed_domains.*' => [
                'string',
                'in:departments,programs,teachers,library,dawarat,school_info',
            ],
            'custom_faq' => ['nullable', 'array'],
            'custom_faq.*.question' => ['required_with:custom_faq', 'string', 'max:300'],
            'custom_faq.*.keywords' => ['nullable', 'string', 'max:300'],
            'custom_faq.*.answer' => ['required_with:custom_faq', 'string', 'max:1500'],
            'monthly_token_budget' => ['sometimes', 'integer', 'min:1000', 'max:50000000'],
            'daily_token_budget' => ['sometimes', 'integer', 'min:500', 'max:10000000'],
            'per_user_daily_token_limit' => ['sometimes', 'integer', 'min:100', 'max:1000000'],
            'per_user_daily_request_limit' => ['sometimes', 'integer', 'min:1', 'max:10000'],
            'temperature' => ['sometimes', 'numeric', 'min:0', 'max:1'],
            'max_output_tokens' => ['sometimes', 'integer', 'min:50', 'max:2048'],
            'strict_grounding' => ['sometimes', 'boolean'],
            'widget_color' => ['nullable', 'string', 'max:32'],
            'widget_position' => ['sometimes', 'string', 'in:bottom-right,bottom-left'],
        ];
    }
}

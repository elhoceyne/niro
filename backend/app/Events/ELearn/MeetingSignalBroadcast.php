<?php

namespace App\Events\ELearn;

use Illuminate\Broadcasting\Channel;
use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PresenceChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

class MeetingSignalBroadcast implements ShouldBroadcastNow
{
    use Dispatchable, InteractsWithSockets, SerializesModels;

    public function __construct(
        public string $meetingId,
        public int $signalId,
        public string $fromUserId,
        public ?string $toUserId,
        public string $type,
        public array $payload
    ) {
    }

    public function broadcastOn(): Channel
    {
        return new PresenceChannel("elearn.meeting.{$this->meetingId}");
    }

    public function broadcastAs(): string
    {
        return 'meeting.signal';
    }

    public function broadcastWith(): array
    {
        return [
            'id' => $this->signalId,
            'meeting_id' => $this->meetingId,
            'from_user_id' => $this->fromUserId,
            'to_user_id' => $this->toUserId,
            'type' => $this->type,
            'payload' => $this->payload,
        ];
    }
}

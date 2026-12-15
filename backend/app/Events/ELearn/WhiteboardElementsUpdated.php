<?php

namespace App\Events\ELearn;

use Illuminate\Broadcasting\Channel;
use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PresenceChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

class WhiteboardElementsUpdated implements ShouldBroadcastNow
{
    use Dispatchable, InteractsWithSockets, SerializesModels;

    public function __construct(
        public string $whiteboardId,
        public int $version,
        public array $upserted,
        public array $deletedIds,
        public string $actorId
    ) {
    }

    public function broadcastOn(): Channel
    {
        return new PresenceChannel("elearn.whiteboard.{$this->whiteboardId}");
    }

    public function broadcastAs(): string
    {
        return 'elements.updated';
    }

    public function broadcastWith(): array
    {
        return [
            'whiteboard_id' => $this->whiteboardId,
            'version' => $this->version,
            'upserted' => $this->upserted,
            'deleted_ids' => $this->deletedIds,
            'actor_id' => $this->actorId,
        ];
    }
}

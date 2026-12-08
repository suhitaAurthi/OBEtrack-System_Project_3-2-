<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** One line of the portals' activity log. */
class ActivityEntry extends Model
{
    protected $table = 'activity_log';
    public const UPDATED_AT = null;
    protected $guarded = [];

    public static function record(string $actor, string $text, ?int $userId = null): self
    {
        return static::create(['actor' => mb_substr($actor, 0, 120), 'text' => mb_substr($text, 0, 500), 'user_id' => $userId]);
    }

    public function toApp(): array
    {
        return ['id' => 'a' . $this->id, 'actor' => $this->actor, 'text' => $this->text, 'at' => $this->created_at->toIso8601String()];
    }
}

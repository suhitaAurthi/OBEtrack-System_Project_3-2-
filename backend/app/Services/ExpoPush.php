<?php

namespace App\Services;

use App\Models\PushToken;
use App\Models\User;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

/**
 * Sends push notifications through Expo's push service to the phones of the
 * given students. Runs after the HTTP response, so a slow or unreachable push
 * service never delays a teacher submitting attendance. Tokens Expo reports
 * as no longer registered are removed.
 */
class ExpoPush
{
    public static function toRolls(array $rolls, string $title, string $body, array $data = []): void
    {
        if (! $rolls) return;
        $userIds = User::where('role', 'student')->whereIn('roll', $rolls)->pluck('id');
        $tokens = PushToken::whereIn('user_id', $userIds)->pluck('token')->all();
        if (! $tokens) return;
        $messages = array_map(fn ($t) => ['to' => $t, 'title' => $title, 'body' => $body, 'data' => $data, 'sound' => 'default', 'channelId' => 'attendance'], $tokens);
        if (! config('obe.push_enabled')) {
            Log::info('Push disabled; would send', ['count' => count($messages), 'title' => $title]);
            return;
        }
        dispatch(function () use ($messages) {
            foreach (array_chunk($messages, 100) as $chunk) {
                try {
                    $res = Http::timeout(8)->acceptJson()->post(config('obe.expo_push_url'), $chunk);
                    foreach ($res->json('data') ?? [] as $i => $ticket) {
                        if (($ticket['details']['error'] ?? null) === 'DeviceNotRegistered') {
                            PushToken::where('token', $chunk[$i]['to'])->delete();
                        }
                    }
                } catch (\Throwable $e) {
                    Log::warning('Expo push failed: ' . $e->getMessage());
                }
            }
        })->afterResponse();
    }
}

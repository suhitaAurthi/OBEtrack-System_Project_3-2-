<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class CourseBook extends Model
{
    public $incrementing = false;
    protected $keyType = 'string';
    protected $guarded = [];

    public function book(): array
    {
        return json_decode($this->data, true) ?? [];
    }

    public function setBook(array $book): void
    {
        $this->data = json_encode($book, JSON_UNESCAPED_UNICODE | JSON_PRESERVE_ZERO_FRACTION);
    }
}

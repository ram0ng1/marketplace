<?php

namespace Ramon\Marketplace;

use Flarum\Database\AbstractModel;
use Flarum\User\User;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Progresso de um comprador numa aula. `watched_seconds` é acumulado
 * apenas com avanços contínuos validados (heartbeats monotônicos), de
 * modo que arrastar o vídeo até o fim não credita tempo. Quando a aula
 * é concluída, gera-se um `unlock_code` único do comprador que ele
 * digita para liberar a próxima aula.
 *
 * @property int $id
 * @property int $user_id
 * @property int $lesson_id
 * @property int $course_id
 * @property int $watched_seconds
 * @property int $last_position
 * @property bool $completed
 * @property ?\Carbon\Carbon $completed_at
 * @property ?string $unlock_code
 */
class LessonProgress extends AbstractModel
{
    protected $table = 'marketplace_lesson_progress';

    protected $fillable = [
        'user_id', 'lesson_id', 'course_id',
        'watched_seconds', 'last_position', 'completed', 'completed_at', 'unlock_code',
    ];

    protected $casts = [
        'watched_seconds' => 'int',
        'last_position'   => 'int',
        'completed'       => 'bool',
        'completed_at'    => 'datetime',
    ];

    public function lesson(): BelongsTo
    {
        return $this->belongsTo(CourseLesson::class, 'lesson_id');
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }
}
